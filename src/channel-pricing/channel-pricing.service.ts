import { Inject, Injectable, Logger, NotFoundException, BadRequestException } from '@nestjs/common';
import { ClientProxy } from '@nestjs/microservices';
import { firstValueFrom, timeout } from 'rxjs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ChannelRateMapping } from '../database/entities/channel-rate-mapping.entity';
import { RatePlanPricing } from '../database/entities/rate-plan-pricing.entity';
import { RatePlan } from '../database/entities/rate-plan.entity';
import { RoomTypeBaseRate } from '../database/entities/room-type-base-rate.entity';
import { UpdateChannelPricingConfigDto, calculateTax, DEFAULT_TAX_CONFIG, TaxConfig } from '@hotel/contracts/pricing';
import { PricingAuditService } from '../common/pricing-audit.service';
import { BaseRateRepository } from '../database/repositories/base-rate.repository';

@Injectable()
export class ChannelPricingService {
  private readonly logger = new Logger(ChannelPricingService.name);

  constructor(
    @InjectRepository(ChannelRateMapping)
    private readonly channelRateMappingRepository: Repository<ChannelRateMapping>,
    @InjectRepository(RatePlan)
    private readonly ratePlanRepository: Repository<RatePlan>,
    @InjectRepository(RoomTypeBaseRate)
    private readonly roomTypeBaseRateRepository: Repository<RoomTypeBaseRate>,
    private readonly baseRateRepo: BaseRateRepository,
    private readonly auditService: PricingAuditService,
    @Inject('INVENTORY_SERVICE') private readonly inventoryClient: ClientProxy,
  ) {}

  private async getHotelTaxConfig(hotelId: string): Promise<TaxConfig> {
    try {
      const response: any = await firstValueFrom(
        this.inventoryClient.send('hotels.findOne', { id: hotelId }).pipe(timeout(3000)),
      );
      const raw = response?.data?.operationSettings?.taxConfiguration;
      if (raw) {
        return {
          vatRate: typeof raw.vatRate === 'number' ? raw.vatRate : DEFAULT_TAX_CONFIG.vatRate,
          serviceChargeRate:
            typeof raw.serviceChargeRate === 'number'
              ? raw.serviceChargeRate
              : DEFAULT_TAX_CONFIG.serviceChargeRate,
        };
      }
    } catch (err) {
      this.logger.warn(`[calculateForOta] Failed to fetch tax config for hotel ${hotelId}: ${(err as Error).message}, using defaults`);
    }
    return { ...DEFAULT_TAX_CONFIG };
  }

  async getChannelRateMapping(id: string, tenantId: string): Promise<ChannelRateMapping> {
    const mapping = await this.channelRateMappingRepository.findOne({
      where: { id, tenantId },
    });

    if (!mapping) {
      throw new NotFoundException(`Channel rate mapping with ID ${id} not found`);
    }

    return mapping;
  }

  async getByRatePlan(ratePlanId: string, tenantId: string, channelName?: string): Promise<ChannelRateMapping[]> {
    const where: any = { ratePlanId, tenantId };
    if (channelName) where.channelName = channelName;
    return this.channelRateMappingRepository.find({
      where,
      order: { channelName: 'ASC' },
    });
  }

  async upsertMarkup(
    ratePlanId: string,
    channelName: string,
    tenantId: string,
    hotelId: string,
    pricingConfig?: UpdateChannelPricingConfigDto,
  ): Promise<ChannelRateMapping> {
    let mapping = await this.channelRateMappingRepository.findOne({
      where: { ratePlanId, channelName, tenantId },
    });

    if (mapping) {
      const previous = { ...mapping.pricingConfig };
      mapping.pricingConfig = pricingConfig ? { ...mapping.pricingConfig, ...pricingConfig } : mapping.pricingConfig;
      const saved = await this.channelRateMappingRepository.save(mapping);
      await this.auditService.record({
        tenantId, hotelId,
        resourceType: 'channel_pricing',
        resourceId: saved.id, resourceName: `${ratePlanId}:${channelName}`,
        action: 'UPDATED', previousData: previous, newData: { ...saved.pricingConfig },
      });
      return saved;
    }

    const newMapping = this.channelRateMappingRepository.create({
      ratePlanId, channelName, tenantId, hotelId,
      isActive: true,
      pricingConfig: pricingConfig ?? null,
    });

    const saved = await this.channelRateMappingRepository.save(newMapping);
    await this.auditService.record({
      tenantId, hotelId,
      resourceType: 'channel_pricing',
      resourceId: saved.id, resourceName: `${ratePlanId}:${channelName}`,
      action: 'CREATED', previousData: null, newData: { ...saved.pricingConfig },
    });
    return saved;
  }

