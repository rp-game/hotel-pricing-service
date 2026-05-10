import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { RatesService } from './rates.service';
import { RatePlanPricingDetailService } from './rate-plan-pricing-detail.service';
import {
  ListRatePlanPricingRequest,
  ListRatePlanPricingResponse,
  BulkCreateWithSplitRequest,
  BulkCreateWithSplitResponse,
  UpdateRangeRequest,
  UpdateRangeResponse,
  SoftDeleteRangeRequest,
  SoftDeleteRangeResponse,
  BootstrapFromBaseRateRequest,
  BootstrapFromBaseRateResponse,
  DetectConflictsRequest,
  DetectConflictsResponse,
} from '@hotel/contracts/pricing';
import { NatsResponse, NatsResponseHelper } from '../common/nats-response.helper';
import { GetRatesDto } from './dto/get-rates.dto';
import { CalculateRateDto } from './dto/calculate-rate.dto';
import { UpdateRateDto } from './dto/update-rate.dto';
import { SyncRatesDto } from './dto/sync-rates.dto';
import { CreateRateDto, RateStatus } from './dto/create-rate.dto';
import { mapRatePlanPricingToRate, mapRatePlanPricingsToRates } from '../common/contract-type-converters';
import { calculateTax } from '@hotel/contracts/pricing';
import {
  Rate,
  DynamicRateCalculation,
  GetRatesRequest,
  GetRatesNatsResponse,
  CalculateRateRequest,
  CalculateRateNatsResponse,
  UpdateRateRequest,
  UpdateRateNatsResponse,
  SyncRatesRequest,
  SyncRatesNatsResponse,
  GetRateByIdRequest,
  GetRateByIdNatsResponse,
  CreateRateRequest,
  CreateRateNatsResponse,
  UpdateRateByIdRequest,
  UpdateRateByIdNatsResponse,
  DeleteRateRequest,
  DeleteRateNatsResponse,
  GetRatesByRoomTypeRequest,
  GetRatesByRoomTypeNatsResponse,
  BulkCreateRatesRequest,
  BulkCreateRatesNatsResponse,
  BulkCreateRatesResult,
  BulkUpdateRatesRequest,
  BulkUpdateRatesNatsResponse,
  BulkUpdateRatesResult,
  CalculateDynamicRateRequest,
  CalculateDynamicRateNatsResponse,
  RateUpdateRequest,
  RateUpdateNatsResponse,
  RestrictionsUpdateRequest,
  RestrictionsUpdateNatsResponse
} from '@hotel/contracts/pricing';

@Controller()
export class RatesNatsController {
  private readonly logger = new Logger(RatesNatsController.name);

  constructor(
    private readonly ratesService: RatesService,
    private readonly detailService: RatePlanPricingDetailService,
  ) {}

  @MessagePattern('pricing.rates.listByRatePlan')
  async listByRatePlan(@Payload() payload: ListRatePlanPricingRequest) {
    try {
      return { success: true, data: await this.detailService.list(payload) };
    } catch (err: any) {
      return { success: false, error: err?.message ?? 'Unknown error' };
    }
  }

  @MessagePattern('pricing.rates.bulkCreateWithSplit')
  async bulkCreateWithSplit(@Payload() payload: BulkCreateWithSplitRequest) {
    try {
      return { success: true, data: await this.detailService.bulkCreateWithSplit(payload) };
    } catch (err: any) {
      return { success: false, error: err?.message ?? 'Unknown error' };
    }
  }

  @MessagePattern('pricing.rates.updateRange')
  async updateRange(@Payload() payload: UpdateRangeRequest) {
    try {
      return { success: true, data: await this.detailService.updateRange(payload) };
    } catch (err: any) {
      return { success: false, error: err?.message ?? 'Unknown error' };
    }
  }

  @MessagePattern('pricing.rates.softDelete')
  async softDelete(@Payload() payload: SoftDeleteRangeRequest) {
    try {
      return { success: true, data: await this.detailService.softDelete(payload) };
    } catch (err: any) {
      return { success: false, error: err?.message ?? 'Unknown error' };
    }
  }

  @MessagePattern('pricing.rates.bootstrapFromBaseRate')
  async bootstrapFromBaseRate(@Payload() payload: BootstrapFromBaseRateRequest) {
    try {
      return { success: true, data: await this.detailService.bootstrapFromBaseRate(payload) };
    } catch (err: any) {
      return { success: false, error: err?.message ?? 'Unknown error' };
    }
  }

