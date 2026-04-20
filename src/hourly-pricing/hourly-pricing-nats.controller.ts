import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { HourlyPricingService } from './hourly-pricing.service';
import {
  HourlyRateCalculation,
  CreateHourlyPricingRuleRequest,
  CreateHourlyPricingRuleNatsResponse,
  CreateHourlyPricingRuleDto,
  UpdateHourlyPricingRuleRequest,
  UpdateHourlyPricingRuleNatsResponse,
  UpdateHourlyPricingRuleDto,
  FindOneHourlyPricingRuleRequest,
  FindOneHourlyPricingRuleNatsResponse,
  FindAllHourlyPricingRulesRequest,
  FindAllHourlyPricingRulesNatsResponse,
  DeleteHourlyPricingRuleRequest,
  DeleteHourlyPricingRuleNatsResponse,
  CreatePeakPeriodRequest,
  CreatePeakPeriodNatsResponse,
  CreatePeakPeriodDto,
  UpdatePeakPeriodRequest,
  UpdatePeakPeriodNatsResponse,
  UpdatePeakPeriodDto,
  DeletePeakPeriodRequest,
  DeletePeakPeriodNatsResponse,
  CalculateHourlyRateRequest,
  CalculateHourlyRateNatsResponse,
} from '@hotel/contracts/pricing';
import { NatsResponseHelper } from '../common/nats-response.helper';
import { convertDatesToISO, convertArrayDatesToISO } from '../common/contract-type-converters';

@Controller()
export class HourlyPricingNatsController {
  private readonly logger = new Logger(HourlyPricingNatsController.name);

  constructor(private readonly hourlyPricingService: HourlyPricingService) {}

  /**
   * Create a new hourly pricing rule
   */
  @MessagePattern('pricing.hourly-rules.create')
  async createRule(
    @Payload() data: CreateHourlyPricingRuleRequest,
  ): Promise<CreateHourlyPricingRuleNatsResponse> {
    try {
      const rule = await this.hourlyPricingService.create(
        data.tenantId,
        data.hotelId,
        data.dto,
        data.performedBy,
        data.performedByName,
      );
      return NatsResponseHelper.success({ data: convertDatesToISO(rule) });
    } catch (error) {
      this.logger.error(`Error creating hourly pricing rule: ${error.message}`);
      return NatsResponseHelper.fromError(error);
    }
  }

  /**
   * Update an existing hourly pricing rule
   */
  @MessagePattern('pricing.hourly-rules.update')
  async updateRule(
    @Payload() data: UpdateHourlyPricingRuleRequest,
  ): Promise<UpdateHourlyPricingRuleNatsResponse> {
    try {
      const rule = await this.hourlyPricingService.update(data.id, data.dto, data.performedBy, data.performedByName);
      return NatsResponseHelper.success({ data: convertDatesToISO(rule) });
    } catch (error) {
      this.logger.error(`Error updating hourly pricing rule: ${error.message}`);
      return NatsResponseHelper.fromError(error);
    }
  }

  /**
   * Find hourly pricing rule for a room type
   */
  @MessagePattern('pricing.hourly-rules.findOne')
  async findOne(
    @Payload() data: FindOneHourlyPricingRuleRequest,
  ): Promise<FindOneHourlyPricingRuleNatsResponse> {
    try {
      const rule = await this.hourlyPricingService.findOne(
        data.tenantId,
        data.hotelId,
        data.roomTypeId,
      );
      return NatsResponseHelper.success({ data: convertDatesToISO(rule) });
    } catch (error) {
      this.logger.error(`Error finding hourly pricing rule: ${error.message}`);
      return NatsResponseHelper.fromError(error);
    }
  }

  /**
   * Find all hourly pricing rules for a hotel
   */
  @MessagePattern('pricing.hourly-rules.findAll')
  async findAll(
    @Payload() data: FindAllHourlyPricingRulesRequest,
  ): Promise<FindAllHourlyPricingRulesNatsResponse> {
    try {
      const rules = await this.hourlyPricingService.findAll(data.tenantId, data.hotelId);
      return NatsResponseHelper.success({ data: convertArrayDatesToISO(rules) });
    } catch (error) {
      this.logger.error(`Error finding hourly pricing rules: ${error.message}`);
      return NatsResponseHelper.fromError(error);
    }
  }

