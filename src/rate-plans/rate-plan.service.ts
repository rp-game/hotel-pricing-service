import { Injectable, Logger, NotFoundException, BadRequestException, Inject } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ClientProxy } from '@nestjs/microservices';
import { firstValueFrom } from 'rxjs';
import { RatePlan } from '../database/entities/rate-plan.entity';
import { ChannelRateMapping } from '../database/entities/channel-rate-mapping.entity';
import { PricingAuditLog } from '../database/entities/pricing-audit-log.entity';
import {
  CreateRatePlanRequest as CreateRatePlanDto,
  UpdateRatePlanDto,
  CreateChannelMappingDto,
} from '@hotel/contracts/pricing';
import { SYSTEM_USER_ID, SYSTEM_USER_NAME } from '@hotel/contracts/audit';
import { PricingAuditService } from '../common/pricing-audit.service';

@Injectable()
export class RatePlanService {
  private readonly logger = new Logger(RatePlanService.name);

  constructor(
    @InjectRepository(RatePlan)
    private readonly ratePlanRepository: Repository<RatePlan>,
    @InjectRepository(ChannelRateMapping)
    private readonly channelMappingRepository: Repository<ChannelRateMapping>,
    @InjectRepository(PricingAuditLog)
    private readonly auditLogRepository: Repository<PricingAuditLog>,
    @Inject('NATS_SERVICE')
    private readonly natsClient: ClientProxy,
    private readonly auditService: PricingAuditService,
  ) {}

  /**
   * Create a new rate plan
   */
  async create(dto: CreateRatePlanDto, performedBy?: string, performedByName?: string): Promise<RatePlan> {
    this.logger.log(`Creating rate plan: ${dto.name} (${dto.type})`);

    // Validate DERIVED rate plan requirements
    if (dto.type === 'DERIVED') {
      if (!dto.parentRatePlanId) {
        throw new BadRequestException('parentRatePlanId is required for DERIVED rate plans');
      }
      if (!dto.derivationType) {
        throw new BadRequestException('derivationType is required for DERIVED rate plans');
      }
      if (dto.derivationValue === undefined || dto.derivationValue === null) {
        throw new BadRequestException('derivationValue is required for DERIVED rate plans');
      }

      // Verify parent exists
      const parent = await this.ratePlanRepository.findOne({
        where: { id: dto.parentRatePlanId },
      });

      if (!parent) {
        throw new NotFoundException(`Parent rate plan ${dto.parentRatePlanId} not found`);
      }

      // Prevent circular references
      await this.validateNoCircularReference(dto.parentRatePlanId, null);
    }

    // Corporate account validation
    let corporateAccountName: string | null = null;
    if (dto.corporateAccountId) {
      // Corporate plans must be DERIVED
      if (dto.type !== 'DERIVED') {
        throw new BadRequestException('Corporate rate plans must be DERIVED type');
      }

      // Verify corporate account exists via NATS (B1 fix)
      try {
        const caResponse = await firstValueFrom(
          this.natsClient.send('corporate-account.find_one', { id: dto.corporateAccountId }),
        );
        if (!caResponse?.success || !caResponse?.data) {
          throw new BadRequestException(`Corporate account ${dto.corporateAccountId} not found`);
        }
        // Denormalize corporate account name (C5 fix)
        corporateAccountName = caResponse.data.companyName || dto.corporateAccountName || null;
      } catch (err) {
        if (err instanceof BadRequestException) throw err;
        throw new BadRequestException(`Failed to verify corporate account: ${err.message}`);
      }
    }

    // Validate accountType (D3)
    if (dto.accountType) {
      if (dto.type !== 'DERIVED') {
        throw new BadRequestException('accountType can only be set on DERIVED rate plans');
      }
      if (dto.accountType !== 'GOVERNMENT' && !dto.accountId) {
        throw new BadRequestException('accountId is required for CORPORATE and TRAVEL_AGENT rate plans');
      }
    }

    // Validate blackout periods (B4 fix)
    if (dto.blackoutPeriods) {
      for (const bp of dto.blackoutPeriods) {
        if (bp.startDate >= bp.endDate) {
          throw new BadRequestException('Blackout startDate must be before endDate');
        }
      }
    }

    const ratePlan = this.ratePlanRepository.create({
      tenantId: dto.tenantId,
      hotelId: dto.hotelId,
      name: dto.name,
      type: dto.type,
      parentRatePlanId: dto.parentRatePlanId,
      derivationType: dto.derivationType,
      derivationValue: dto.derivationValue,
      description: dto.description,
      cancellationPolicy: (dto.cancellationPolicy as RatePlan['cancellationPolicy']) ?? null,
      mealPlan: (dto.mealPlan as RatePlan['mealPlan']) ?? null,
      paymentType: (dto.paymentType as RatePlan['paymentType']) ?? null,
      depositPercent: dto.depositPercent ?? null,
      corporateAccountId: dto.corporateAccountId || dto.accountId || null,
      corporateAccountName: corporateAccountName,
      accountId: dto.accountId || dto.corporateAccountId || null,
      accountType: dto.accountType || (dto.corporateAccountId ? 'CORPORATE' : null),
      validFrom: dto.validFrom || null,
      validTo: dto.validTo || null,
      blackoutPeriods: dto.blackoutPeriods || null,
      isAllotmentRate: dto.isAllotmentRate ?? false,
      isActive: true,
    });

    const saved = await this.ratePlanRepository.save(ratePlan);
    this.logger.log(`Rate plan created: ${saved.id}${dto.corporateAccountId ? ` (corporate: ${corporateAccountName})` : ''}`);

    await this.auditService.record({
      tenantId: dto.tenantId,
      hotelId: dto.hotelId,
      resourceType: 'rate_plan',
      resourceId: saved.id,
      resourceName: saved.name,
      action: 'CREATED',
      newData: { ...saved },
      performedBy: performedBy || SYSTEM_USER_ID,
      performedByName: performedByName || SYSTEM_USER_NAME,
    });

    return saved;
  }

