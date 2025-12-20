import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { HourlyPricingService } from './hourly-pricing.service';
import { CreateHourlyPricingRuleDto } from './dto/create-hourly-pricing-rule.dto';
import { UpdateHourlyPricingRuleDto } from './dto/update-hourly-pricing-rule.dto';
import { CreatePeakPeriodDto } from './dto/create-peak-period.dto';
import { UpdatePeakPeriodDto } from './dto/update-peak-period.dto';

@Controller()
export class HourlyPricingNatsController {
  private readonly logger = new Logger(HourlyPricingNatsController.name);

  constructor(private readonly hourlyPricingService: HourlyPricingService) {}

  /**
   * Create a new hourly pricing rule
   */
  @MessagePattern('pricing.hourly-rules.create')
  async createRule(
    @Payload()
    data: {
      tenantId: string;
      hotelId: string;
      dto: CreateHourlyPricingRuleDto;
    },
  ) {
    try {
      const rule = await this.hourlyPricingService.create(
        data.tenantId,
        data.hotelId,
        data.dto,
      );
      return { success: true, data: rule };
    } catch (error) {
      this.logger.error(`Error creating hourly pricing rule: ${error.message}`);
      return { success: false, message: error.message };
    }
  }

  /**
   * Update an existing hourly pricing rule
   */
  @MessagePattern('pricing.hourly-rules.update')
  async updateRule(
    @Payload()
    data: {
      id: string;
      dto: UpdateHourlyPricingRuleDto;
    },
  ) {
    try {
      const rule = await this.hourlyPricingService.update(data.id, data.dto);
      return { success: true, data: rule };
    } catch (error) {
      this.logger.error(`Error updating hourly pricing rule: ${error.message}`);
      return { success: false, message: error.message };
    }
  }

  /**
   * Find hourly pricing rule for a room type
   */
  @MessagePattern('pricing.hourly-rules.findOne')
  async findOne(
    @Payload()
    data: {
      tenantId: string;
      hotelId: string;
      roomTypeId: string;
    },
  ) {
    try {
      const rule = await this.hourlyPricingService.findOne(
        data.tenantId,
        data.hotelId,
        data.roomTypeId,
      );
      return { success: true, data: rule };
    } catch (error) {
      this.logger.error(`Error finding hourly pricing rule: ${error.message}`);
      return { success: false, message: error.message };
    }
  }

  /**
   * Find all hourly pricing rules for a hotel
   */
  @MessagePattern('pricing.hourly-rules.findAll')
  async findAll(
    @Payload()
    data: {
      tenantId: string;
      hotelId: string;
    },
  ) {
    try {
      const rules = await this.hourlyPricingService.findAll(data.tenantId, data.hotelId);
      return { success: true, data: rules };
    } catch (error) {
      this.logger.error(`Error finding hourly pricing rules: ${error.message}`);
      return { success: false, message: error.message };
    }
  }

  /**
   * Delete an hourly pricing rule
   */
  @MessagePattern('pricing.hourly-rules.delete')
  async deleteRule(
    @Payload()
    data: {
      id: string;
    },
  ) {
    try {
      await this.hourlyPricingService.delete(data.id);
      return { success: true, message: 'Rule deleted successfully' };
    } catch (error) {
      this.logger.error(`Error deleting hourly pricing rule: ${error.message}`);
      return { success: false, message: error.message };
    }
  }

  /**
   * Add a peak/off-peak period to a rule
   */
  @MessagePattern('pricing.hourly-peak-periods.create')
  async createPeakPeriod(
    @Payload()
    data: {
      tenantId: string;
      hotelId: string;
      ruleId: string;
      dto: CreatePeakPeriodDto;
    },
  ) {
    try {
      const period = await this.hourlyPricingService.addPeakPeriod(
        data.ruleId,
        data.tenantId,
        data.hotelId,
        data.dto,
      );
      return { success: true, data: period };
    } catch (error) {
      this.logger.error(`Error creating peak period: ${error.message}`);
      return { success: false, message: error.message };
    }
  }

  /**
   * Update a peak/off-peak period
   */
  @MessagePattern('pricing.hourly-peak-periods.update')
  async updatePeakPeriod(
    @Payload()
    data: {
      periodId: string;
      dto: UpdatePeakPeriodDto;
    },
  ) {
    try {
      const period = await this.hourlyPricingService.updatePeakPeriod(
        data.periodId,
        data.dto,
      );
      return { success: true, data: period };
    } catch (error) {
      this.logger.error(`Error updating peak period: ${error.message}`);
      return { success: false, message: error.message };
    }
  }

  /**
   * Delete a peak/off-peak period
   */
  @MessagePattern('pricing.hourly-peak-periods.delete')
  async deletePeakPeriod(
    @Payload()
    data: {
      periodId: string;
    },
  ) {
    try {
      await this.hourlyPricingService.deletePeakPeriod(data.periodId);
      return { success: true, message: 'Peak period deleted successfully' };
    } catch (error) {
      this.logger.error(`Error deleting peak period: ${error.message}`);
      return { success: false, message: error.message };
    }
  }

  /**
   * Calculate hourly rate with tiered blocks and peak adjustments
   */
  @MessagePattern('pricing.hourly-rate.calculate')
  async calculateHourlyRate(
    @Payload()
    data: {
      tenantId: string;
      hotelId: string;
      roomTypeId: string;
      checkIn: string;
      startTime: string;
      endTime: string;
      occupancyAdjustment?: number;
      seasonalAdjustment?: number;
      promotionDiscount?: number;
    },
  ) {
    try {
      const calculation = await this.hourlyPricingService.calculateHourlyRate({
        tenantId: data.tenantId,
        hotelId: data.hotelId,
        roomTypeId: data.roomTypeId,
        checkIn: data.checkIn,
        startTime: data.startTime,
        endTime: data.endTime,
        occupancyAdjustment: data.occupancyAdjustment || 0,
        seasonalAdjustment: data.seasonalAdjustment || 0,
        promotionDiscount: data.promotionDiscount || 0,
      });
      return { success: true, data: calculation };
    } catch (error) {
      this.logger.error(`Error calculating hourly rate: ${error.message}`);
      return { success: false, message: error.message };
    }
  }
}
