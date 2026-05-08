import { Injectable, Logger, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ChannelRateMapping } from '../database/entities/channel-rate-mapping.entity';
import { RatePlanPricing } from '../database/entities/rate-plan-pricing.entity';
import { UpdateChannelPricingConfigDto } from '@hotel/contracts/pricing';
import { PricingAuditService } from '../common/pricing-audit.service';
import { BaseRateRepository } from '../database/repositories/base-rate.repository';

@Injectable()
export class ChannelPricingService {
  private readonly logger = new Logger(ChannelPricingService.name);

  constructor(
    @InjectRepository(ChannelRateMapping)
    private readonly channelRateMappingRepository: Repository<ChannelRateMapping>,
    private readonly baseRateRepo: BaseRateRepository,
    private readonly auditService: PricingAuditService,
  ) {}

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
  ): Promise<{ basePrice: number; markup: number; finalPrice: number; markupApplied: { type: 'PERCENTAGE' | 'FIXED'; value: number } | null }> {
    const date = checkInDate ? new Date(checkInDate) : new Date();

    const ratePricing = await this.baseRateRepo.findByRatePlanAndDate(ratePlanId, roomTypeId, date);
    const basePrice = ratePricing?.basePrice ?? 0;

    const markupMapping = await this.channelRateMappingRepository.findOne({
      where: { ratePlanId, channelName, tenantId, isActive: true },
    });

    if (!markupMapping?.pricingConfig?.markupType || markupMapping.pricingConfig.markupValue == null) {
      return { basePrice, markup: 0, finalPrice: basePrice, markupApplied: null };
    }

    const config = markupMapping.pricingConfig;
    let markup = 0;

    if (config.markupType === 'PERCENTAGE') {
      markup = Math.round(basePrice * config.markupValue / 100);
    } else {
      markup = config.markupValue;
    }

    let finalPrice = basePrice + markup;

    if (config.minRate != null && finalPrice < config.minRate) finalPrice = config.minRate;
    if (config.maxRate != null && finalPrice > config.maxRate) finalPrice = config.maxRate;

    return {
      basePrice,
      markup,
      finalPrice,
      markupApplied: { type: config.markupType, value: config.markupValue },
    };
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