  @MessagePattern('pricing.rates.detectConflicts')
  async detectConflicts(@Payload() payload: DetectConflictsRequest) {
    try {
      return { success: true, data: await this.detailService.detectConflicts(payload) };
    } catch (err: any) {
      return { success: false, error: err?.message ?? 'Unknown error' };
    }
  }

  @MessagePattern('pricing.rates.get')
  async getRates(@Payload() payload: GetRatesRequest): Promise<GetRatesNatsResponse> {
    this.logger.log(`NATS getRates: Tenant ${payload.tenantId}, Hotel ${payload.hotelId}`);
    try {
      if (!payload.tenantId || !payload.hotelId) {
        return NatsResponseHelper.error(
          'ID tenant và ID khách sạn là bắt buộc',
          'Tenant ID and hotel ID are required'
        );
      }
      
      const serviceDto: GetRatesDto = {
        tenantId: payload.tenantId,
        hotelId: payload.hotelId,
        roomTypeId: payload.roomTypeId,
        checkIn: payload.checkIn || payload.startDate,
        checkOut: payload.checkOut || payload.endDate,
        guests: payload.guests,
        channel: payload.channel,
        page: payload.page,
        limit: payload.limit
      };
      
      const result = await this.ratesService.getRates(serviceDto);
      return NatsResponseHelper.success(result);
    } catch (error) {
      this.logger.error(`NATS Failed to get rates: ${error.message}`, error.stack);
      return NatsResponseHelper.error(
        `Không thể lấy danh sách giá: ${error.message}`,
        `Failed to get rates: ${error.message}`
      );
    }
  }

  @MessagePattern('pricing.rates.calculate')
  async calculateRate(@Payload() payload: CalculateRateRequest): Promise<CalculateRateNatsResponse> {
    this.logger.log(`NATS calculateRate: Room ${payload.roomTypeId}, CheckIn ${payload.checkIn}`);
    try {
      if (!payload.tenantId || !payload.hotelId || !payload.roomTypeId || !payload.checkIn || !payload.checkOut) {
        return NatsResponseHelper.error(
          'ID tenant, ID khách sạn, ID loại phòng, ngày nhận và trả phòng là bắt buộc',
          'Tenant ID, hotel ID, room type ID, check-in and check-out dates are required'
        );
      }
      
      const serviceDto: CalculateRateDto = {
        tenantId: payload.tenantId,
        hotelId: payload.hotelId,
        roomTypeId: payload.roomTypeId,
        checkIn: payload.checkIn,
        checkOut: payload.checkOut,
        guests: payload.guests,
        channel: payload.channel,
        promoCode: payload.promoCode || (payload.promotionCodes?.length ? payload.promotionCodes[0] : undefined),
        corporateId: payload.corporateId,
        loyaltyId: payload.loyaltyId,
        bookingType: payload.bookingType,
        startTime: payload.startTime,
        endTime: payload.endTime,
        ratePlanId: payload.ratePlanId,
        source: payload.source,
        taxConfiguration: payload.taxConfiguration,
      };

      const result = await this.ratesService.calculateRate(serviceDto);
      return NatsResponseHelper.success({ data: result });
    } catch (error) {
      this.logger.error(`NATS Failed to calculate rate: ${error.message}`, error.stack);
      return NatsResponseHelper.error(
        `Không thể tính giá phòng: ${error.message}`,
        `Failed to calculate rate: ${error.message}`
      );
    }
  }

  @MessagePattern('pricing.rates.calculateForPlans')
  async calculateRateForPlans(@Payload() payload: any) {
    this.logger.log(`NATS calculateRateForPlans: Room ${payload.roomTypeId}, ${payload.ratePlanIds?.length || 0} plans`);
    try {
      const result = await this.ratesService.calculateRateForPlans(payload);
      return NatsResponseHelper.success({ data: result });
    } catch (error) {
      this.logger.error(`NATS Failed to calculate rates for plans: ${error.message}`, error.stack);
      return NatsResponseHelper.error(
        `Không thể tính giá cho các gói giá: ${error.message}`,
        `Failed to calculate rates for plans: ${error.message}`
      );
    }
  }