  /**
   * Find rate plan by ID with optional parent loading
   */
  async findById(id: string, includeParent = false): Promise<RatePlan> {
    const relations = includeParent ? ['parentRatePlan'] : [];

    const ratePlan = await this.ratePlanRepository.findOne({
      where: { id },
      relations,
    });

    if (!ratePlan) {
      throw new NotFoundException(`Rate plan ${id} not found`);
    }

    return ratePlan;
  }

  /**
   * Find all rate plans for a hotel
   * @param options.corporateAccountId - Include corporate plans for this account (+ public plans)
   * @param options.includeAllCorporate - Include ALL plans (corporate + public) for admin views
   */
  async findByHotel(tenantId: string, hotelId: string, options?: {
    corporateAccountId?: string;
    includeAllCorporate?: boolean;
    checkInDate?: string;
    checkOutDate?: string;
    accountId?: string;
    accountType?: string;
    allotmentRatePlanIds?: string[];
  }): Promise<RatePlan[]> {
    const qb = this.ratePlanRepository.createQueryBuilder('rp')
      .where('rp.tenantId = :tenantId', { tenantId })
      .andWhere('rp.isActive = true')
      .leftJoinAndSelect('rp.parentRatePlan', 'parent')
      .leftJoinAndSelect('rp.channelMappings', 'cm');
    if (hotelId) {
      qb.andWhere('rp.hotelId = :hotelId', { hotelId });
    }

    if (options?.includeAllCorporate && options?.corporateAccountId) {
      // Strict CA view (e.g. CA detail tab): only plans belonging to this CA
      qb.andWhere('rp.corporateAccountId = :caId', { caId: options.corporateAccountId });
    } else if (!options?.includeAllCorporate) {
      if (options?.accountId) {
        // New D3: filter by accountId (public + this account's plans)
        qb.andWhere('(rp.accountId IS NULL OR rp.accountId = :accountId)', { accountId: options.accountId });
      } else if (options?.corporateAccountId) {
        // Booking form: public + CA plans
        qb.andWhere('(rp.corporateAccountId IS NULL OR rp.corporateAccountId = :caId)',
          { caId: options.corporateAccountId });
      } else {
        // Default: public plans only
        qb.andWhere('rp.accountId IS NULL');
        qb.andWhere('rp.corporateAccountId IS NULL');
      }
    }
    // else: includeAllCorporate=true (no corporateAccountId) → no filter, return everything (admin view)

    // Allotment rate filter: hide isAllotmentRate=true plans unless their ID is in active allotment list
    if (!options?.includeAllCorporate) {
      const ids = options?.allotmentRatePlanIds;
      if (ids && ids.length > 0) {
        qb.andWhere('(rp.isAllotmentRate = false OR rp.id IN (:...allotmentRatePlanIds))', { allotmentRatePlanIds: ids });
      } else {
        qb.andWhere('rp.isAllotmentRate = false');
      }
    }

    if (options?.accountType) {
      qb.andWhere('rp.accountType = :accountType', { accountType: options.accountType });
    }

    // Validity date filter: hide expired rate plans
    if (options?.checkInDate) {
      qb.andWhere('(rp.validFrom IS NULL OR rp.validFrom <= :checkInDate)', { checkInDate: options.checkInDate });
      qb.andWhere('(rp.validTo IS NULL OR rp.validTo >= :checkInDate)', { checkInDate: options.checkInDate });
    }

    qb.orderBy('rp.type', 'ASC').addOrderBy('rp.name', 'ASC');

    let results = await qb.getMany();

    // Blackout overlap filter (app-level — JSONB is small, 3-5 items typically)
    if (options?.checkInDate && options?.checkOutDate) {
      results = results.filter(rp => {
        if (!rp.blackoutPeriods?.length) return true;
        return !rp.blackoutPeriods.some(bp =>
          bp.startDate <= options.checkOutDate! && bp.endDate >= options.checkInDate!
        );
      });
    }

    return results;
  }

