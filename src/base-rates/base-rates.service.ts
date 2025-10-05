import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Between, FindManyOptions } from 'typeorm';
import { CreateBaseRateDto } from './dto/create-base-rate.dto';
import { UpdateBaseRateDto } from './dto/update-base-rate.dto';
import { GetBaseRatesDto } from './dto/get-base-rates.dto';
import { SetSeasonalRateDto } from './dto/set-seasonal-rate.dto';
import { SetChannelRateDto } from './dto/set-channel-rate.dto';
import { RateAdjustmentType } from 'src/common/enums/rate-adjustment-type.enum';
import { RatePlanPricing } from '../database/entities/rate-plan-pricing.entity';
import { SeasonalRate } from '../database/entities/seasonal-rate.entity';
import { ChannelRate } from '../database/entities/channel-rate.entity';

@Injectable()
export class BaseRatesService {
  private readonly logger = new Logger(BaseRatesService.name);

  constructor(
    @InjectRepository(RatePlanPricing)
    private readonly baseRateRepository: Repository<RatePlanPricing>,
    @InjectRepository(SeasonalRate)
    private readonly seasonalRateRepository: Repository<SeasonalRate>,
    @InjectRepository(ChannelRate)
    private readonly channelRateRepository: Repository<ChannelRate>,
  ) {}

  /**
   * Get base rates for room types
   */
  async getBaseRates(getBaseRatesDto: GetBaseRatesDto) {
    this.logger.log(`Getting base rates with criteria: ${JSON.stringify(getBaseRatesDto)}`);
    
    const whereConditions: any = {
      tenantId: getBaseRatesDto.tenantId,
      hotelId: getBaseRatesDto.hotelId,
      isActive: true,
    };

    // Add optional filters
    if (getBaseRatesDto.roomTypeId) {
      whereConditions.roomTypeId = getBaseRatesDto.roomTypeId;
    }

    if (getBaseRatesDto.startDate && getBaseRatesDto.endDate) {
      whereConditions.startDate = Between(
        new Date(getBaseRatesDto.startDate),
        new Date(getBaseRatesDto.endDate),
      );
    }

    const baseRates = await this.baseRateRepository.find({
      where: whereConditions,
      order: { startDate: 'ASC', roomTypeId: 'ASC' },
    });

    return {
      tenantId: getBaseRatesDto.tenantId,
      hotelId: getBaseRatesDto.hotelId,
      baseRates: baseRates.map(rate => ({
        id: rate.id,
        roomTypeId: rate.roomTypeId,
        basePrice: Number(rate.basePrice),
        mondayPrice: rate.mondayPrice ? Number(rate.mondayPrice) : null,
        tuesdayPrice: rate.tuesdayPrice ? Number(rate.tuesdayPrice) : null,
        wednesdayPrice: rate.wednesdayPrice ? Number(rate.wednesdayPrice) : null,
        thursdayPrice: rate.thursdayPrice ? Number(rate.thursdayPrice) : null,
        fridayPrice: rate.fridayPrice ? Number(rate.fridayPrice) : null,
        saturdayPrice: rate.saturdayPrice ? Number(rate.saturdayPrice) : null,
        sundayPrice: rate.sundayPrice ? Number(rate.sundayPrice) : null,
        startDate: rate.startDate.toISOString().split('T')[0],
        endDate: rate.endDate.toISOString().split('T')[0],
        occupancyRules: rate.occupancyRules,
        lengthOfStayRules: rate.lengthOfStayRules,
        isActive: rate.isActive,
        createdAt: rate.createdAt.toISOString(),
        updatedAt: rate.updatedAt.toISOString(),
      })),
    };
  }