  @MessagePattern('pricing.rates.update')
  async updateRate(@Payload() data: UpdateRateRequest): Promise<UpdateRateNatsResponse> {
    try {
      this.logger.log(`Received NATS message: pricing.rates.update`);
      
      const serviceDto: UpdateRateDto = {
        tenantId: data.tenantId,
        hotelId: data.hotelId,
        roomTypeId: data.roomTypeId,
        ratePlanId: data.ratePlanId || '', // TODO: Get default rate plan if not provided
        baseRate: data.baseRate,
        currency: 'VND',
        effectiveFrom: data.startDate,
        effectiveTo: data.endDate,
        channel: 'direct'
      };
      
      const result = await this.ratesService.updateRate(serviceDto);
      const updated = result.updatedRates?.[0] as { id?: string; updatedAt?: string } | undefined;
      const rate: Rate = {
        id: updated?.id ?? '',
        tenantId: data.tenantId,
        hotelId: data.hotelId,
        roomTypeId: data.roomTypeId,
        basePrice: data.baseRate,
        startDate: data.startDate,
        endDate: data.endDate,
        currency: 'VND',
        status: 'ACTIVE',
        isActive: true,
        createdAt: new Date().toISOString(),
        updatedAt: updated?.updatedAt ?? new Date().toISOString(),
      };
      return NatsResponseHelper.success({ data: rate });
    } catch (error) {
      this.logger.error(`Failed to update rate: ${error.message}`, error.stack);
      return NatsResponseHelper.error(
        `Không thể cập nhật giá: ${error.message}`,
        `Failed to update rate: ${error.message}`
      );
    }
  }

  @MessagePattern('pricing.rates.sync')
  async syncRates(@Payload() data: SyncRatesRequest): Promise<SyncRatesNatsResponse> {
    try {
      this.logger.log(`Received NATS message: pricing.rates.sync`);
      
      const serviceDto: SyncRatesDto = {
        tenantId: data.tenantId,
        hotelId: data.hotelId,
        roomTypeId: data.roomTypeIds?.[0],
        channels: data.source ? [data.source] : undefined,
        forceFull: data.forceSync
      };
      
      const result = await this.ratesService.syncRates(serviceDto);
      // Transform to match SyncRatesResponse contract
      const transformed = {
        data: {
          synced: result.details?.successCount || 0,
          skipped: 0,
          errors: result.details?.failureCount || 0,
        }
      };
      return NatsResponseHelper.success(transformed);
    } catch (error) {
      this.logger.error(`Failed to sync rates: ${error.message}`, error.stack);
      return NatsResponseHelper.error(
        `Không thể đồng bộ giá: ${error.message}`,
        `Failed to sync rates: ${error.message}`
      );
    }
  }

  @MessagePattern('pricing.rates.getById')
  async getRateById(@Payload() payload: GetRateByIdRequest): Promise<GetRateByIdNatsResponse> {
    this.logger.log(`NATS getRateById: ID ${payload.id}, Tenant ${payload.tenantId}`);
    try {
      if (!payload.id || !payload.tenantId) {
        return NatsResponseHelper.error(
          'ID giá và ID tenant là bắt buộc',
          'Rate ID and tenant ID are required'
        );
      }

      const result = await this.ratesService.getRateById(payload.id, payload.tenantId);
      
      if (!result) {
        return NatsResponseHelper.error(
          `Không tìm thấy giá với ID ${payload.id}`,
          `Rate with ID ${payload.id} not found`
        );
      }
      
      return NatsResponseHelper.success({ data: mapRatePlanPricingToRate(result) });
    } catch (error) {
      this.logger.error(`NATS Failed to get rate by ID: ${error.message}`, error.stack);
      return NatsResponseHelper.error(
        `Không thể lấy thông tin giá: ${error.message}`,
        `Failed to get rate by ID: ${error.message}`
      );
    }
  }