  /**
   * Delete an hourly pricing rule
   */
  @MessagePattern('pricing.hourly-rules.delete')
  async deleteRule(
    @Payload() data: DeleteHourlyPricingRuleRequest,
  ): Promise<DeleteHourlyPricingRuleNatsResponse> {
    try {
      await this.hourlyPricingService.delete(data.id, data.performedBy, data.performedByName);
      return NatsResponseHelper.success({ message: 'Rule deleted successfully' });
    } catch (error) {
      this.logger.error(`Error deleting hourly pricing rule: ${error.message}`);
      return NatsResponseHelper.fromError(error);
    }
  }

  /**
   * Add a peak/off-peak period to a rule
   */
  @MessagePattern('pricing.hourly-peak-periods.create')
  async createPeakPeriod(
    @Payload() data: CreatePeakPeriodRequest,
  ): Promise<CreatePeakPeriodNatsResponse> {
    try {
      const period = await this.hourlyPricingService.addPeakPeriod(
        data.ruleId,
        data.tenantId,
        data.hotelId,
        data.dto,
        data.performedBy,
        data.performedByName,
      );
      return NatsResponseHelper.success({ data: convertDatesToISO(period) });
    } catch (error) {
      this.logger.error(`Error creating peak period: ${error.message}`);
      return NatsResponseHelper.fromError(error);
    }
  }

  /**
   * Update a peak/off-peak period
   */
  @MessagePattern('pricing.hourly-peak-periods.update')
  async updatePeakPeriod(
    @Payload() data: UpdatePeakPeriodRequest,
  ): Promise<UpdatePeakPeriodNatsResponse> {
    try {
      const period = await this.hourlyPricingService.updatePeakPeriod(
        data.periodId,
        data.dto,
        data.performedBy,
        data.performedByName,
      );
      return NatsResponseHelper.success({ data: convertDatesToISO(period) });
    } catch (error) {
      this.logger.error(`Error updating peak period: ${error.message}`);
      return NatsResponseHelper.fromError(error);
    }
  }

  /**
   * Delete a peak/off-peak period
   */
  @MessagePattern('pricing.hourly-peak-periods.delete')
  async deletePeakPeriod(
    @Payload() data: DeletePeakPeriodRequest,
  ): Promise<DeletePeakPeriodNatsResponse> {
    try {
      await this.hourlyPricingService.deletePeakPeriod(data.periodId, data.performedBy, data.performedByName);
      return NatsResponseHelper.success({ message: 'Peak period deleted successfully' });
    } catch (error) {
      this.logger.error(`Error deleting peak period: ${error.message}`);
      return NatsResponseHelper.fromError(error);
    }
  }

  /**
   * Calculate hourly rate with tiered blocks and peak adjustments
   */
  @MessagePattern('pricing.hourly-rate.calculate')
  async calculateHourlyRate(
    @Payload() data: CalculateHourlyRateRequest,
  ): Promise<CalculateHourlyRateNatsResponse> {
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
      const startHour = parseInt(data.startTime?.split(':')[0] ?? '0', 10);
      const endHour = parseInt(data.endTime?.split(':')[0] ?? '0', 10);
      const totalHours = endHour > startHour ? endHour - startHour : 0;
      const hourlyCalc: HourlyRateCalculation = {
        roomTypeId: data.roomTypeId,
        checkIn: data.checkIn,
        startTime: data.startTime,
        endTime: data.endTime,
        totalHours,
        blocks: (calculation.breakdown?.blocks || []).map((b: any) => ({
          blockName: b.blockName,
          hours: b.hours,
          ratePerHour: b.ratePerHour,
          subtotal: b.charge ?? b.subtotal ?? 0,
          isFlat: false,
        })),
        baseTotal: calculation.baseAmount,
        peakAdjustments: [],
        occupancyAdjustment: calculation.dynamicAdjustments?.occupancy ?? 0,
        seasonalAdjustment: calculation.dynamicAdjustments?.seasonal ?? 0,
        promotionDiscount: data.promotionDiscount ?? 0,
        finalTotal: calculation.totalRate,
        currency: 'VND',
      };
      return NatsResponseHelper.success({ data: hourlyCalc });
    } catch (error) {
      this.logger.error(`Error calculating hourly rate: ${error.message}`);
      return NatsResponseHelper.fromError(error);
    }
  }
}
