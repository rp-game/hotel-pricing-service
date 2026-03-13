import { Injectable, Logger, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { RatePlan } from '../database/entities/rate-plan.entity';
import { ChannelRateMapping } from '../database/entities/channel-rate-mapping.entity';
import {
  CreateRatePlanRequest as CreateRatePlanDto,
  UpdateRatePlanDto,
  CreateChannelMappingDto,
} from '@hotel/contracts/pricing';

@Injectable()
export class RatePlanService {
  private readonly logger = new Logger(RatePlanService.name);

  constructor(
    @InjectRepository(RatePlan)
    private readonly ratePlanRepository: Repository<RatePlan>,
    @InjectRepository(ChannelRateMapping)
    private readonly channelMappingRepository: Repository<ChannelRateMapping>,
  ) {}

  /**
   * Create a new rate plan
   */
  async create(dto: CreateRatePlanDto): Promise<RatePlan> {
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
      isActive: true,
    });

    const saved = await this.ratePlanRepository.save(ratePlan);
    this.logger.log(`Rate plan created: ${saved.id}`);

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
   */
  async findByHotel(tenantId: string, hotelId: string): Promise<RatePlan[]> {
    return this.ratePlanRepository.find({
      where: { tenantId, hotelId, isActive: true },
      relations: ['parentRatePlan', 'channelMappings'],
      order: { type: 'ASC', name: 'ASC' },
    });
  }

  /**
   * Update a rate plan
   */
  async update(id: string, dto: UpdateRatePlanDto): Promise<RatePlan> {
    const ratePlan = await this.findById(id);

    if (dto.name !== undefined) ratePlan.name = dto.name;
    if (dto.description !== undefined) ratePlan.description = dto.description;
    if (dto.isActive !== undefined) ratePlan.isActive = dto.isActive;
    const extra = dto as Record<string, unknown>;
    if ('cancellationPolicy' in extra) ratePlan.cancellationPolicy = (extra.cancellationPolicy as RatePlan['cancellationPolicy']) ?? null;
    if ('mealPlan' in extra) ratePlan.mealPlan = (extra.mealPlan as RatePlan['mealPlan']) ?? null;
    if ('paymentType' in extra) ratePlan.paymentType = (extra.paymentType as RatePlan['paymentType']) ?? null;
    if ('depositPercent' in extra) ratePlan.depositPercent = (extra.depositPercent as number) ?? null;

    const updated = await this.ratePlanRepository.save(ratePlan);
    this.logger.log(`Rate plan updated: ${id}`);

    return updated;
  }

  /**
   * Soft delete a rate plan
   */
  async delete(id: string): Promise<void> {
    const ratePlan = await this.findById(id);

    // Check if any base_rates are using this rate plan
    const usageCount = await this.ratePlanRepository
      .createQueryBuilder('rp')
      .innerJoin('base_rates', 'br', 'br.rate_plan_id = rp.id')
      .where('rp.id = :id', { id })
      .getCount();

    if (usageCount > 0) {
      throw new BadRequestException(
        `Cannot delete rate plan ${id} - it is currently used by ${usageCount} rate(s)`,
      );
    }

    await this.ratePlanRepository.update(id, { isActive: false });
    this.logger.log(`Rate plan soft deleted: ${id}`);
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
  // Channel Mapping Methods
  // ============================================================

  /**
   * Add channel mapping to rate plan
   */
  async addChannelMapping(ratePlanId: string, dto: CreateChannelMappingDto): Promise<ChannelRateMapping> {
    // Verify rate plan exists
    await this.findById(ratePlanId);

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
      .getMany();

    return mappings.map((m) => m.ratePlan);
  }
}