  @MessagePattern('pricing.rates.create')
  async createRate(@Payload() payload: CreateRateRequest): Promise<CreateRateNatsResponse> {
    this.logger.log(`NATS createRate: Room ${payload.roomTypeId}, Rate ${payload.baseRate}`);
    try {
      if (!payload.tenantId || !payload.hotelId || !payload.roomTypeId || !payload.baseRate) {
        return NatsResponseHelper.error(
          'ID tenant, ID khách sạn, ID loại phòng và giá cơ bản là bắt buộc',
          'Tenant ID, hotel ID, room type ID and base rate are required'
        );
      }
      
      const serviceDto: CreateRateDto = {
        tenantId: payload.tenantId,
        hotelId: payload.hotelId,
        roomTypeId: payload.roomTypeId,
        ratePlanId: payload.ratePlanId || '', // TODO: Get default rate plan if not provided
        baseRate: payload.baseRate,
        dateFrom: payload.startDate,
        dateTo: payload.endDate,
        status: payload.isActive !== false ? RateStatus.ACTIVE : RateStatus.INACTIVE
      };
      
      const result = await this.ratesService.createRate(serviceDto);
      return NatsResponseHelper.success({ data: mapRatePlanPricingToRate(result.rate) });
    } catch (error) {
      this.logger.error(`NATS Failed to create rate: ${error.message}`, error.stack);
      return NatsResponseHelper.error(
        `Không thể tạo giá mới: ${error.message}`,
        `Failed to create rate: ${error.message}`
      );
    }
  }

  @MessagePattern('pricing.rates.updateById')
  async updateRateById(@Payload() data: UpdateRateByIdRequest): Promise<UpdateRateByIdNatsResponse> {
    try {
      this.logger.log(`Received NATS message: pricing.rates.updateById`);
      
      const { id, ...updateFields } = data;
      const serviceDto: UpdateRateDto = {
        tenantId: data.tenantId,
        hotelId: data.hotelId,
        roomTypeId: id,
        ratePlanId: data.ratePlanId || '', // TODO: Get default rate plan if not provided
        baseRate: updateFields.baseRate,
        currency: 'VND',
        effectiveFrom: updateFields.startDate,
        effectiveTo: updateFields.endDate
      };
      
      const result = await this.ratesService.updateRateById(id, serviceDto);
      return NatsResponseHelper.success({ data: mapRatePlanPricingToRate(result.rate) });
    } catch (error) {
      this.logger.error(`Failed to update rate by ID: ${error.message}`, error.stack);
      return NatsResponseHelper.error(
        `Không thể cập nhật giá: ${error.message}`,
        `Failed to update rate by ID: ${error.message}`
      );
    }
  }

  @MessagePattern('pricing.rates.delete')
  async deleteRate(@Payload() payload: DeleteRateRequest): Promise<DeleteRateNatsResponse> {
    this.logger.log(`NATS deleteRate: ID ${payload.id}, Tenant ${payload.tenantId}`);
    try {
      if (!payload.id || !payload.tenantId) {
        return NatsResponseHelper.error(
          'ID giá và ID tenant là bắt buộc',
          'Rate ID and tenant ID are required'
        );
      }

      const result = await this.ratesService.deleteRate(payload.id, payload.tenantId);
      
      const responseData = {
        success: true,
        message: `Rate ${payload.id} deleted successfully`
      };
      
      return NatsResponseHelper.success(responseData);
    } catch (error) {
      this.logger.error(`NATS Failed to delete rate: ${error.message}`, error.stack);
      return NatsResponseHelper.error(
        `Không thể xóa giá: ${error.message}`,
        `Failed to delete rate: ${error.message}`
      );
    }
  }

  @MessagePattern('pricing.rates.getByRoomType')
  async getRatesByRoomType(@Payload() payload: GetRatesByRoomTypeRequest): Promise<GetRatesByRoomTypeNatsResponse> {
    this.logger.log(`NATS getRatesByRoomType: RoomType ${payload.roomTypeId}`);
    try {
      if (!payload.roomTypeId) {
        return NatsResponseHelper.error(
          'ID loại phòng là bắt buộc',
          'Room type ID is required'
        );
      }

      const result = await this.ratesService.getRatesByRoomType(payload.roomTypeId, payload.query);
      return NatsResponseHelper.success({ data: mapRatePlanPricingsToRates(result.rates) });
    } catch (error) {
      this.logger.error(`NATS Failed to get rates by room type: ${error.message}`, error.stack);
      return NatsResponseHelper.error(
        `Không thể lấy giá theo loại phòng: ${error.message}`,
        `Failed to get rates by room type: ${error.message}`
      );
    }
  }

