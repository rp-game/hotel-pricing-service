import { Injectable, Logger, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ChannelRateMapping } from '../database/entities/channel-rate-mapping.entity';
import { UpdateChannelPricingConfigDto } from './dto/update-channel-pricing-config.dto';

@Injectable()
export class ChannelPricingService {
  private readonly logger = new Logger(ChannelPricingService.name);

  constructor(
    @InjectRepository(ChannelRateMapping)
    private readonly channelRateMappingRepository: Repository<ChannelRateMapping>,
  ) {}

  async getChannelRateMapping(id: string, tenantId: string): Promise<ChannelRateMapping> {
    const mapping = await this.channelRateMappingRepository
      .createQueryBuilder('crm')
      .leftJoinAndSelect('crm.ratePlan', 'rp')
      .where('crm.id = :id', { id })
      .andWhere('rp.tenantId = :tenantId', { tenantId })
      .getOne();

    if (!mapping) {
      throw new NotFoundException(`Channel rate mapping with ID ${id} not found`);
    }

    return mapping;
  }

  async updatePricingConfig(
    id: string,
    tenantId: string,
    dto: UpdateChannelPricingConfigDto,
  ): Promise<ChannelRateMapping> {
    this.logger.log(`Updating pricing config for channel rate mapping ${id}`);

    const mapping = await this.getChannelRateMapping(id, tenantId);

    if (dto.minRate && dto.maxRate && dto.minRate > dto.maxRate) {
      throw new BadRequestException('minRate cannot be greater than maxRate');
    }

    // Merge existing config with new values
    mapping.pricingConfig = {
      ...mapping.pricingConfig,
      ...dto,
    };

    return this.channelRateMappingRepository.save(mapping);
  }

  async clearPricingConfig(id: string, tenantId: string): Promise<ChannelRateMapping> {
    this.logger.log(`Clearing pricing config for channel rate mapping ${id}`);

    const mapping = await this.getChannelRateMapping(id, tenantId);
    mapping.pricingConfig = null;

    return this.channelRateMappingRepository.save(mapping);
  }

  async getByRatePlan(ratePlanId: string, tenantId: string): Promise<ChannelRateMapping[]> {
    return this.channelRateMappingRepository
      .createQueryBuilder('crm')
      .leftJoinAndSelect('crm.ratePlan', 'rp')
      .where('crm.ratePlanId = :ratePlanId', { ratePlanId })
      .andWhere('rp.tenantId = :tenantId', { tenantId })
      .getMany();
  }
}