  /**
   * Update a rate plan
   */
  async update(id: string, dto: UpdateRatePlanDto, performedBy?: string, performedByName?: string): Promise<RatePlan> {
    const ratePlan = await this.findById(id);
    const previousData = { ...ratePlan };

    // A3 fix: corporateAccountId is immutable after creation
    const extra = dto as Record<string, unknown>;
    if ('corporateAccountId' in extra && extra.corporateAccountId !== undefined) {
      const newValue = extra.corporateAccountId;
      const currentValue = ratePlan.corporateAccountId;
      if (newValue !== currentValue) {
        throw new BadRequestException(
          'corporateAccountId is immutable after creation. To reassign: deactivate this plan and create a new one.',
        );
      }
    }

    if (dto.name !== undefined) ratePlan.name = dto.name;
    if (dto.description !== undefined) ratePlan.description = dto.description;
    if (dto.isActive !== undefined) ratePlan.isActive = dto.isActive;
    if ('derivationType' in extra && extra.derivationType !== undefined) ratePlan.derivationType = (extra.derivationType as RatePlan['derivationType']) ?? null;
    if ('derivationValue' in extra && extra.derivationValue !== undefined) ratePlan.derivationValue = (extra.derivationValue as number) ?? null;
    if ('cancellationPolicy' in extra) ratePlan.cancellationPolicy = (extra.cancellationPolicy as RatePlan['cancellationPolicy']) ?? null;
    if ('mealPlan' in extra) ratePlan.mealPlan = (extra.mealPlan as RatePlan['mealPlan']) ?? null;
    if ('paymentType' in extra) ratePlan.paymentType = (extra.paymentType as RatePlan['paymentType']) ?? null;
    if ('depositPercent' in extra) ratePlan.depositPercent = (extra.depositPercent as number) ?? null;
    if ('validFrom' in extra) ratePlan.validFrom = (extra.validFrom as string) || null;
    if ('validTo' in extra) ratePlan.validTo = (extra.validTo as string) || null;
    if ('isAllotmentRate' in extra) ratePlan.isAllotmentRate = (extra.isAllotmentRate as boolean) ?? false;
    if ('blackoutPeriods' in extra) {
      const bps = extra.blackoutPeriods as RatePlan['blackoutPeriods'];
      if (bps) {
        for (const bp of bps) {
          if (bp.startDate >= bp.endDate) {
            throw new BadRequestException('Blackout startDate must be before endDate');
          }
        }
      }
      ratePlan.blackoutPeriods = bps || null;
    }

    const updated = await this.ratePlanRepository.save(ratePlan);
    this.logger.log(`Rate plan updated: ${id}`);

    // Determine if this is an activation/deactivation or general update
    let action = 'UPDATED';
    if (dto.isActive !== undefined && dto.isActive !== previousData.isActive) {
      action = dto.isActive ? 'ACTIVATED' : 'DEACTIVATED';
    }

    await this.auditService.record({
      tenantId: updated.tenantId,
      hotelId: updated.hotelId,
      resourceType: 'rate_plan',
      resourceId: updated.id,
      resourceName: updated.name,
      action,
      previousData,
      newData: { ...updated },
      performedBy: performedBy || SYSTEM_USER_ID,
      performedByName: performedByName || SYSTEM_USER_NAME,
    });

    return updated;
  }