  @MessagePattern('pricing.rates.bulk.create')
  async createBulkRates(@Payload() payload: BulkCreateRatesRequest): Promise<BulkCreateRatesNatsResponse> {
    this.logger.log(`NATS createBulkRates: Tenant ${payload.tenantId}, Count ${payload.rates?.length}`);
    try {
      if (!payload.tenantId || !payload.hotelId || !payload.rates?.length) {
        return NatsResponseHelper.error(
          'ID tenant, ID khách sạn và danh sách giá là bắt buộc',
          'Tenant ID, hotel ID and rates list are required'
        );
      }

      const result = await this.ratesService.createBulkRates(payload);
      // Transform to match BulkCreateRatesResult contract
      const bulkResult: BulkCreateRatesResult = {
        created: result.rates?.length || 0,
        updated: 0,
        failed: 0,
        errors: []
      };
      return NatsResponseHelper.success({ data: bulkResult });
    } catch (error) {
      this.logger.error(`NATS Failed to create bulk rates: ${error.message}`, error.stack);
      return NatsResponseHelper.error(
        `Không thể tạo nhiều giá cùng lúc: ${error.message}`,
        `Failed to create bulk rates: ${error.message}`
      );
    }
  }

  @MessagePattern('pricing.rates.bulk.update')
  async updateBulkRates(@Payload() payload: BulkUpdateRatesRequest): Promise<BulkUpdateRatesNatsResponse> {
    this.logger.log(`NATS updateBulkRates: Tenant ${payload.tenantId}, Count ${payload.updates?.length}`);
    try {
      if (!payload.tenantId || !payload.hotelId || !payload.updates?.length) {
        return NatsResponseHelper.error(
          'ID tenant, ID khách sạn và danh sách cập nhật là bắt buộc',
          'Tenant ID, hotel ID and updates list are required'
        );
      }

      const result = await this.ratesService.updateBulkRates(payload);
      // Transform to match BulkUpdateRatesResult contract
      const bulkResult: BulkUpdateRatesResult = {
        updated: result.rates?.length || 0,
        failed: 0,
        errors: []
      };
      return NatsResponseHelper.success({ data: bulkResult });
    } catch (error) {
      this.logger.error(`NATS Failed to update bulk rates: ${error.message}`, error.stack);
      return NatsResponseHelper.error(
        `Không thể cập nhật nhiều giá cùng lúc: ${error.message}`,
        `Failed to update bulk rates: ${error.message}`
      );
    }
  }

  @MessagePattern('pricing.rates.dynamic.calculate')
  async calculateDynamicRate(@Payload() payload: CalculateDynamicRateRequest): Promise<CalculateDynamicRateNatsResponse> {
    this.logger.log(`NATS calculateDynamicRate: Room ${payload.roomTypeId}, CheckIn ${payload.checkIn}`);
    try {
      if (!payload.tenantId || !payload.hotelId || !payload.roomTypeId || !payload.checkIn || !payload.checkOut) {
        return NatsResponseHelper.error(
          'ID tenant, ID khách sạn, ID loại phòng, ngày nhận và trả phòng là bắt buộc',
          'Tenant ID, hotel ID, room type ID, check-in and check-out dates are required'
        );
      }

      const result = await this.ratesService.calculateDynamicRate(
        payload.tenantId,
        payload.hotelId,
        payload.roomTypeId,
        payload.checkIn,
        payload.checkOut,
        payload.guests || 1
      );
      const nights = Math.ceil(
        (new Date(payload.checkOut).getTime() - new Date(payload.checkIn).getTime()) / (1000 * 60 * 60 * 24)
      );
      const calculation: DynamicRateCalculation = {
        tenantId: payload.tenantId,
        hotelId: payload.hotelId,
        roomTypeId: payload.roomTypeId,
        checkIn: payload.checkIn,
        checkOut: payload.checkOut,
        guests: payload.guests || 1,
        nights,
        units: nights,
        baseRate: result.baseRate,
        calculatedRate: result.dynamicRate,
        currency: 'VND',
        breakdown: (() => {
          const taxResult = calculateTax(result.dynamicRate, (payload as any).taxConfiguration);
          return {
            baseAmount: result.baseRate,
            seasonalAdjustment: result.adjustments?.seasonal ?? 0,
            occupancyAdjustment: result.adjustments?.occupancy ?? 0,
            lengthOfStayDiscount: result.adjustments?.lengthOfStay ?? 0,
            promotionDiscount: result.adjustments?.promotion ?? 0,
            yieldAdjustment: result.adjustments?.demand ?? 0,
            advanceBookingDiscount: 0,
            lastMinuteDiscount: 0,
            taxes: taxResult.totalTax,
            taxBreakdown: { serviceCharge: taxResult.serviceCharge, vat: taxResult.vat },
            grossAmount: taxResult.grossAmount,
          };
        })(),
        adjustmentDetails: result.confidence ? [`Confidence: ${result.confidence}`] : [],
      };
      return NatsResponseHelper.success({ data: calculation });
    } catch (error) {
      this.logger.error(`NATS Failed to calculate dynamic rate: ${error.message}`, error.stack);
      return NatsResponseHelper.error(
        `Không thể tính giá động: ${error.message}`,
        `Failed to calculate dynamic rate: ${error.message}`
      );
    }
  }