  /**
   * Create a new base rate for a room type
   */
  async createBaseRate(createBaseRateDto: CreateBaseRateDto) {
    this.logger.log(`Creating base rate: ${JSON.stringify(createBaseRateDto)}`);
    
    // Check for overlapping base rates
    const existingRate = await this.baseRateRepository.findOne({
      where: {
        tenantId: createBaseRateDto.tenantId,
        hotelId: createBaseRateDto.hotelId,
        roomTypeId: createBaseRateDto.roomTypeId,
        isActive: true,
        startDate: Between(
          new Date(createBaseRateDto.startDate),
          new Date(createBaseRateDto.endDate),
        ),
      },
    });

    if (existingRate) {
      throw new Error(
        `Overlapping base rate exists for room type ${createBaseRateDto.roomTypeId} in the specified date range`
      );
    }

    // Create new base rate
    const baseRate = this.baseRateRepository.create({
      ...createBaseRateDto,
      startDate: new Date(createBaseRateDto.startDate),
      endDate: new Date(createBaseRateDto.endDate),
      isActive: true,
    });

    const savedRate = await this.baseRateRepository.save(baseRate);

    return this.formatBaseRateResponse(savedRate);
  }

  /**
   * Update a base rate
   */
  async updateBaseRate(id: string, updateBaseRateDto: UpdateBaseRateDto) {
    this.logger.log(`Updating base rate ${id}: ${JSON.stringify(updateBaseRateDto)}`);
    
    const baseRate = await this.baseRateRepository.findOne({ where: { id } });
    
    if (!baseRate) {
      throw new NotFoundException(`Base rate with ID ${id} not found`);
    }

    // Update fields
    Object.assign(baseRate, updateBaseRateDto);
    
    if (updateBaseRateDto.startDate) {
      baseRate.startDate = new Date(updateBaseRateDto.startDate);
    }
    
    if (updateBaseRateDto.endDate) {
      baseRate.endDate = new Date(updateBaseRateDto.endDate);
    }

    const savedRate = await this.baseRateRepository.save(baseRate);
    return this.formatBaseRateResponse(savedRate);
  }

  /**
   * Set seasonal rates for room types
   */
  async setSeasonalRate(setSeasonalRateDto: SetSeasonalRateDto) {
    this.logger.log(`Setting seasonal rate: ${JSON.stringify(setSeasonalRateDto)}`);
    
    // Check for overlapping seasonal rates
    const existingRate = await this.seasonalRateRepository.findOne({
      where: {
        tenantId: setSeasonalRateDto.tenantId,
        hotelId: setSeasonalRateDto.hotelId,
        seasonName: setSeasonalRateDto.seasonName,
        isActive: true,
      },
    });

    if (existingRate) {
      throw new Error(
        `Seasonal rate with name '${setSeasonalRateDto.seasonName}' already exists`
      );
    }

    const seasonalRate = this.seasonalRateRepository.create({
      ...setSeasonalRateDto,
      startDate: new Date(setSeasonalRateDto.startDate),
      endDate: new Date(setSeasonalRateDto.endDate),
      isActive: true,
    });

    const savedRate = await this.seasonalRateRepository.save(seasonalRate);

    return {
      id: savedRate.id,
      tenantId: savedRate.tenantId,
      hotelId: savedRate.hotelId,
      roomTypeId: savedRate.roomTypeId,
      seasonName: savedRate.seasonName,
      startDate: savedRate.startDate.toISOString().split('T')[0],
      endDate: savedRate.endDate.toISOString().split('T')[0],
      adjustmentType: savedRate.adjustmentType,
      adjustmentValue: Number(savedRate.adjustmentValue),
      description: savedRate.description,
      isActive: savedRate.isActive,
      createdAt: savedRate.createdAt.toISOString(),
    };
  }