  /**
   * Hard delete a rate plan and all its children
   */
  async delete(id: string, performedBy?: string, performedByName?: string): Promise<void> {
    const ratePlan = await this.findById(id);

    await this.ratePlanRepository.manager.transaction(async (manager) => {
      // channel_rate_overrides → rate_plan_pricing → channel_rate_mappings → rate_plans
      await manager.query(
        `DELETE FROM channel_rate_overrides WHERE base_rate_id IN (SELECT id FROM rate_plan_pricing WHERE rate_plan_id = $1)`,
        [id],
      );
      await manager.query(`DELETE FROM rate_plan_pricing WHERE rate_plan_id = $1`, [id]);
      await manager.query(`DELETE FROM channel_rate_mappings WHERE rate_plan_id = $1`, [id]);
      await manager.query(`DELETE FROM rate_plans WHERE id = $1`, [id]);
    });

    this.logger.log(`Rate plan hard deleted: ${id}`);

    await this.auditService.record({
      tenantId: ratePlan.tenantId,
      hotelId: ratePlan.hotelId,
      resourceType: 'rate_plan',
      resourceId: ratePlan.id,
      resourceName: ratePlan.name,
      action: 'DELETED',
      previousData: { ...ratePlan },
      performedBy: performedBy || SYSTEM_USER_ID,
      performedByName: performedByName || SYSTEM_USER_NAME,
    });
  }

  /**
   * Calculate derived price from base price
   */
  async calculateDerivedPrice(
    basePrice: number,
    derivationType: 'PERCENTAGE' | 'AMOUNT',
    derivationValue: number,
  ): Promise<number> {
    if (derivationType === 'PERCENTAGE') {
      // Example: $250 + 4% = $250 * 1.04 = $260
      // Example: $250 - 10% = $250 * 0.90 = $225
      return basePrice * (1 + derivationValue / 100);
    } else {
      // Example: $250 + $10 = $260
      // Example: $250 - $10 = $240
      return basePrice + derivationValue;
    }
  }

  /**
   * Get rate plan with full parent chain
   */
  async getRatePlanWithParent(ratePlanId: string): Promise<RatePlan & { parent?: RatePlan }> {
    const ratePlan = await this.ratePlanRepository.findOne({
      where: { id: ratePlanId },
      relations: ['parentRatePlan'],
    });

    if (!ratePlan) {
      throw new NotFoundException(`Rate plan ${ratePlanId} not found`);
    }

    return ratePlan as RatePlan & { parent?: RatePlan };
  }

  /**
   * Calculate final price for a derived rate plan given base price
   */
  async calculateFinalPrice(ratePlanId: string, basePrice: number): Promise<number> {
    const ratePlan = await this.findById(ratePlanId, true);

    if (ratePlan.type === 'BASE') {
      return basePrice;
    }

    // For DERIVED rate plans, calculate from parent
    if (!ratePlan.derivationType || ratePlan.derivationValue === null) {
      throw new BadRequestException(`Rate plan ${ratePlanId} is DERIVED but missing derivation config`);
    }

    // TODO: Support chained derived rates (derived from derived)
    // For now, only support single-level derivation
    return this.calculateDerivedPrice(basePrice, ratePlan.derivationType, ratePlan.derivationValue);
  }

  /**
   * Validate no circular reference in parent chain
   */
  private async validateNoCircularReference(parentRatePlanId: string, currentId: string | null): Promise<void> {
    const visited = new Set<string>();
    let current: string | null = parentRatePlanId;

    while (current) {
      if (visited.has(current)) {
        throw new BadRequestException('Circular reference detected in rate plan parent chain');
      }

      if (current === currentId) {
        throw new BadRequestException('Cannot set rate plan as its own parent');
      }

      visited.add(current);

      const parent = await this.ratePlanRepository.findOne({
        where: { id: current },
        select: ['id', 'parentRatePlanId'],
      });

      if (!parent) {
        throw new NotFoundException(`Parent rate plan ${current} not found`);
      }

      current = parent.parentRatePlanId || null;
    }
  }

  // ============================================================
  // Audit / History
  // ============================================================


  // ============================================================
  // Channel Mapping Methods
  // ============================================================