  @MessagePattern('pricing.rate.update')
  async handleRateUpdate(@Payload() payload: RateUpdateRequest): Promise<RateUpdateNatsResponse> {
    this.logger.log(`[NATS] Received rate update from ${payload.source} for room ${payload.roomTypeId}, date ${payload.date}, trackingId: ${payload.trackingId}`);

    try {
      // Find or create rate for this date
      const dateObj = new Date(payload.date);

      const rate = await this.ratesService.findRateByRoomAndDate(
        payload.tenantId,
        payload.hotelId,
        payload.roomTypeId,
        dateObj
      );

      if (rate) {
        // Update existing rate directly
        this.logger.log(`[NATS] Updating existing rate ${rate.id} with new price ${payload.basePrice}`);
        rate.basePrice = payload.basePrice;
        await this.ratesService.baseRateRepository.save(rate);
      } else {
        // Create new rate using repository directly
        this.logger.log(`[NATS] Creating new rate for ${payload.date} with price ${payload.basePrice}`);
        const newRate = this.ratesService.baseRateRepository.create({
          tenantId: payload.tenantId,
          hotelId: payload.hotelId,
          roomTypeId: payload.roomTypeId,
          startDate: dateObj,
          endDate: dateObj,
          basePrice: payload.basePrice,
          isActive: true
        });
        await this.ratesService.baseRateRepository.save(newRate);
      }

      return {
        success: true,
        message: {
          en: 'Rate updated successfully',
          vi: 'Cập nhật giá thành công'
        },
        data: {
          success: true,
          message: 'Rate updated successfully',
          source: payload.source
        }
      };
    } catch (error) {
      this.logger.error(`[NATS] Failed to update rate: ${error.message}`, error.stack);
      return { success: false, message: error.message };
    }
  }

  @MessagePattern('pricing.restrictions.update')
  async handleRestrictionsUpdate(@Payload() payload: RestrictionsUpdateRequest): Promise<RestrictionsUpdateNatsResponse> {
    this.logger.log(`[NATS] Received restrictions update from ${payload.source} for room ${payload.roomTypeId}, date ${payload.date}, trackingId: ${payload.trackingId}`);

    try {
      const dateObj = new Date(payload.date);

      const rate = await this.ratesService.findRateByRoomAndDate(
        payload.tenantId,
        payload.hotelId,
        payload.roomTypeId,
        dateObj
      );

      if (rate) {
        // Update lengthOfStayRules directly
        this.logger.log(`[NATS] Updating restrictions for rate ${rate.id}`);
        rate.lengthOfStayRules = {
          ...rate.lengthOfStayRules,
          minStay: payload.restrictions.minStay,
          maxStay: payload.restrictions.maxStay,
          closedToArrival: payload.restrictions.closedToArrival,
          closedToDeparture: payload.restrictions.closedToDeparture,
          stopSell: payload.restrictions.stopSell
        };
        await this.ratesService.baseRateRepository.save(rate);
      } else {
        // Skip creating rate with restrictions if no existing rate found
        // Rate should be created by rate.update event first with proper basePrice
        this.logger.warn(`[NATS] No existing rate for ${payload.date} - skipping restrictions update. Rate must be created first via rate.update event`);
        return {
          success: false,
          message: {
            en: 'No existing rate found - restrictions update skipped',
            vi: 'Không tìm thấy giá hiện tại - bỏ qua cập nhật hạn chế'
          },
          data: {
            success: false,
            message: 'No existing rate found - restrictions update skipped',
            source: payload.source,
            reason: 'Rate must exist before updating restrictions'
          }
        };
      }

      return {
        success: true,
        message: {
          en: 'Restrictions updated successfully',
          vi: 'Cập nhật hạn chế thành công'
        },
        data: {
          success: true,
          message: 'Restrictions updated successfully',
          source: payload.source
        }
      };
    } catch (error) {
      this.logger.error(`[NATS] Failed to update restrictions: ${error.message}`, error.stack);
      return { success: false, message: error.message };
    }
  }
}