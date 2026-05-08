import { Injectable, Logger, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ChannelRateMapping } from '../database/entities/channel-rate-mapping.entity';
import { UpdateChannelPricingConfigDto } from '@hotel/contracts/pricing';
import { PricingAuditService } from '../common/pricing-audit.service';

@Injectable()
export class ChannelPricingService {
  private readonly logger = new Logger(ChannelPricingService.name);

  constructor(
    @InjectRepository(ChannelRateMapping)
    private readonly channelRateMappingRepository: Repository<ChannelRateMapping>,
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

  async getByHotel(hotelId: string, tenantId: string, channelProvider?: string): Promise<ChannelRateMapping[]> {
    const where: any = { hotelId, tenantId };
    if (channelProvider) where.channelProvider = channelProvider;
    return this.channelRateMappingRepository.find({
      where,
      order: { channelProvider: 'ASC', channelName: 'ASC' },
    });
  }

  async getExternalRateId(hotelId: string, channelName: string, channelProvider: string): Promise<string | null> {
    const mapping = await this.channelRateMappingRepository.findOne({
      where: { hotelId, channelName, channelProvider, isActive: true },
    });
    return mapping?.externalRateId ?? null;
  }

  async getOtaChannels(hotelId: string, tenantId: string): Promise<string[]> {
    const rows = await this.channelRateMappingRepository
      .createQueryBuilder('crm')
      .select('DISTINCT crm.channel_name', 'channelName')
      .where('crm.hotel_id = :hotelId', { hotelId })
      .andWhere('crm.tenant_id = :tenantId', { tenantId })
      .andWhere('crm.is_active = true')
      .getRawMany();
    return rows.map((r) => r.channelName);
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