  /**
   * Add channel mapping to rate plan
   */
  async addChannelMapping(ratePlanId: string, dto: CreateChannelMappingDto): Promise<ChannelRateMapping> {
    // Verify rate plan exists
    const ratePlan = await this.findById(ratePlanId);

    // A4 fix: Corporate rate plans cannot be mapped to OTA channels
    if (ratePlan.corporateAccountId) {
      throw new BadRequestException('Corporate rate plans cannot be mapped to OTA channels');
    }

    // Check for existing mapping
    const existing = await this.channelMappingRepository.findOne({
      where: {
        ratePlanId,
        channelProvider: dto.channelProvider,
        channelName: dto.channelName,
      },
    });

    if (existing) {
      throw new BadRequestException(
        `Channel mapping already exists for ${dto.channelProvider}/${dto.channelName}`,
      );
    }

    const mapping = this.channelMappingRepository.create({
      ratePlanId,
      channelProvider: dto.channelProvider,
      channelName: dto.channelName,
      externalRateId: dto.externalRateId,
      isActive: true,
    });

    const saved = await this.channelMappingRepository.save(mapping);
    this.logger.log(`Channel mapping created for rate plan ${ratePlanId}: ${dto.channelProvider}/${dto.channelName}`);

    return saved;
  }

  /**
   * Get all channel mappings for a rate plan
   */
  async getChannelMappings(ratePlanId: string): Promise<ChannelRateMapping[]> {
    return this.channelMappingRepository.find({
      where: { ratePlanId },
      order: { channelProvider: 'ASC', channelName: 'ASC' },
    });
  }

  /**
   * Get channel mapping by channel name
   */
  async getChannelMappingByChannel(
    ratePlanId: string,
    channelProvider: string,
    channelName: string,
  ): Promise<ChannelRateMapping | null> {
    return this.channelMappingRepository.findOne({
      where: {
        ratePlanId,
        channelProvider,
        channelName,
      },
    });
  }

  /**
   * Remove channel mapping
   */
  async removeChannelMapping(mappingId: string): Promise<void> {
    const mapping = await this.channelMappingRepository.findOne({
      where: { id: mappingId },
    });

    if (!mapping) {
      throw new NotFoundException(`Channel mapping ${mappingId} not found`);
    }

    await this.channelMappingRepository.remove(mapping);
    this.logger.log(`Channel mapping removed: ${mappingId}`);
  }

  /**
   * Find rate plans by channel
   */
  async findRatePlansByChannel(
    tenantId: string,
    hotelId: string,
    channelProvider: string,
    channelName: string,
  ): Promise<RatePlan[]> {
    const mappings = await this.channelMappingRepository
      .createQueryBuilder('crm')
      .innerJoinAndSelect('crm.ratePlan', 'rp')
      .where('rp.tenant_id = :tenantId', { tenantId })
      .andWhere('rp.hotel_id = :hotelId', { hotelId })
      .andWhere('crm.channel_provider = :channelProvider', { channelProvider })
      .andWhere('crm.channel_name = :channelName', { channelName })
      .andWhere('crm.is_active = true')
      .andWhere('rp.is_active = true')
      .andWhere('rp.corporate_account_id IS NULL') // Corporate plans must NEVER appear in channel results
      .getMany();

    return mappings.map((m) => m.ratePlan);
  }

  async getRatePlanHistory(params: {
    tenantId: string;
    hotelId: string;
    ratePlanId?: string;
    action?: string;
    startDate?: string;
    endDate?: string;
    page?: number;
    limit?: number;
  }) {
    const { tenantId, hotelId, ratePlanId, action, startDate, endDate, page = 1, limit = 50 } = params;

    const qb = this.auditLogRepository.createQueryBuilder('h')
      .where('h.tenantId = :tenantId', { tenantId })
      .andWhere('h.hotelId = :hotelId', { hotelId })
      .andWhere('h.resourceType = :resourceType', { resourceType: 'rate_plan' })
      .orderBy('h.createdAt', 'DESC');

    if (ratePlanId) qb.andWhere('h.resourceId = :ratePlanId', { ratePlanId });
    if (action) qb.andWhere('h.action = :action', { action });
    if (startDate) qb.andWhere('h.createdAt >= :startDate', { startDate });
    if (endDate) qb.andWhere('h.createdAt < :endDate', { endDate: endDate + 'T23:59:59' });

    const [items, total] = await qb
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();

    // Map to legacy shape so frontend stays unchanged
    const mappedItems = items.map((h) => ({
      id: h.id,
      tenantId: h.tenantId,
      hotelId: h.hotelId,
      ratePlanId: h.resourceId,
      ratePlanName: h.resourceName,
      action: h.action,
      previousData: h.previousData,
      newData: h.newData,
      performedBy: h.performedBy,
      performedByName: h.performedByName,
      createdAt: h.createdAt,
    }));

    return { items: mappedItems, total, page, limit };
  }
}