  async deleteMarkup(id: string, tenantId: string): Promise<void> {
    const mapping = await this.getChannelRateMapping(id, tenantId);
    await this.channelRateMappingRepository.remove(mapping);
    await this.auditService.record({
      tenantId, hotelId: mapping.hotelId,
      resourceType: 'channel_pricing',
      resourceId: id, resourceName: `${mapping.ratePlanId}:${mapping.channelName}`,
      action: 'DELETED', previousData: { ...mapping.pricingConfig }, newData: null,
    });
  }

  async calculateForOta(
    ratePlanId: string,
    roomTypeId: string,
    hotelId: string,
    channelName: string,
    tenantId: string,
    checkInDate?: string,
    checkOutDate?: string,
  ): Promise<{ basePrice: number; markup: number; finalPrice: number; markupApplied: { type: 'PERCENTAGE' | 'FIXED'; value: number } | null; perNightPrices?: Record<string, number> }> {
    const fromDate = checkInDate ? new Date(checkInDate) : new Date();
    const toDate = checkOutDate ? new Date(checkOutDate) : fromDate;

    const markupMapping = await this.channelRateMappingRepository.findOne({
      where: { ratePlanId, channelName, tenantId, isActive: true },
    });

    const config = markupMapping?.pricingConfig;
    const hasMarkup = config?.markupType != null && config?.markupValue != null;

    const taxConfig = await this.getHotelTaxConfig(hotelId);
    const applyTax = (price: number): number =>
      price > 0 ? calculateTax(price, taxConfig).grossAmount : price;

    const applyMarkup = (price: number): number => {
      if (!hasMarkup) return price;
      let markup = config.markupType === 'PERCENTAGE'
        ? Math.round(price * config.markupValue / 100)
        : config.markupValue;
      let final = price + markup;
      if (config.minRate != null && final < config.minRate) final = config.minRate;
      if (config.maxRate != null && final > config.maxRate) final = config.maxRate;
      return final;
    };

    const applyMarkupAndTax = (price: number): number => applyTax(applyMarkup(price));

    let pricingRows = await this.baseRateRepo.findByRatePlanAndDateRange(ratePlanId, roomTypeId, fromDate, toDate);

    if (pricingRows.length === 0) {
      const ratePlan = await this.ratePlanRepository.findOne({ where: { id: ratePlanId } });
      if (ratePlan?.parentRatePlanId) {
        this.logger.debug(`[calculateForOta] No rows for ${ratePlanId}, falling back to parent ${ratePlan.parentRatePlanId}`);
        pricingRows = await this.baseRateRepo.findByRatePlanAndDateRange(ratePlan.parentRatePlanId, roomTypeId, fromDate, toDate);
      }
    }

    // Final fallback: use room_type_base_rates (Layer 1) as a flat price for all nights
    if (pricingRows.length === 0) {
      this.logger.debug(`[calculateForOta] No rate_plan_pricing rows — falling back to room_type_base_rates for room=${roomTypeId}`);
      const baseRateRow = await this.roomTypeBaseRateRepository.findOne({
        where: { tenantId, hotelId, roomTypeId, isActive: true },
      });

      const flatBase = baseRateRow ? Number(baseRateRow.baseRate) : 0;
      this.logger.debug(`[calculateForOta] Layer1 baseRateRow=${baseRateRow ? `id=${baseRateRow.id} baseRate=${baseRateRow.baseRate}` : 'NOT_FOUND'} flatBase=${flatBase} tenantId=${tenantId} hotelId=${hotelId} roomTypeId=${roomTypeId}`);
      const perNightPrices: Record<string, number> = {};
      const current = new Date(fromDate);
      while (current <= toDate) {
        const dayStr = current.toISOString().slice(0, 10);
        perNightPrices[dayStr] = applyMarkupAndTax(flatBase);
        current.setDate(current.getDate() + 1);
      }
      const checkInStr = fromDate.toISOString().slice(0, 10);
      const finalPrice = perNightPrices[checkInStr] ?? 0;
      const markup = applyMarkup(flatBase) - flatBase;
      return {
        basePrice: flatBase,
        markup,
        finalPrice,
        markupApplied: hasMarkup ? { type: config.markupType, value: config.markupValue } : null,
        perNightPrices,
      };
    }

    const perNightPrices: Record<string, number> = {};
    const current = new Date(fromDate);

    while (current <= toDate) {
      const dayStr = current.toISOString().slice(0, 10);
      const row = pricingRows.find(r => new Date(r.startDate) <= current && new Date(r.endDate) >= current);

      if (!row) {
        this.logger.warn(`[calculateForOta] No pricing row covers ${dayStr} for ratePlan=${ratePlanId} room=${roomTypeId}`);
      } else {
        const dayBase = this.getDayPrice(row, current);
        perNightPrices[dayStr] = applyMarkupAndTax(dayBase);
      }

      current.setDate(current.getDate() + 1);
    }

    // For single-date or backward-compat: use checkInDate price as finalPrice
    const checkInStr = fromDate.toISOString().slice(0, 10);
    const checkInRow = pricingRows.find(r => new Date(r.startDate) <= fromDate && new Date(r.endDate) >= fromDate);
    const basePrice = checkInRow ? this.getDayPrice(checkInRow, fromDate) : 0;

    let markup = 0;
    let finalPrice = basePrice;
    if (hasMarkup && basePrice > 0) {
      if (config.markupType === 'PERCENTAGE') {
        markup = Math.round(basePrice * config.markupValue / 100);
      } else {
        markup = config.markupValue;
      }
      finalPrice = basePrice + markup;
      if (config.minRate != null && finalPrice < config.minRate) finalPrice = config.minRate;
      if (config.maxRate != null && finalPrice > config.maxRate) finalPrice = config.maxRate;
    }
    finalPrice = applyTax(finalPrice);

    return {
      basePrice,
      markup,
      finalPrice: perNightPrices[checkInStr] ?? finalPrice,
      markupApplied: hasMarkup ? { type: config.markupType, value: config.markupValue } : null,
      perNightPrices,
    };
  }