  /**
   * Get seasonal rates
   */
  async getSeasonalRates(tenantId: string, hotelId: string, seasonId?: string) {
    this.logger.log(`Getting seasonal rates for tenant ${tenantId}, hotel ${hotelId}, season ${seasonId || 'all'}`);
    
    const whereConditions: any = { 
      tenantId, 
      hotelId, 
      isActive: true 
    };

    if (seasonId) {
      whereConditions.id = seasonId;
    }

    const seasonalRates = await this.seasonalRateRepository.find({
      where: whereConditions,
      order: { startDate: 'ASC' },
    });

    return {
      tenantId,
      hotelId,
      seasonalRates: seasonalRates.map(rate => ({
        id: rate.id,
        roomTypeId: rate.roomTypeId,
        seasonName: rate.seasonName,
        startDate: rate.startDate.toISOString().split('T')[0],
        endDate: rate.endDate.toISOString().split('T')[0],
        adjustmentType: rate.adjustmentType,
        adjustmentValue: Number(rate.adjustmentValue),
        description: rate.description,
        isActive: rate.isActive,
        createdAt: rate.createdAt.toISOString(),
      })),
    };
  }

  /**
   * Set channel-specific rates
   */
  async setChannelRate(setChannelRateDto: SetChannelRateDto) {
    this.logger.log(`Setting channel rate: ${JSON.stringify(setChannelRateDto)}`);
    
    // Check for existing channel rate
    const existingRate = await this.channelRateRepository.findOne({
      where: {
        tenantId: setChannelRateDto.tenantId,
        hotelId: setChannelRateDto.hotelId,
        channelName: setChannelRateDto.channelName,
        isActive: true,
      },
    });

    if (existingRate) {
      // Update existing rate
      Object.assign(existingRate, setChannelRateDto);
      const savedRate = await this.channelRateRepository.save(existingRate);
      return this.formatChannelRateResponse(savedRate);
    } else {
      // Create new rate
      const channelRate = this.channelRateRepository.create({
        ...setChannelRateDto,
        isActive: true,
      });

      const savedRate = await this.channelRateRepository.save(channelRate);
      return this.formatChannelRateResponse(savedRate);
    }
  }

  /**
   * Get channel-specific rates
   */
  async getChannelRates(tenantId: string, hotelId: string, channelName?: string) {
    this.logger.log(`Getting channel rates for tenant ${tenantId}, hotel ${hotelId}, channel ${channelName || 'all'}`);
    
    const whereConditions: any = { 
      tenantId, 
      hotelId, 
      isActive: true 
    };

    if (channelName) {
      whereConditions.channelName = channelName;
    }

    const channelRates = await this.channelRateRepository.find({
      where: whereConditions,
      order: { channelName: 'ASC' },
    });

    return {
      tenantId,
      hotelId,
      channelRates: channelRates.map(rate => this.formatChannelRateResponse(rate)),
    };
  }

  /**
   * Get occupancy-based pricing rules from base rates
   */
  async getOccupancyRules(tenantId: string, hotelId: string) {
    this.logger.log(`Getting occupancy rules for tenant ${tenantId}, hotel ${hotelId}`);
    
    const baseRates = await this.baseRateRepository.find({
      where: { 
        tenantId, 
        hotelId, 
        isActive: true 
      },
      order: { roomTypeId: 'ASC' },
    });

    const occupancyRules = baseRates
      .filter(rate => rate.occupancyRules)
      .map(rate => ({
        id: rate.id,
        roomTypeId: rate.roomTypeId,
        occupancyRules: rate.occupancyRules,
      }));

    return {
      tenantId,
      hotelId,
      occupancyRules,
    };
  }

  /**
   * Update occupancy-based pricing rules
   */
  async updateOccupancyRules(updateOccupancyRulesDto: any) {
    this.logger.log(`Updating occupancy rules: ${JSON.stringify(updateOccupancyRulesDto)}`);
    
    const baseRate = await this.baseRateRepository.findOne({
      where: { 
        id: updateOccupancyRulesDto.baseRateId 
      },
    });

    if (!baseRate) {
      throw new NotFoundException(`Base rate with ID ${updateOccupancyRulesDto.baseRateId} not found`);
    }

    baseRate.occupancyRules = updateOccupancyRulesDto.occupancyRules;
    const savedRate = await this.baseRateRepository.save(baseRate);

    return {
      id: savedRate.id,
      roomTypeId: savedRate.roomTypeId,
      occupancyRules: savedRate.occupancyRules,
      updatedAt: savedRate.updatedAt.toISOString(),
    };
  }