  private getDayPrice(row: RatePlanPricing, date: Date): number {
    const dayMap = ['sundayPrice', 'mondayPrice', 'tuesdayPrice', 'wednesdayPrice', 'thursdayPrice', 'fridayPrice', 'saturdayPrice'];
    const dayPrice = row[dayMap[date.getDay()]];
    return (dayPrice != null && dayPrice > 0) ? dayPrice : row.basePrice;
  }

  async updatePricingConfig(
    id: string,
    tenantId: string,
    dto: UpdateChannelPricingConfigDto,
    performedBy?: string,
    performedByName?: string,
  ): Promise<ChannelRateMapping> {
    this.logger.log(`Updating pricing config for channel rate mapping ${id}`);

    const mapping = await this.getChannelRateMapping(id, tenantId);
    const previous = { ...mapping.pricingConfig };

    if (dto.minRate && dto.maxRate && dto.minRate > dto.maxRate) {
      throw new BadRequestException('minRate cannot be greater than maxRate');
    }

    mapping.pricingConfig = {
      ...mapping.pricingConfig,
      ...dto,
    };

    const saved = await this.channelRateMappingRepository.save(mapping);

    await this.auditService.record({
      tenantId, hotelId: mapping.hotelId,
      resourceType: 'channel_pricing',
      resourceId: id, resourceName: id,
      action: 'UPDATED', previousData: previous, newData: { ...saved.pricingConfig },
      performedBy, performedByName,
    });

    return saved;
  }

  async clearPricingConfig(id: string, tenantId: string, performedBy?: string, performedByName?: string): Promise<ChannelRateMapping> {
    this.logger.log(`Clearing pricing config for channel rate mapping ${id}`);

    const mapping = await this.getChannelRateMapping(id, tenantId);
    const previousData = { pricingConfig: mapping.pricingConfig };
    mapping.pricingConfig = null;

    const saved = await this.channelRateMappingRepository.save(mapping);

    await this.auditService.record({
      tenantId,
      hotelId: mapping.hotelId,
      resourceType: 'channel_pricing',
      resourceId: id,
      resourceName: mapping.channelName ?? id,
      action: 'UPDATED',
      previousData,
      newData: { pricingConfig: null },
      performedBy,
      performedByName,
    });

    return saved;
  }
}