  /**
   * Get length-of-stay pricing rules from base rates
   */
  async getLengthOfStayRules(tenantId: string, hotelId: string) {
    this.logger.log(`Getting length-of-stay rules for tenant ${tenantId}, hotel ${hotelId}`);
    
    const baseRates = await this.baseRateRepository.find({
      where: { 
        tenantId, 
        hotelId, 
        isActive: true 
      },
      order: { roomTypeId: 'ASC' },
    });

    const lengthOfStayRules = baseRates
      .filter(rate => rate.lengthOfStayRules)
      .map(rate => ({
        id: rate.id,
        roomTypeId: rate.roomTypeId,
        lengthOfStayRules: rate.lengthOfStayRules,
      }));

    return {
      tenantId,
      hotelId,
      lengthOfStayRules,
    };
  }

  /**
   * Update length-of-stay pricing rules
   */
  async updateLengthOfStayRules(updateLengthOfStayRulesDto: any) {
    this.logger.log(`Updating length-of-stay rules: ${JSON.stringify(updateLengthOfStayRulesDto)}`);
    
    const baseRate = await this.baseRateRepository.findOne({
      where: { 
        id: updateLengthOfStayRulesDto.baseRateId 
      },
    });

    if (!baseRate) {
      throw new NotFoundException(`Base rate with ID ${updateLengthOfStayRulesDto.baseRateId} not found`);
    }

    baseRate.lengthOfStayRules = updateLengthOfStayRulesDto.lengthOfStayRules;
    const savedRate = await this.baseRateRepository.save(baseRate);

    return {
      id: savedRate.id,
      roomTypeId: savedRate.roomTypeId,
      lengthOfStayRules: savedRate.lengthOfStayRules,
      updatedAt: savedRate.updatedAt.toISOString(),
    };
  }

  // Helper methods
  private formatBaseRateResponse(rate: RatePlanPricing) {
    return {
      id: rate.id,
      tenantId: rate.tenantId,
      hotelId: rate.hotelId,
      roomTypeId: rate.roomTypeId,
      basePrice: Number(rate.basePrice),
      mondayPrice: rate.mondayPrice ? Number(rate.mondayPrice) : null,
      tuesdayPrice: rate.tuesdayPrice ? Number(rate.tuesdayPrice) : null,
      wednesdayPrice: rate.wednesdayPrice ? Number(rate.wednesdayPrice) : null,
      thursdayPrice: rate.thursdayPrice ? Number(rate.thursdayPrice) : null,
      fridayPrice: rate.fridayPrice ? Number(rate.fridayPrice) : null,
      saturdayPrice: rate.saturdayPrice ? Number(rate.saturdayPrice) : null,
      sundayPrice: rate.sundayPrice ? Number(rate.sundayPrice) : null,
      startDate: rate.startDate.toISOString().split('T')[0],
      endDate: rate.endDate.toISOString().split('T')[0],
      occupancyRules: rate.occupancyRules,
      lengthOfStayRules: rate.lengthOfStayRules,
      isActive: rate.isActive,
      createdAt: rate.createdAt.toISOString(),
      updatedAt: rate.updatedAt.toISOString(),
    };
  }

  private formatChannelRateResponse(rate: ChannelRate) {
    return {
      id: rate.id,
      tenantId: rate.tenantId,
      hotelId: rate.hotelId,
      roomTypeId: rate.roomTypeId,
      channelName: rate.channelName,
      startDate: rate.startDate.toISOString().split('T')[0],
      endDate: rate.endDate.toISOString().split('T')[0],
      adjustmentType: rate.adjustmentType,
      adjustmentValue: Number(rate.adjustmentValue),
      description: rate.description,
      isActive: rate.isActive,
      createdAt: rate.createdAt.toISOString(),
      updatedAt: rate.updatedAt.toISOString(),
    };
  }
}