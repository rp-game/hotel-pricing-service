import { Injectable, Logger, Inject } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ClientProxy } from '@nestjs/microservices';
import { Repository, Between, LessThanOrEqual, MoreThanOrEqual, In } from 'typeorm';
import { firstValueFrom } from 'rxjs';
import { GetRatesDto } from './dto/get-rates.dto';
import { CalculateRateDto } from './dto/calculate-rate.dto';
import { UpdateRateDto } from './dto/update-rate.dto';
import { SyncRatesDto } from './dto/sync-rates.dto';
import { CreateRateDto } from './dto/create-rate.dto';
import { GetRatesResponse, BulkCreateRatesRequest } from '@hotel/contracts/pricing/nats';
import { DynamicRateCalculation, calculateTax } from '@hotel/contracts/pricing';
import { BulkRateDto } from './dto/bulk-rate.dto';
import { RatePlanPricing } from '../database/entities/rate-plan-pricing.entity';
import { SeasonalRate } from '../database/entities/seasonal-rate.entity';
import { DynamicPricingRule } from '../database/entities/dynamic-pricing-rule.entity';
import { OccupancyData } from '../database/entities/occupancy-data.entity';
import { Promotion } from '../database/entities/promotion.entity';
import { ChannelRateOverride } from '../database/entities/channel-rate-override.entity';
import { RatePlan } from '../database/entities/rate-plan.entity';
import { CalculateRateForPlansRequest, CalculateRateForPlansResponse } from '@hotel/contracts/pricing/nats';
import { YieldManagementService } from '../yield-management/yield-management.service';
import { RateAdjustmentType } from '../common/enums/rate-adjustment-type.enum';
import { RoomTypeBaseRatesService } from '../room-type-base-rates/room-type-base-rates.service';
import { HourlyPricingService } from '../hourly-pricing/hourly-pricing.service';

@Injectable()
export class RatesService {
  private readonly logger = new Logger(RatesService.name);

  constructor(
    @InjectRepository(RatePlanPricing)
    public baseRateRepository: Repository<RatePlanPricing>, // Public to allow NATS controller access
    @InjectRepository(SeasonalRate)
    private seasonalRateRepository: Repository<SeasonalRate>,
    @InjectRepository(DynamicPricingRule)
    private dynamicPricingRuleRepository: Repository<DynamicPricingRule>,
    @InjectRepository(OccupancyData)
    private occupancyDataRepository: Repository<OccupancyData>,
    @InjectRepository(Promotion)
    private promotionRepository: Repository<Promotion>,
    @InjectRepository(ChannelRateOverride)
    public channelRateOverrideRepository: Repository<ChannelRateOverride>, // Public for NATS controller access
    @InjectRepository(RatePlan)
    private ratePlanRepository: Repository<RatePlan>,
    private yieldManagementService: YieldManagementService,
    private roomTypeBaseRatesService: RoomTypeBaseRatesService,
    private hourlyPricingService: HourlyPricingService,
    @Inject('CHANNEL_SERVICE')
    private channelServiceClient: ClientProxy,
    @Inject('INVENTORY_SERVICE')
    private inventoryServiceClient: ClientProxy,
  ) {}

  /**
   * Fetch room type names from inventory service
   */
  private async getRoomTypeNames(tenantId: string, hotelId: string, roomTypeIds: string[]): Promise<Map<string, string>> {
    this.logger.log(`Fetching room type names for ${roomTypeIds.length} room types from inventory service`);
    try {
      const response = await firstValueFrom(
        this.inventoryServiceClient.send('inventory.room-types.get-by-ids', {
          tenantId,
          hotelId,
          roomTypeIds,
        })
      );

      this.logger.log(`Inventory service response: ${JSON.stringify(response)}`);

      const roomTypeMap = new Map<string, string>();
      if (response.success && response.data) {
        for (const roomType of response.data) {
          roomTypeMap.set(roomType.id, roomType.name);
        }
        this.logger.log(`Successfully mapped ${roomTypeMap.size} room type names`);
      } else {
        this.logger.warn(`Inventory service returned unsuccessful response: ${JSON.stringify(response)}`);
      }
      return roomTypeMap;
    } catch (error) {
      this.logger.error(`Failed to fetch room type names from inventory service: ${error.message}`, error.stack);
      return new Map<string, string>();
    }
  }

  /**
   * Get room rates based on criteria
   */
  async getRates(getRatesDto: GetRatesDto): Promise<GetRatesResponse> {
    this.logger.log(`Getting rates with criteria: ${JSON.stringify(getRatesDto)}`);
    
    try {
      const { tenantId, hotelId, checkIn, checkOut, roomTypeId } = getRatesDto;
      
      // Fetch room types from inventory service
      this.logger.log(`Fetching room types from inventory service for hotel ${hotelId}`);
      const roomTypesResponse = await firstValueFrom(
        this.inventoryServiceClient.send('inventory.roomTypes.findAll', {
          tenantId,
          hotelId,
        })
      );
      
      if (!roomTypesResponse.success) {
        this.logger.error('Failed to fetch room types from inventory service');
        return {
          tenantId,
          hotelId,
          roomTypes: [],
        };
      }

      let roomTypesData = roomTypesResponse.data?.data || [];

      // Filter by specific room type if requested
      if (roomTypeId) {
        roomTypesData = roomTypesData.filter((rt: any) => rt.id === roomTypeId);
      }

      this.logger.log(`Found ${roomTypesData.length} room types from inventory`);
      
      // For each room type, find its base rates from room_type_base_rates (Layer 1)
      const roomTypes = await Promise.all(
        roomTypesData.map(async (roomType: any) => {
          try {
            // Find the base rate from room_type_base_rates (Layer 1 - Foundation)
            let baseRate;
            try {
              baseRate = await this.roomTypeBaseRatesService.findOne(tenantId, hotelId, roomType.id);
            } catch (error) {
              this.logger.log(`No base rate found for room type ${roomType.id}`);
              baseRate = null;
            }

            // If no base rate exists, return room type with default values
            if (!baseRate) {
              return {
                id: null, // No rate ID
                roomTypeId: roomType.id,
                roomTypeName: roomType.name,
                baseRate: 0,
                currentRate: 0,
                currency: 'VND',
                availableRooms: 0,
                rateDetails: {
                  weekdayRate: 0,
                  weekendRate: 0,
                  extraPersonCharge: 0,
                },
              };
            }
            
            // Calculate dynamic rate if check-in/check-out dates are provided
            let currentRate = Number(baseRate.baseRate);
            let rateDetails = {
              weekdayRate: Number(baseRate.baseRate),
              weekendRate: Number(baseRate.baseRate),
              extraPersonCharge: 0,
            };
            
            if (checkIn && checkOut) {
              // Calculate rate for the specific date range
              const calculatedRate = await this.calculateRate({
                tenantId,
                hotelId,
                roomTypeId: roomType.id,
                checkIn,
                checkOut,
                guests: 1, // Default to 1 guest
              });
              
              currentRate = calculatedRate.calculatedRate;
              
              // Calculate weekend vs weekday rates
              const checkInDate = new Date(checkIn);
              const checkOutDate = new Date(checkOut);
              
              let weekdayTotal = 0;
              let weekendTotal = 0;
              let weekdayCount = 0;
              let weekendCount = 0;
              
              const currentDate = new Date(checkInDate);
              while (currentDate < checkOutDate) {
                const dayOfWeek = currentDate.getDay();
                const { averageRate: dayRate } = await this.getBaseRateForDateRange(
                  tenantId, hotelId, roomType.id,
                  currentDate.toISOString().split('T')[0],
                  new Date(currentDate.getTime() + 24 * 60 * 60 * 1000).toISOString().split('T')[0]
                );
                
                if (dayOfWeek === 0 || dayOfWeek === 6) { // Sunday or Saturday
                  weekendTotal += dayRate;
                  weekendCount++;
                } else {
                  weekdayTotal += dayRate;
                  weekdayCount++;
                }
                
                currentDate.setDate(currentDate.getDate() + 1);
              }
              
              rateDetails = {
                weekdayRate: weekdayCount > 0 ? Math.round(weekdayTotal / weekdayCount) : currentRate,
                weekendRate: weekendCount > 0 ? Math.round(weekendTotal / weekendCount) : currentRate,
                extraPersonCharge: 0,
              };
            }
            
            return {
              id: baseRate.id, // Rate ID (primary key of base_rates)
              roomTypeId: roomType.id,
              roomTypeName: roomType.name,
              baseRate: Number(baseRate.baseRate),
              currentRate: Math.round(currentRate * 100) / 100,
              currency: 'VND',
              availableRooms: 0,
              rateDetails,
            };
          } catch (error) {
            this.logger.error(`Error calculating rate for room type ${roomType.id}:`, error);
            
            // Return basic info if calculation fails
            return {
              id: null,
              roomTypeId: roomType.id,
              roomTypeName: roomType.name,
              baseRate: 0,
              currentRate: 0,
              currency: 'VND',
              availableRooms: 0,
              rateDetails: {
                weekdayRate: 0,
                weekendRate: 0,
                extraPersonCharge: 0,
              },
            };
          }
        })
      );
      
      return {
        tenantId,
        hotelId,
        roomTypes,
      };
    } catch (error) {
      this.logger.error('Error in getRates:', error);
      // Return empty result if query fails
      return {
        tenantId: getRatesDto.tenantId,
        hotelId: getRatesDto.hotelId,
        roomTypes: [],
      };
    }
  }

  /**
   * Calculate real-time rates based on input parameters
   */
  async calculateRate(calculateRateDto: CalculateRateDto): Promise<DynamicRateCalculation> {
    this.logger.log(`Calculating rates with params: ${JSON.stringify(calculateRateDto)}`);

    const { tenantId, hotelId, roomTypeId, checkIn, checkOut, guests, bookingType, startTime, endTime, promotionId, ratePlanId } = calculateRateDto;

    // Determine if this is an hourly booking (default to OVERNIGHT for backward compatibility)
    const isHourlyBooking = bookingType === 'HOURLY';

    // 1. Get base rate entity for hourly rate support
    let baseRateEntityObj: any = null;
    try {
      baseRateEntityObj = await this.roomTypeBaseRatesService.findOne(tenantId, hotelId, roomTypeId);
    } catch (error) {
      this.logger.warn(`No base rate entity found for room type ${roomTypeId}`);
    }

    // 2. Get the calculated rate for the date range
    const { averageRate: calculatedRate, perNightRates } = await this.getBaseRateForDateRange(
      tenantId, hotelId, roomTypeId, checkIn, checkOut
    );

    if (!calculatedRate) {
      throw new Error(`No base rate found for room type ${roomTypeId}`);
    }

    // 3. Determine effective rate based on booking type
    let effectiveRate: number;
    let units: number;
    let nights: number; // For backward compatibility
    let breakdown = {
      baseAmount: 0,
      seasonalAdjustment: 0,
      occupancyAdjustment: 0,
      lengthOfStayDiscount: 0,
      promotionDiscount: 0,
      yieldAdjustment: 0,
      advanceBookingDiscount: 0,
      lastMinuteDiscount: 0,
      taxes: 0,
      taxBreakdown: undefined as { serviceCharge: { rate: number; amount: number }; vat: { rate: number; amount: number } } | undefined,
      grossAmount: 0,
      ratePlanAdjustment: undefined as { ratePlanId: string; ratePlanName: string; type: string; value: number; originalAmount: number; adjustedAmount: number } | undefined,
      perNightRates: [] as number[],
    };
    let adjustmentDetails: string[] = [];

    if (isHourlyBooking) {
      // Check if advanced hourly pricing rule exists
      const hourlyRule = await this.hourlyPricingService.findOne(tenantId, hotelId, roomTypeId);

      if (hourlyRule && hourlyRule.isActive) {
        // Use new advanced calculation with tiered blocks and peak/off-peak adjustments
        this.logger.log(`HOURLY BOOKING: Using advanced HourlyPricingRule for room type ${roomTypeId}`);
        try {
          const calculation = await this.hourlyPricingService.calculateHourlyRate({
            tenantId,
            hotelId,
            roomTypeId,
            checkIn,
            startTime,
            endTime,
          });

          effectiveRate = calculation.totalRate;
          units = calculation.breakdown.hours;
          nights = 1; // Set to 1 for backward compatibility

          // Merge hourly breakdown details into main breakdown
          breakdown = {
            baseAmount: calculation.baseAmount,
            seasonalAdjustment: calculation.dynamicAdjustments?.seasonal || 0,
            occupancyAdjustment: calculation.dynamicAdjustments?.occupancy || 0,
            lengthOfStayDiscount: 0,
            promotionDiscount: calculation.dynamicAdjustments?.promotion || 0,
            yieldAdjustment: 0,
            advanceBookingDiscount: 0,
            lastMinuteDiscount: 0,
            taxes: 0,
            taxBreakdown: undefined,
            grossAmount: 0,
            ratePlanAdjustment: undefined,
            perNightRates: [],
          };
          adjustmentDetails = [
            `Tiered blocks: ${calculation.breakdown.blocks.map(b => `${b.blockName} = ${b.charge} VND`).join(', ')}`,
            `Peak adjustment: ${calculation.peakAdjustment} VND`,
            calculation.dynamicAdjustments?.occupancy ? `Occupancy adjustment: ${calculation.dynamicAdjustments.occupancy} VND` : null,
            calculation.dynamicAdjustments?.seasonal ? `Seasonal adjustment: ${calculation.dynamicAdjustments.seasonal} VND` : null,
            calculation.dynamicAdjustments?.promotion ? `Promotion adjustment: ${calculation.dynamicAdjustments.promotion} VND` : null,
          ].filter(Boolean);

          this.logger.log(`HOURLY BOOKING: Calculated total rate=${effectiveRate}, hours=${units}`);
        } catch (error) {
          this.logger.warn(`Error calculating advanced hourly pricing, falling back to simple rate: ${error.message}`);
          // Fallback to simple calculation on error
          const hourlyRate = baseRateEntityObj?.hourlyRate || (baseRateEntityObj?.baseRate / 24) || (calculatedRate / 24);
          effectiveRate = hourlyRate;
          units = this.calculateHours(startTime, endTime);
          nights = 1;
        }
      } else {
        // Fallback to simple hourlyRate calculation (backward compatibility)
        this.logger.log(`HOURLY BOOKING: No active HourlyPricingRule found, using simple hourly rate`);
        const hourlyRate = baseRateEntityObj?.hourlyRate || (baseRateEntityObj?.baseRate / 24) || (calculatedRate / 24);
        effectiveRate = hourlyRate;
        units = this.calculateHours(startTime, endTime);
        nights = 1; // Set to 1 for backward compatibility
      }
    } else {
      // For overnight bookings: use base rate
      effectiveRate = calculatedRate;
      const checkInDate = new Date(checkIn);
      const checkOutDate = new Date(checkOut);
      nights = Math.ceil((checkOutDate.getTime() - checkInDate.getTime()) / (1000 * 60 * 60 * 24));
      units = nights;
    }
    
    // For HOURLY bookings with advanced rules, breakdown is already set above
    // For OVERNIGHT bookings, apply all adjustments
    let finalRate = effectiveRate;

    // Only update baseAmount if not already set by advanced hourly pricing
    if (breakdown.baseAmount === 0) {
      breakdown.baseAmount = effectiveRate;
    }

    if (!isHourlyBooking) {
      // 3. Get dynamic pricing adjustments (OVERNIGHT only)
      const adjustments = await this.calculateDynamicAdjustments(
        tenantId, hotelId, roomTypeId, checkIn, checkOut, nights
      );

      this.logger.log(`📊 Dynamic adjustments: advance=${adjustments.advanceBookingDiscount}%, los=${adjustments.lengthOfStayDiscount}%, details=${JSON.stringify(adjustments.details)}`);

      // 4. Apply seasonal rate adjustments (OVERNIGHT only)
      const seasonalAdjustment = await this.calculateSeasonalAdjustments(
        tenantId, hotelId, roomTypeId, checkIn, checkOut, effectiveRate
      );

      // 5. Apply seasonal adjustment first
      breakdown.seasonalAdjustment = seasonalAdjustment;
      this.logger.log(`Before seasonal adjustment: finalRate=${finalRate}, seasonalAdjustment=${seasonalAdjustment}`);
      finalRate += seasonalAdjustment;
      this.logger.log(`After seasonal adjustment: finalRate=${finalRate}`);

      // 6. Rate Plan Derivation (D4: derivation BEFORE promotion)
      let ratePlanAdjustmentBreakdown = undefined;
      if (ratePlanId) {
        const ratePlan = await this.ratePlanRepository.findOne({ where: { id: ratePlanId } });
        if (ratePlan?.type === 'DERIVED' && ratePlan.derivationValue != null) {
          const originalAmount = finalRate;
          if (ratePlan.derivationType === 'PERCENTAGE') {
            finalRate = finalRate * (1 + Number(ratePlan.derivationValue) / 100);
          }
          if (ratePlan.derivationType === 'AMOUNT') {
            finalRate = finalRate + Number(ratePlan.derivationValue) * nights;
          }
          finalRate = Math.round(finalRate);
          ratePlanAdjustmentBreakdown = {
            ratePlanId: ratePlan.id,
            ratePlanName: ratePlan.name,
            type: ratePlan.derivationType,
            value: Number(ratePlan.derivationValue),
            // Per-night amounts
            originalAmount,
            adjustedAmount: finalRate,
            // Total amounts (per-night × nights) — backward compat with booking-service + e2e tests
            originalTotal: Math.round(originalAmount * nights),
            adjustedTotal: Math.round(finalRate * nights),
          };
          this.logger.log(`Rate plan derivation applied: ${ratePlan.name} (${ratePlan.derivationType} ${ratePlan.derivationValue}), ${originalAmount} → ${finalRate}`);
        }
      }

      // 7. Apply promotion discounts (D4: promotion AFTER derivation)
      const promotionDiscount = await this.calculatePromotionDiscounts(
        tenantId, hotelId, roomTypeId, checkIn, checkOut, guests, promotionId, perNightRates, finalRate
      );

      breakdown.promotionDiscount = promotionDiscount;
      finalRate += promotionDiscount; // Note: promotions are typically negative values

      // Apply occupancy-based adjustment
      if (adjustments.occupancyAdjustment !== 0) {
        const occupancyAmount = (finalRate * adjustments.occupancyAdjustment) / 100;
        finalRate += occupancyAmount;
        breakdown.occupancyAdjustment = occupancyAmount;
      }

      // Apply discounts sequentially (compounding): always combine BOTH when they both apply
      // 1. Apply advance booking discount first (if no seasonal adjustment)
      // 2. Then apply LOS discount to the remaining amount (if no seasonal adjustment)
      if (seasonalAdjustment === 0) {
        if (adjustments.advanceBookingDiscount !== 0) {
          const advanceAmount = (finalRate * adjustments.advanceBookingDiscount) / 100;
          this.logger.log(`Applying advance discount: currentRate=${finalRate}, advance%=${adjustments.advanceBookingDiscount}, advanceAmount=${advanceAmount}`);
          finalRate += advanceAmount;
          breakdown.advanceBookingDiscount = advanceAmount;
        }

        // Apply LOS discount to the rate after advance discount (sequential/compound)
        if (adjustments.lengthOfStayDiscount !== 0) {
          const losAmount = (finalRate * adjustments.lengthOfStayDiscount) / 100;
          this.logger.log(`Applying LOS discount: currentRate=${finalRate}, los%=${adjustments.lengthOfStayDiscount}, losAmount=${losAmount}`);
          finalRate += losAmount;
          breakdown.lengthOfStayDiscount = losAmount;
        }
      }

      // Apply last minute discount
      if (adjustments.lastMinuteDiscount !== 0) {
        const lastMinuteAmount = (finalRate * adjustments.lastMinuteDiscount) / 100;
        finalRate += lastMinuteAmount;
        breakdown.lastMinuteDiscount = lastMinuteAmount;
      }

      // Apply yield management adjustment
      if (adjustments.yieldAdjustment !== 0) {
        const yieldAmount = (finalRate * adjustments.yieldAdjustment) / 100;
        finalRate += yieldAmount;
        breakdown.yieldAdjustment = yieldAmount;
      }

      adjustmentDetails = adjustments.details;

      // Add rate plan adjustment to breakdown
      if (ratePlanAdjustmentBreakdown) {
        breakdown.ratePlanAdjustment = ratePlanAdjustmentBreakdown;
      }
    }

    // Round to 2 decimal places
    finalRate = Math.round(finalRate * 100) / 100;

    // Calculate tax using hotel's tax configuration
    const taxResult = calculateTax(finalRate, calculateRateDto.taxConfiguration);
    breakdown.taxes = taxResult.totalTax;
    breakdown.taxBreakdown = {
      serviceCharge: taxResult.serviceCharge,
      vat: taxResult.vat,
    };
    breakdown.grossAmount = taxResult.grossAmount;
    breakdown.perNightRates = perNightRates;

    return {
      tenantId,
      hotelId,
      roomTypeId,
      checkIn,
      checkOut,
      guests,
      nights,
      units, // New field: nights for OVERNIGHT, hours for HOURLY
      baseRate: effectiveRate,
      calculatedRate: finalRate,
      currency: 'VND',
      breakdown: breakdown as any,
      adjustmentDetails,
    };
  }

  /**
   * Batch calculate rates for multiple rate plans.
   * Used by frontend to display rate plan options with prices.
   * Does NOT apply promotions — only base + seasonal + dynamic + LOS + derivation.
   */
  async calculateRateForPlans(request: CalculateRateForPlansRequest): Promise<CalculateRateForPlansResponse> {
    // 1. Tính giá nền 1 lần KHÔNG có promotion/ratePlan (D9 — tối ưu)
    const baseResult = await this.calculateRate({
      tenantId: request.tenantId,
      hotelId: request.hotelId,
      roomTypeId: request.roomTypeId,
      checkIn: request.checkIn,
      checkOut: request.checkOut,
      guests: request.guests,
      taxConfiguration: request.taxConfiguration,
    } as CalculateRateDto);

    const nights = baseResult.nights || baseResult.units || 1;
    const taxConfig = request.taxConfiguration ?? {
      vatRate: (baseResult.breakdown?.taxBreakdown as any)?.vat?.rate ?? 8,
      serviceChargeRate: (baseResult.breakdown?.taxBreakdown as any)?.serviceCharge?.rate ?? 0,
    };

    this.logger.log(`[calculateRateForPlans] checkIn=${request.checkIn} checkOut=${request.checkOut} nights=${nights}`);
    this.logger.log(`[calculateRateForPlans] baseResult.calculatedRate=${baseResult.calculatedRate} (per-night avg net)`);
    this.logger.log(`[calculateRateForPlans] breakdown=${JSON.stringify(baseResult.breakdown)}`);

    // Build per-night details for breakdown
    const perNightRatesFromBase: number[] = baseResult.breakdown?.perNightRates || [];
    const checkInDate = new Date(request.checkIn);
    const checkOutDate = new Date(request.checkOut);
    const DAY_NAMES = ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
    const fmt = (n: number) => n.toLocaleString('vi-VN') + 'đ';

    const buildBreakdown = (perNightNetRates: number[], adjustments: { name: string; description: string; percentage: number; amount: number }[]): any => {
      const currentDate = new Date(checkInDate);
      const perNightDetails = [];
      let nightIndex = 0;
      while (currentDate < checkOutDate) {
        const dayOfWeek = currentDate.getDay();
        const netRate = perNightNetRates[nightIndex] ?? Number(baseResult.calculatedRate);
        const taxResult = calculateTax(netRate, taxConfig);
        perNightDetails.push({
          date: currentDate.toISOString().split('T')[0],
          dayOfWeek: DAY_NAMES[dayOfWeek],
          dayType: (dayOfWeek === 0 || dayOfWeek === 5 || dayOfWeek === 6) ? 'Cuối tuần' : 'Ngày thường',
          netRate,
          grossRate: taxResult.grossAmount,
        });
        currentDate.setDate(currentDate.getDate() + 1);
        nightIndex++;
      }

      const totalNet = perNightDetails.reduce((s, d) => s + d.netRate, 0);
      const totalTaxResult = calculateTax(totalNet, taxConfig);

      // Build human-readable summary
      const weekendNights = perNightDetails.filter(d => d.dayType === 'Cuối tuần');
      const weekdayNights = perNightDetails.filter(d => d.dayType === 'Ngày thường');
      const parts: string[] = [];
      if (weekendNights.length > 0) {
        const avgWeekend = Math.round(weekendNights.reduce((s, d) => s + d.grossRate, 0) / weekendNights.length);
        parts.push(`${weekendNights.length} đêm cuối tuần × ${fmt(avgWeekend)}`);
      }
      if (weekdayNights.length > 0) {
        const avgWeekday = Math.round(weekdayNights.reduce((s, d) => s + d.grossRate, 0) / weekdayNights.length);
        parts.push(`${weekdayNights.length} đêm thường × ${fmt(avgWeekday)}`);
      }
      const summary = parts.join(' + ') + ` = ${fmt(totalTaxResult.grossAmount)} (đã thuế)`;

      this.logger.log(`[calculateRateForPlans] breakdown perNightDetails=${JSON.stringify(perNightDetails)}`);
      this.logger.log(`[calculateRateForPlans] summary="${summary}"`);

      return {
        perNightDetails,
        adjustments,
        serviceChargeRate: taxConfig.serviceChargeRate,
        serviceChargeAmount: totalTaxResult.serviceCharge.amount,
        vatRate: taxConfig.vatRate,
        vatAmount: totalTaxResult.vat.amount,
        totalTax: totalTaxResult.totalTax,
        totalNet,
        totalGross: totalTaxResult.grossAmount,
        summary,
      };
    };

    // Collect base adjustments from breakdown
    const baseAdjustments: { name: string; description: string; percentage: number; amount: number }[] = [];
    const bd = baseResult.breakdown as any;
    if (bd) {
      if (bd.seasonalAdjustment && bd.seasonalAdjustment !== 0)
        baseAdjustments.push({ name: 'Điều chỉnh theo mùa', description: 'Seasonal rate adjustment', percentage: 0, amount: bd.seasonalAdjustment * nights });
      if (bd.occupancyAdjustment && bd.occupancyAdjustment !== 0)
        baseAdjustments.push({ name: 'Điều chỉnh theo công suất', description: 'Occupancy-based adjustment', percentage: 0, amount: bd.occupancyAdjustment * nights });
      if (bd.advanceBookingDiscount && bd.advanceBookingDiscount !== 0)
        baseAdjustments.push({ name: 'Giảm giá đặt sớm', description: 'Advance booking discount', percentage: 0, amount: bd.advanceBookingDiscount * nights });
      if (bd.lengthOfStayDiscount && bd.lengthOfStayDiscount !== 0)
        baseAdjustments.push({ name: 'Giảm giá theo số đêm', description: 'Length of stay discount', percentage: 0, amount: bd.lengthOfStayDiscount * nights });
      if (bd.lastMinuteDiscount && bd.lastMinuteDiscount !== 0)
        baseAdjustments.push({ name: 'Giảm giá phút cuối', description: 'Last minute discount', percentage: 0, amount: bd.lastMinuteDiscount * nights });
      if (bd.yieldAdjustment && bd.yieldAdjustment !== 0)
        baseAdjustments.push({ name: 'Điều chỉnh yield', description: 'Yield management adjustment', percentage: 0, amount: bd.yieldAdjustment * nights });
    }

    const baseBreakdown = buildBreakdown(perNightRatesFromBase, baseAdjustments);

    // 2. Lookup tất cả rate plans
    const ratePlans = await this.ratePlanRepository.find({
      where: { id: In(request.ratePlanIds) },
    });

    // 3. Apply derivation per plan (D7: percentage trước, amount sau)
    const plans = ratePlans.map(rp => {
      let perNightRate = Number(baseResult.calculatedRate);
      let derivation = undefined;
      const planAdjustments = [...baseAdjustments];

      if (rp.type === 'DERIVED' && rp.derivationValue != null) {
        const derivationPct = Number(rp.derivationValue);
        if (rp.derivationType === 'PERCENTAGE') {
          const derivationAmount = Math.round(perNightRate * derivationPct / 100) * nights;
          perNightRate = perNightRate * (1 + derivationPct / 100);
          planAdjustments.push({
            name: `Rate plan: ${rp.name}`,
            description: `${derivationPct > 0 ? 'Tăng' : 'Giảm'} ${Math.abs(derivationPct)}% theo rate plan`,
            percentage: derivationPct,
            amount: derivationAmount,
          });
        }
        if (rp.derivationType === 'AMOUNT') {
          planAdjustments.push({
            name: `Rate plan: ${rp.name}`,
            description: `${Number(rp.derivationValue) > 0 ? 'Cộng thêm' : 'Trừ'} ${fmt(Math.abs(Number(rp.derivationValue)))} mỗi đêm`,
            percentage: 0,
            amount: Number(rp.derivationValue) * nights,
          });
          perNightRate = perNightRate + Number(rp.derivationValue);
        }
        perNightRate = Math.round(perNightRate);
        derivation = { type: rp.derivationType as 'PERCENTAGE' | 'AMOUNT', value: derivationPct };
      }

      const finalRate = Math.round(perNightRate * nights);

      // Scale per-night rates by derivation ratio for breakdown
      const derivationRatio = Number(baseResult.calculatedRate) > 0 ? perNightRate / Number(baseResult.calculatedRate) : 1;
      const scaledPerNightRates = perNightRatesFromBase.length > 0
        ? perNightRatesFromBase.map(r => Math.round(r * derivationRatio))
        : [];

      const planBreakdown = buildBreakdown(scaledPerNightRates, planAdjustments);

      this.logger.log(`[calculateRateForPlans] plan=${rp.name} perNightRate=${perNightRate} finalRate=${finalRate} derivation=${JSON.stringify(derivation)}`);

      return {
        ratePlanId: rp.id,
        ratePlanName: rp.name,
        finalRate,
        perNightRate,
        derivation,
        breakdown: planBreakdown,
      };
    });

    return {
      baseRate: Number(baseResult.calculatedRate),
      nights,
      taxConfiguration: taxConfig,
      plans,
      baseBreakdown,
    };
  }

  /**
   * Update room rates
   */
  async updateRate(updateRateDto: UpdateRateDto) {
    this.logger.log(`Updating rates: ${JSON.stringify(updateRateDto)}`);
    
    try {
      const { tenantId, hotelId, roomTypeId, baseRate, effectiveFrom, effectiveTo } = updateRateDto;
      
      // Find existing rate for the room type and date range
      const existingRate = await this.baseRateRepository.findOne({
        where: {
          tenantId,
          hotelId,
          roomTypeId,
          isActive: true,
        },
        order: { createdAt: 'DESC' },
      });
      
      if (existingRate) {
        // Update existing rate
        existingRate.basePrice = baseRate;
        existingRate.startDate = new Date(effectiveFrom);
        existingRate.endDate = new Date(effectiveTo);
        existingRate.updatedAt = new Date();
        
        const updatedRate = await this.baseRateRepository.save(existingRate);
        
        return {
          success: true,
          message: 'Rate updated successfully',
          updatedRates: [
            {
              id: updatedRate.id,
              roomTypeId: updatedRate.roomTypeId,
              baseRate: Number(updatedRate.basePrice),
              effectiveFrom: updatedRate.startDate.toISOString().split('T')[0],
              effectiveTo: updatedRate.endDate.toISOString().split('T')[0],
              updatedAt: updatedRate.updatedAt.toISOString(),
            },
          ],
        };
      } else {
        // Create new rate if none exists
        const newRate = this.baseRateRepository.create({
          tenantId,
          hotelId,
          roomTypeId,
          basePrice: baseRate,
          startDate: new Date(effectiveFrom),
          endDate: new Date(effectiveTo),
          isActive: true,
        });
        
        const savedRate = await this.baseRateRepository.save(newRate);
        
        return {
          success: true,
          message: 'New rate created successfully',
          updatedRates: [
            {
              id: savedRate.id,
              roomTypeId: savedRate.roomTypeId,
              baseRate: Number(savedRate.basePrice),
              effectiveFrom: savedRate.startDate.toISOString().split('T')[0],
              effectiveTo: savedRate.endDate.toISOString().split('T')[0],
              createdAt: savedRate.createdAt.toISOString(),
            },
          ],
        };
      }
    } catch (error) {
      this.logger.error('Failed to update rate:', error);
      throw new Error(`Failed to update rate: ${error.message}`);
    }
  }

  /**
   * Synchronize rates with OTA channels
   */
  async syncRates(syncRatesDto: SyncRatesDto) {
    this.logger.log(`Syncing rates to channels: ${JSON.stringify(syncRatesDto)}`);
    
    try {
      const { tenantId, hotelId, roomTypeId, channels } = syncRatesDto;
      
      // Get current rates to sync
      const whereConditions: any = {
        tenantId,
        hotelId,
        isActive: true,
      };
      
      if (roomTypeId) {
        whereConditions.roomTypeId = roomTypeId;
      }
      
      const ratesToSync = await this.baseRateRepository.find({
        where: whereConditions,
        order: { roomTypeId: 'ASC', createdAt: 'DESC' },
      });
      
      if (!ratesToSync.length) {
        return {
          success: false,
          message: 'No active rates found to sync',
          syncedChannels: [],
          syncTimestamp: new Date().toISOString(),
          details: {
            successCount: 0,
            failureCount: 0,
            errors: ['No active rates found'],
          },
        };
      }
      
      // Get all active channel providers for this hotel
      const channelProviders = await this.getActiveChannelProviders(tenantId, hotelId);
      
      if (!channelProviders.length) {
        this.logger.warn(`No active channel providers found for hotel ${hotelId}`);
        return {
          success: false,
          message: 'No active channel providers configured',
          syncedChannels: [],
          syncTimestamp: new Date().toISOString(),
          details: {
            successCount: 0,
            failureCount: 0,
            errors: ['No active channel providers'],
          },
        };
      }
      
      const syncResults = [];
      let successCount = 0;
      let failureCount = 0;
      const errors = [];
      
      // Sync to each channel provider
      for (const provider of channelProviders) {
        try {
          this.logger.log(`Syncing ${ratesToSync.length} rates to ${provider.providerType} (${provider.id})`);
          
          // Group rates by room type for batch updates
          const ratesByRoom = new Map<string, typeof ratesToSync>();
          for (const rate of ratesToSync) {
            if (!ratesByRoom.has(rate.roomTypeId)) {
              ratesByRoom.set(rate.roomTypeId, []);
            }
            ratesByRoom.get(rate.roomTypeId).push(rate);
          }
          
          // Pre-load channel rate mappings for markup (D2)
          const channelMappings = await this.ratePlanRepository.manager.getRepository('channel_rate_mappings').find({
            where: { channelProvider: provider.providerType, isActive: true },
          }) as any[];
          const mappingByRatePlan = new Map<string, any>();
          for (const m of channelMappings) {
            mappingByRatePlan.set(m.ratePlanId, m);
          }

          // Build updates array
          const updates = [];
          for (const [roomTypeId, roomRates] of ratesByRoom.entries()) {
            // For each rate (could be different date ranges)
            for (const rate of roomRates) {
              // Extract restrictions from JSONB fields
              const lengthOfStayRules = rate.lengthOfStayRules || {};

              // Apply channel markup from ChannelRateMapping (D2)
              let effectiveRate = Number(rate.basePrice);
              const mapping = mappingByRatePlan.get(rate.ratePlanId);
              if (mapping?.pricingConfig?.markupType) {
                const { markupType, markupValue, minRate, maxRate } = mapping.pricingConfig;
                if (markupType === 'PERCENTAGE' && markupValue) {
                  effectiveRate = effectiveRate * (1 + markupValue / 100);
                } else if (markupType === 'FIXED' && markupValue) {
                  effectiveRate = effectiveRate + markupValue;
                }
                if (minRate) effectiveRate = Math.max(effectiveRate, minRate);
                if (maxRate) effectiveRate = Math.min(effectiveRate, maxRate);
                effectiveRate = Math.round(effectiveRate);
                this.logger.log(`Channel markup applied: ${rate.basePrice} → ${effectiveRate} (${markupType} ${markupValue} for ${provider.providerType})`);
              }

              updates.push({
                internalRoomId: roomTypeId,
                internalRatePlanId: rate.ratePlanId || roomTypeId,
                date_from: rate.startDate.toISOString().split('T')[0],
                date_to: rate.endDate.toISOString().split('T')[0],
                rate: effectiveRate,
                inventory: 10, // Default inventory (should be fetched from inventory-service in future)
                restrictions: {
                  min_stay: lengthOfStayRules.minStay || 1,
                  max_stay: lengthOfStayRules.maxStay || 30,
                  cta: 'N', // Default: not closed to arrival
                  ctd: 'N', // Default: not closed to departure
                  stop_sell: 'N', // Default: not stop sell
                },
                extra_adult_rate: 0, // TODO: Add extra person charges to BaseRate entity
                extra_child_rate: 0, // TODO: Add extra person charges to BaseRate entity
              });
            }
          }
          
          // Call channel service via NATS
          let natsResponse;
          
          if (provider.providerType === 'STAAH') {
            // Call STAAH-specific pattern
            natsResponse = await this.callChannelServiceNats('staah.rates.update', {
              tenantId,
              hotelId,
              providerId: provider.id,
              updates
            });
          } else {
            // Generic channel sync pattern (for future providers)
            natsResponse = await this.callChannelServiceNats('channel.rates.update', {
              tenantId,
              hotelId,
              providerId: provider.id,
              providerType: provider.providerType,
              updates
            });
          }
          
          if (natsResponse.success) {
            syncResults.push({
              channel: provider.providerType,
              providerId: provider.id,
              status: 'success',
              ratesCount: updates.length,
              trackingId: natsResponse.data?.trackingId,
              syncedAt: new Date().toISOString(),
            });
            successCount++;
            this.logger.log(`Successfully synced ${updates.length} rates to ${provider.providerType}`);
          } else {
            throw new Error(natsResponse.message || 'Channel service returned error');
          }
          
        } catch (error) {
          syncResults.push({
            channel: provider.providerType,
            providerId: provider.id,
            status: 'error',
            error: error.message,
            syncedAt: new Date().toISOString(),
          });
          failureCount++;
          errors.push(`${provider.providerType}: ${error.message}`);
          this.logger.error(`Error syncing to ${provider.providerType}:`, error);
        }
      }
      
      return {
        success: successCount > 0,
        message: `Sync completed: ${successCount} successful, ${failureCount} failed`,
        syncedChannels: syncResults.filter(r => r.status === 'success').map(r => r.channel),
        syncTimestamp: new Date().toISOString(),
        details: {
          successCount,
          failureCount,
          errors,
          results: syncResults,
          totalRates: ratesToSync.length,
        },
      };
    } catch (error) {
      this.logger.error('Failed to sync rates:', error);
      return {
        success: false,
        message: `Rate sync failed: ${error.message}`,
        syncedChannels: [],
        syncTimestamp: new Date().toISOString(),
        details: {
          successCount: 0,
          failureCount: 0,
          errors: [error.message],
        },
      };
    }
  }

  /**
   * Find rate by room and specific date
   * Used by NATS handlers for updating rates from STAAH
   */
  async findRateByRoomAndDate(
    tenantId: string,
    hotelId: string,
    roomTypeId: string,
    date: Date
  ): Promise<RatePlanPricing | null> {
    try {
      // Query with proper date range filtering in WHERE clause
      const rate = await this.baseRateRepository.findOne({
        where: {
          tenantId,
          hotelId,
          roomTypeId,
          startDate: LessThanOrEqual(date),
          endDate: MoreThanOrEqual(date),
          isActive: true
        },
        order: {
          createdAt: 'DESC' // Get newest if multiple rates cover the date
        }
      });

      return rate || null;
    } catch (error) {
      this.logger.error(`Error finding rate: ${error.message}`, error.stack);
      return null;
    }
  }

  /**
   * Get base rate for room type within date range with new layered approach
   *
   * Layer 1 (Foundation): room_type_base_rates.base_rate
   * Layer 2 (Advanced): rate_plan_pricing with date ranges and day-of-week pricing
   *
   * For 3★ hotels: Use Layer 1 only (simple)
   * For 4★+ hotels: Check Layer 2 for date-specific overrides
   */
  private async getBaseRateForDateRange(
    tenantId: string,
    hotelId: string,
    roomTypeId: string,
    checkIn: string,
    checkOut: string
  ): Promise<{ averageRate: number; perNightRates: number[] }> {
    const checkInDate = new Date(checkIn);
    const checkOutDate = new Date(checkOut);

    // Layer 1: Get foundation base rate from room_type_base_rates
    let foundationRate: number;
    let useWeekdayWeekend = false;
    let weekdayRate = 0;
    let weekendRate = 0;
    try {
      const roomTypeBaseRate = await this.roomTypeBaseRatesService.findOne(tenantId, hotelId, roomTypeId);
      foundationRate = Number(roomTypeBaseRate.baseRate);
      useWeekdayWeekend = roomTypeBaseRate.useWeekdayWeekend ?? false;
      weekdayRate = Number(roomTypeBaseRate.weekdayRate) || foundationRate;
      weekendRate = Number(roomTypeBaseRate.weekendRate) || foundationRate;
      this.logger.log(`Foundation rate for room type ${roomTypeId}: ${foundationRate}, useWeekdayWeekend=${useWeekdayWeekend}`);
    } catch (error) {
      this.logger.warn(`No foundation rate found for room type ${roomTypeId}, using default`);
      foundationRate = 100;
    }

    // Layer 2: Check for advanced pricing in rate_plan_pricing (date-specific overrides)
    const ratePlanPricing = await this.baseRateRepository.findOne({
      where: {
        tenantId,
        hotelId,
        roomTypeId,
        startDate: Between(new Date('1900-01-01'), checkOutDate),
        endDate: Between(checkInDate, new Date('2100-12-31')),
        isActive: true,
      },
      order: { createdAt: 'DESC' },
    });

    // If no advanced pricing found, use Layer 1 (with weekday/weekend if configured)
    if (!ratePlanPricing) {
      if (useWeekdayWeekend) {
        // Calculate per-night rates using weekday/weekend split
        const perNightRates: number[] = [];
        let totalRate = 0;
        const currentDate = new Date(checkInDate);
        while (currentDate < checkOutDate) {
          const dayOfWeek = currentDate.getDay();
          const dayRate = (dayOfWeek === 0 || dayOfWeek === 5 || dayOfWeek === 6)
            ? weekendRate
            : weekdayRate;
          perNightRates.push(dayRate);
          totalRate += dayRate;
          currentDate.setDate(currentDate.getDate() + 1);
        }
        const averageRate = perNightRates.length > 0 ? totalRate / perNightRates.length : foundationRate;
        this.logger.log(`Weekday/weekend pricing: avg=${averageRate}, nights=${perNightRates.length}`);
        return { averageRate, perNightRates };
      }
      this.logger.log(`No advanced pricing found, using foundation rate: ${foundationRate}`);
      return { averageRate: foundationRate, perNightRates: [] };
    }

    this.logger.log(`Found RatePlanPricing: basePrice=${ratePlanPricing.basePrice}, fridayPrice=${ratePlanPricing.fridayPrice}, saturdayPrice=${ratePlanPricing.saturdayPrice}`);

    // Calculate average rate based on day-of-week pricing from Layer 2
    let totalRate = 0;
    let nights = 0;
    const perNightRates: number[] = [];

    const currentDate = new Date(checkInDate);
    while (currentDate < checkOutDate) {
      const dayOfWeek = currentDate.getDay(); // 0=Sunday, 1=Monday, ..., 6=Saturday
      let dayRate = Number(ratePlanPricing.basePrice) || foundationRate;

      // Apply day-specific pricing if available from Layer 2
      switch (dayOfWeek) {
        case 0: // Sunday
          dayRate = Number(ratePlanPricing.sundayPrice) || dayRate;
          this.logger.log(`  Day ${currentDate.toDateString()}: Sunday = ${dayRate}`);
          break;
        case 1: // Monday
          dayRate = Number(ratePlanPricing.mondayPrice) || dayRate;
          break;
        case 2: // Tuesday
          dayRate = Number(ratePlanPricing.tuesdayPrice) || dayRate;
          break;
        case 3: // Wednesday
          dayRate = Number(ratePlanPricing.wednesdayPrice) || dayRate;
          break;
        case 4: // Thursday
          dayRate = Number(ratePlanPricing.thursdayPrice) || dayRate;
          break;
        case 5: // Friday
          dayRate = Number(ratePlanPricing.fridayPrice) || dayRate;
          this.logger.log(`  Day ${currentDate.toDateString()}: Friday = ${dayRate}`);
          break;
        case 6: // Saturday
          dayRate = Number(ratePlanPricing.saturdayPrice) || dayRate;
          this.logger.log(`  Day ${currentDate.toDateString()}: Saturday = ${dayRate}`);
          break;
      }

      totalRate += dayRate;
      perNightRates.push(dayRate);
      nights++;
      currentDate.setDate(currentDate.getDate() + 1);
    }

    const finalRate = nights > 0 ? totalRate / nights : (Number(ratePlanPricing.basePrice) || foundationRate);
    this.logger.log(`Calculated rate with advanced pricing for ${nights} nights: ${finalRate}`);

    return { averageRate: finalRate, perNightRates };
  }

  /**
   * Calculate dynamic pricing adjustments
   */
  private async calculateDynamicAdjustments(
    tenantId: string,
    hotelId: string,
    roomTypeId: string,
    checkIn: string,
    checkOut: string,
    nights: number
  ) {
    let occupancyAdjustment = 0;
    let lengthOfStayDiscount = 0;
    let advanceBookingDiscount = 0;
    let lastMinuteDiscount = 0;
    let yieldAdjustment = 0;
    
    const details: string[] = [];
    
    // Get dynamic pricing rules
    const rules = await this.dynamicPricingRuleRepository.find({
      where: {
        tenantId,
        hotelId,
        roomTypeId,
        isActive: true,
      },
      order: { priority: 'ASC' },
    });
    
    // Get current occupancy data for check-in date
    const checkInDate = new Date(checkIn);
    const occupancyData = await this.occupancyDataRepository.findOne({
      where: {
        tenantId,
        hotelId,
        roomTypeId,
        date: checkInDate,
      },
    });
    
    const currentOccupancy = occupancyData ? Number(occupancyData.occupancyPercentage) : 50; // Default 50%
    
    // Calculate days until check-in
    const today = new Date();
    const daysUntilCheckIn = Math.ceil((checkInDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
    
    // Apply dynamic pricing rules from database
    for (const rule of rules) {
      switch (rule.ruleType) {
        case 'occupancy':
          const occupancyRule = rule.ruleConfig;
          if (currentOccupancy >= occupancyRule.minOccupancy && 
              currentOccupancy <= occupancyRule.maxOccupancy) {
            occupancyAdjustment += Number(rule.adjustmentValue);
            details.push(`Occupancy adjustment: ${rule.adjustmentValue}% (current occupancy: ${currentOccupancy}%)`);
          }
          break;
          
        case 'advance-booking':
          const advanceRule = rule.ruleConfig;
          if (daysUntilCheckIn >= advanceRule.daysBeforeArrival) {
            advanceBookingDiscount += Number(rule.adjustmentValue);
            details.push(`Advance booking discount: ${rule.adjustmentValue}% (${daysUntilCheckIn} days in advance)`);
          }
          break;

        case 'length-of-stay':
          const losRule = rule.ruleConfig;
          if (nights >= losRule.minNights && nights <= losRule.maxNights) {
            lengthOfStayDiscount += Number(rule.adjustmentValue);
            details.push(`Length of stay discount: ${rule.adjustmentValue}% (${nights} nights)`);
          }
          break;
          
        case 'last-minute':
          const lastMinuteRule = rule.ruleConfig;
          if (daysUntilCheckIn <= lastMinuteRule.daysBeforeArrival) {
            lastMinuteDiscount += Number(rule.adjustmentValue);
            details.push(`Last minute discount: ${rule.adjustmentValue}% (${daysUntilCheckIn} days to arrival)`);
          }
          break;
      }
    }
    
    // Apply hardcoded advance booking discount (if no DB rules exist)
    // This ensures advance booking discounts work even without database configuration
    if (advanceBookingDiscount === 0 && daysUntilCheckIn > 0) {
      if (daysUntilCheckIn >= 30) {
        advanceBookingDiscount = -20; // 20% discount for 30+ days
        details.push(`Advance booking discount: -20% (${daysUntilCheckIn} days in advance)`);
      } else if (daysUntilCheckIn >= 7) {
        advanceBookingDiscount = -10; // 10% discount for 7-29 days
        details.push(`Advance booking discount: -10% (${daysUntilCheckIn} days in advance)`);
      }
    }

    // Apply hardcoded length of stay discount (fallback if no DB rules exist)
    // This ensures LOS discounts work even without database configuration
    if (lengthOfStayDiscount === 0) {
      if (nights >= 11) {
        lengthOfStayDiscount = -15; // 15% discount for 11+ nights
        details.push(`Length of stay discount: -15% (${nights} nights)`);
      } else if (nights >= 6) {
        lengthOfStayDiscount = -10; // 10% discount for 6-10 nights
        details.push(`Length of stay discount: -10% (${nights} nights)`);
      } else if (nights >= 3) {
        lengthOfStayDiscount = -5; // 5% discount for 3-5 nights
        details.push(`Length of stay discount: -5% (${nights} nights)`);
      }
    }
    
    return {
      occupancyAdjustment,
      lengthOfStayDiscount,
      advanceBookingDiscount,
      lastMinuteDiscount,
      yieldAdjustment,
      details,
    };
  }

  /**
   * Calculate seasonal rate adjustments
   */
  private async calculateSeasonalAdjustments(
    tenantId: string,
    hotelId: string,
    roomTypeId: string,
    checkIn: string,
    checkOut: string,
    baseRate?: number
  ): Promise<number> {
    const checkInDate = new Date(checkIn);
    const checkOutDate = new Date(checkOut);

    this.logger.log(
      `calculateSeasonalAdjustments: Searching for rates in range ${checkIn} to ${checkOut} ` +
      `(dates: ${checkInDate.toISOString()} to ${checkOutDate.toISOString()}) ` +
      `for room type ${roomTypeId} in hotel ${hotelId}`
    );

    // Find applicable seasonal rates that overlap with the stay period
    const seasonalRates = await this.seasonalRateRepository
      .createQueryBuilder('seasonal')
      .where('seasonal.tenantId = :tenantId', { tenantId })
      .andWhere('seasonal.hotelId = :hotelId', { hotelId })
      .andWhere('seasonal.roomTypeId = :roomTypeId', { roomTypeId })
      .andWhere('seasonal.isActive = :isActive', { isActive: true })
      .andWhere('seasonal.startDate <= :checkOut', { checkOut: checkOutDate })
      .andWhere('seasonal.endDate >= :checkIn', { checkIn: checkInDate })
      .orderBy('seasonal.adjustmentValue', 'DESC') // Apply highest adjustment first
      .getMany();

    this.logger.log(`calculateSeasonalAdjustments: Found ${seasonalRates.length} seasonal rates`);

    if (seasonalRates.length > 0) {
      seasonalRates.forEach(rate => {
        this.logger.log(
          `Seasonal rate: ${rate.seasonName} (${rate.startDate} to ${rate.endDate}), ` +
          `adjustment: ${rate.adjustmentValue} (${rate.adjustmentType})`
        );
      });
    }

    if (!seasonalRates.length) {
      return 0;
    }
    
    // Apply the first (highest) seasonal adjustment found
    const seasonalRate = seasonalRates[0];
    const adjustmentValue = Number(seasonalRate.adjustmentValue);
    
    if (seasonalRate.adjustmentType === RateAdjustmentType.PERCENTAGE) {
      // For percentage-based adjustments, we need the base rate to calculate the amount
      // If base rate is not provided, return 0 (will be calculated later with proper base rate)
      if (!baseRate) {
        this.logger.warn('Cannot calculate percentage-based seasonal adjustment without base rate');
        return 0;
      }
      // Calculate the adjustment amount based on percentage
      const adjustmentAmount = (baseRate * adjustmentValue) / 100;
      return adjustmentAmount;
    } else {
      // For fixed amount adjustments
      return adjustmentValue;
    }
  }

  /**
   * Calculate promotion discounts
   */
  private async calculatePromotionDiscounts(
    tenantId: string,
    hotelId: string,
    roomTypeId: string,
    checkIn: string,
    checkOut: string,
    guests: number,
    promotionId?: string,
    perNightRates: number[] = [],
    baseRate: number = 0,
  ): Promise<number> {
    const checkInDate = new Date(checkIn);
    const checkOutDate = new Date(checkOut);
    const nights = Math.ceil((checkOutDate.getTime() - checkInDate.getTime()) / (1000 * 60 * 60 * 24));

    let promotions: any[];

    if (promotionId) {
      // Pre-validated: use specific promotion by ID (from booking flow with promo code)
      const specific = await this.promotionRepository.findOne({
        where: { id: promotionId, tenantId, isActive: true },
      });
      promotions = specific ? [specific] : [];
    } else {
      // Auto-find: find applicable promotions (existing behavior)
      promotions = await this.promotionRepository.find({
        where: {
          tenantId,
          hotelId,
          isActive: true,
          startDate: Between(new Date('1900-01-01'), checkOutDate),
          endDate: Between(checkInDate, new Date('2100-12-31')),
        },
        order: { discountValue: 'DESC' },
      });
    }

    let totalDiscount = 0;

    for (const promotion of promotions) {
      // Skip flash sale promotions in auto-find mode (D5: only apply via explicit promo code)
      if (!promotionId && promotion.flashSaleStartTime) {
        continue;
      }

      // Check if promotion conditions are met
      const conditions = promotion.conditions || {};

      // Check minimum nights requirement
      if (conditions.minNights && nights < conditions.minNights) {
        continue;
      }
      
      // Check minimum guests requirement
      if (conditions.minGuests && guests < conditions.minGuests) {
        continue;
      }
      
      // Check room type eligibility
      if (conditions.roomTypes && !conditions.roomTypes.includes(roomTypeId)) {
        continue;
      }
      
      // Apply discount (typically negative value)
      const discountValue = Number(promotion.discountValue);
      if (promotion.discountType === 'FREE_NIGHT') {
        // FREE_NIGHT: cheapest N nights free (D3: per booking)
        const stayRequired = promotion.freeNightStayRequired || 3;
        const freeCount = promotion.freeNightCount || 1;
        if (nights >= stayRequired && perNightRates.length > 0) {
          const sorted = [...perNightRates].sort((a, b) => a - b);
          const freeNightDiscount = sorted.slice(0, freeCount).reduce((sum, r) => sum + r, 0);
          totalDiscount += -freeNightDiscount;
        }
      } else if (promotion.discountType === 'PERCENTAGE') {
        // Return per-night discount so it can be added to per-night finalRate
        // (finalRate is then multiplied by nights to get grossAmount)
        // Fallback to baseRate when perNightRates is empty (no advanced pricing configured)
        const perNightAvg = perNightRates.length > 0
          ? perNightRates.reduce((sum, r) => sum + r, 0) / perNightRates.length
          : baseRate;
        totalDiscount += -(perNightAvg * discountValue / 100);
      } else {
        // FIXED amount discount
        totalDiscount += -Math.abs(discountValue);
      }

      // Only apply the first matching promotion for now
      break;
    }
    
    return totalDiscount;
  }

  /**
   * Calculate dynamic pricing based on real-time occupancy and demand
   */
  async calculateDynamicRate(
    tenantId: string,
    hotelId: string,
    roomTypeId: string,
    checkIn: string,
    checkOut: string,
    guests: number = 1
  ): Promise<{
    baseRate: number;
    dynamicRate: number;
    adjustments: {
      seasonal: number;
      occupancy: number;
      demand: number;
      promotion: number;
      lengthOfStay: number;
    };
    confidence: 'low' | 'medium' | 'high';
  }> {
    const { averageRate: baseRate } = await this.getBaseRateForDateRange(tenantId, hotelId, roomTypeId, checkIn, checkOut);

    // Get current occupancy for the date range
    const checkInDate = new Date(checkIn);
    const occupancyData = await this.occupancyDataRepository.findOne({
      where: {
        tenantId,
        hotelId,
        roomTypeId,
        date: checkInDate,
      },
    });

    const currentOccupancy = occupancyData ? Number(occupancyData.occupancyPercentage) : 50;

    // Calculate all adjustments
    const seasonalAdjustment = await this.calculateSeasonalAdjustments(tenantId, hotelId, roomTypeId, checkIn, checkOut);
    const promotionDiscount = await this.calculatePromotionDiscounts(tenantId, hotelId, roomTypeId, checkIn, checkOut, guests, undefined, []);
    const dynamicAdjustments = await this.calculateDynamicAdjustments(tenantId, hotelId, roomTypeId, checkIn, checkOut, 
      Math.ceil((new Date(checkOut).getTime() - new Date(checkIn).getTime()) / (1000 * 60 * 60 * 24)));
    
    // Calculate occupancy-based pricing
    let occupancyAdjustment = 0;
    if (currentOccupancy > 80) {
      occupancyAdjustment = baseRate * 0.2; // 20% increase for high occupancy
    } else if (currentOccupancy > 60) {
      occupancyAdjustment = baseRate * 0.1; // 10% increase for medium-high occupancy
    } else if (currentOccupancy < 30) {
      occupancyAdjustment = baseRate * -0.1; // 10% decrease for low occupancy
    }
    
    // Calculate demand-based adjustment (simplified)
    const demandAdjustment = dynamicAdjustments.yieldAdjustment;
    
    // Apply all adjustments
    let finalRate = baseRate;
    finalRate += seasonalAdjustment;
    finalRate += occupancyAdjustment;
    finalRate += demandAdjustment;
    finalRate += promotionDiscount;
    finalRate += dynamicAdjustments.lengthOfStayDiscount;
    
    // Ensure minimum rate
    finalRate = Math.max(finalRate, baseRate * 0.5); // Never go below 50% of base rate
    
    // Calculate confidence based on data availability
    let confidence: 'low' | 'medium' | 'high' = 'medium';
    if (occupancyData && dynamicAdjustments.details.length > 2) {
      confidence = 'high';
    } else if (!occupancyData) {
      confidence = 'low';
    }
    
    return {
      baseRate,
      dynamicRate: Math.round(finalRate * 100) / 100,
      adjustments: {
        seasonal: seasonalAdjustment,
        occupancy: occupancyAdjustment,
        demand: demandAdjustment,
        promotion: promotionDiscount,
        lengthOfStay: dynamicAdjustments.lengthOfStayDiscount,
      },
      confidence,
    };
  }

  /**
   * Get specific rate by ID
   */
  async getRateById(id: string, tenantId: string) {
    this.logger.log(`Getting rate ${id} for tenant ${tenantId}`);
    
    const rate = await this.baseRateRepository.findOne({
      where: { id, tenantId },
    });
    
    if (!rate) {
      throw new Error(`Rate not found with ID: ${id}`);
    }
    
    return rate;
  }

  /**
   * Create a new rate
   */
  async createRate(createRateDto: CreateRateDto) {
    this.logger.log(`Creating new rate: ${JSON.stringify(createRateDto)}`);

    try {
      // Create base rate
      const rate = this.baseRateRepository.create({
        tenantId: createRateDto.tenantId,
        hotelId: createRateDto.hotelId,
        roomTypeId: createRateDto.roomTypeId,
        ratePlanId: createRateDto.ratePlanId,
        basePrice: createRateDto.baseRate,
        startDate: new Date(createRateDto.dateFrom),
        endDate: new Date(createRateDto.dateTo),
        isActive: createRateDto.status === 'ACTIVE',
      });

      const savedRate = await this.baseRateRepository.save(rate);

      // TODO: Channel-specific pricing is now handled through RatePlan system
      // Instead of channel overrides, create derived rate plans for each channel
      // See /documents/RATE-PLAN.md for details

      return {
        success: true,
        message: 'Rate created successfully',
        rate: savedRate,
      };
    } catch (error) {
      this.logger.error(`Error creating rate: ${error.message}`, error.stack);
      throw new Error(`Failed to create rate: ${error.message}`);
    }
  }

  /**
   * Update specific rate by ID (or create new if not found)
   */
  async updateRateById(roomTypeIdOrId: string, updateRateDto: UpdateRateDto) {
    this.logger.log(`Updating rate ${roomTypeIdOrId}: ${JSON.stringify(updateRateDto)}`);
    
    try {
      // First try to find by primary key ID
      let existingRate = await this.baseRateRepository.findOne({
        where: { id: roomTypeIdOrId, tenantId: updateRateDto.tenantId },
      });
      
      // If not found by ID, try to find by roomTypeId (most common case from frontend)
      if (!existingRate) {
        existingRate = await this.baseRateRepository.findOne({
          where: { 
            roomTypeId: roomTypeIdOrId, 
            tenantId: updateRateDto.tenantId,
            isActive: true,
          },
          order: { createdAt: 'DESC' }, // Get the most recent rate
        });
      }
      
      if (existingRate) {
        // Update existing rate
        Object.assign(existingRate, {
          roomTypeId: updateRateDto.roomTypeId || existingRate.roomTypeId,
          basePrice: updateRateDto.baseRate || existingRate.basePrice,
          startDate: updateRateDto.effectiveFrom ? new Date(updateRateDto.effectiveFrom) : existingRate.startDate,
          endDate: updateRateDto.effectiveTo ? new Date(updateRateDto.effectiveTo) : existingRate.endDate,
          mondayPrice: updateRateDto.weekdayRate,
          tuesdayPrice: updateRateDto.weekdayRate,
          wednesdayPrice: updateRateDto.weekdayRate,
          thursdayPrice: updateRateDto.weekdayRate,
          fridayPrice: updateRateDto.weekdayRate,
          saturdayPrice: updateRateDto.weekendRate,
          sundayPrice: updateRateDto.weekendRate,
          updatedAt: new Date(),
        });
        
        const updatedRate = await this.baseRateRepository.save(existingRate);
        
        return {
          success: true,
          message: 'Rate updated successfully',
          rate: updatedRate,
        };
      } else {
        // Create new rate if none exists
        const newRate = this.baseRateRepository.create({
          tenantId: updateRateDto.tenantId,
          hotelId: updateRateDto.hotelId,
          roomTypeId: updateRateDto.roomTypeId || roomTypeIdOrId,
          basePrice: updateRateDto.baseRate,
          startDate: updateRateDto.effectiveFrom ? new Date(updateRateDto.effectiveFrom) : new Date(),
          endDate: updateRateDto.effectiveTo ? new Date(updateRateDto.effectiveTo) : new Date(Date.now() + 365 * 24 * 60 * 60 * 1000), // 1 year from now
          mondayPrice: updateRateDto.weekdayRate,
          tuesdayPrice: updateRateDto.weekdayRate,
          wednesdayPrice: updateRateDto.weekdayRate,
          thursdayPrice: updateRateDto.weekdayRate,
          fridayPrice: updateRateDto.weekdayRate,
          saturdayPrice: updateRateDto.weekendRate,
          sundayPrice: updateRateDto.weekendRate,
          isActive: true,
        });
        
        const savedRate = await this.baseRateRepository.save(newRate);
        
        return {
          success: true,
          message: 'New rate created successfully',
          rate: savedRate,
        };
      }
    } catch (error) {
      this.logger.error(`Error updating rate: ${error.message}`, error.stack);
      throw error;
    }
  }

  /**
   * Delete specific rate by ID
   */
  async deleteRate(id: string, tenantId: string) {
    this.logger.log(`Deleting rate ${id} for tenant ${tenantId}`);
    
    try {
      const rate = await this.baseRateRepository.findOne({
        where: { id, tenantId },
      });
      
      if (!rate) {
        throw new Error(`Rate not found with ID: ${id}`);
      }
      
      await this.baseRateRepository.remove(rate);
      
      return {
        success: true,
        message: 'Rate deleted successfully',
      };
    } catch (error) {
      this.logger.error(`Error deleting rate: ${error.message}`, error.stack);
      throw error;
    }
  }

  /**
   * Get rates for specific room type
   */
  async getRatesByRoomType(roomTypeId: string, query: any) {
    this.logger.log(`Getting rates for room type ${roomTypeId}: ${JSON.stringify(query)}`);
    
    const { tenantId, hotelId, checkIn, checkOut } = query;
    
    const whereConditions: any = {
      tenantId,
      hotelId,
      roomTypeId,
      isActive: true,
    };
    
    if (checkIn && checkOut) {
      whereConditions.startDate = Between(new Date('1900-01-01'), new Date(checkOut));
      whereConditions.endDate = Between(new Date(checkIn), new Date('2100-12-31'));
    }
    
    const rates = await this.baseRateRepository.find({
      where: whereConditions,
      order: { startDate: 'ASC' },
    });
    
    return {
      roomTypeId,
      rates,
      total: rates.length,
    };
  }

  /**
   * Create multiple rates in bulk
   */
  async createBulkRates(bulkCreateDto: BulkCreateRatesRequest) {
    this.logger.log(`Creating bulk rates: ${JSON.stringify(bulkCreateDto)}`);
    
    if (!bulkCreateDto.rates || bulkCreateDto.rates.length === 0) {
      throw new Error('No rates provided for bulk creation');
    }
    
    try {
      const rates = bulkCreateDto.rates.map(rateDto => 
        this.baseRateRepository.create({
          tenantId: bulkCreateDto.tenantId,
          hotelId: bulkCreateDto.hotelId,
          roomTypeId: rateDto.roomTypeId,
          basePrice: rateDto.baseRate,
          startDate: new Date(rateDto.dateFrom),
          endDate: new Date(rateDto.dateTo),
          isActive: rateDto.status === 'ACTIVE',
        })
      );
      
      const savedRates = await this.baseRateRepository.save(rates);
      
      return {
        success: true,
        message: `${savedRates.length} rates created successfully`,
        rates: savedRates,
      };
    } catch (error) {
      this.logger.error(`Error creating bulk rates: ${error.message}`, error.stack);
      throw new Error(`Failed to create bulk rates: ${error.message}`);
    }
  }

  /**
   * Update multiple rates in bulk
   */
  async updateBulkRates(bulkUpdateDto: BulkRateDto) {
    this.logger.log(`Updating bulk rates: ${JSON.stringify(bulkUpdateDto)}`);
    
    if (!bulkUpdateDto.rateIds || bulkUpdateDto.rateIds.length === 0) {
      throw new Error('No rate IDs provided for bulk update');
    }
    
    try {
      const rates = await this.baseRateRepository.findByIds(bulkUpdateDto.rateIds);
      const filteredRates = rates.filter(rate => rate.tenantId === bulkUpdateDto.tenantId);
      
      if (filteredRates.length === 0) {
        throw new Error('No rates found for the provided IDs');
      }
      
      // Apply adjustments to each rate
      const updatedRates = filteredRates.map(rate => {
        let newBasePrice = rate.basePrice;
        
        if (bulkUpdateDto.adjustmentType && bulkUpdateDto.adjustmentValue !== undefined) {
          switch (bulkUpdateDto.adjustmentType) {
            case 'percentage':
              newBasePrice = rate.basePrice * (1 + bulkUpdateDto.adjustmentValue / 100);
              break;
            case 'amount':
              newBasePrice = rate.basePrice + bulkUpdateDto.adjustmentValue;
              break;
            case 'set':
              newBasePrice = bulkUpdateDto.adjustmentValue;
              break;
          }
        }
        
        return {
          ...rate,
          basePrice: Math.round(newBasePrice * 100) / 100,
          isActive: bulkUpdateDto.updateStatus ? bulkUpdateDto.updateStatus === 'ACTIVE' : rate.isActive,
        };
      });
      
      const savedRates = await this.baseRateRepository.save(updatedRates);
      
      return {
        success: true,
        message: `${savedRates.length} rates updated successfully`,
        rates: savedRates,
      };
    } catch (error) {
      this.logger.error(`Error updating bulk rates: ${error.message}`, error.stack);
      throw error;
    }
  }

  /**
   * Get active channel providers for hotel
   * This method queries channel-service for active providers
   */
  private async getActiveChannelProviders(tenantId: string, hotelId: string): Promise<any[]> {
    try {
      this.logger.log(`Fetching active channel providers for hotel ${hotelId}`);
      
      // Call channel-service to get active providers
      const response = await this.callChannelServiceNats('channel.providers.findAll', {
        tenantId,
        hotelId,
        isActive: true
      });
      
      if (response.success && Array.isArray(response.data)) {
        this.logger.log(`Found ${response.data.length} active channel providers`);
        return response.data;
      }
      
      this.logger.warn(`No active channel providers found for hotel ${hotelId}`);
      return [];
    } catch (error) {
      this.logger.error(`Failed to fetch channel providers: ${error.message}`, error.stack);
      return [];
    }
  }

  /**
   * Calculate number of hours for hourly bookings
   * Expects times in HH:00 format (on the hour only)
   * @param startTime Start time in HH:00 format
   * @param endTime End time in HH:00 format
   * @returns Number of hours
   */
  private calculateHours(startTime: string, endTime: string): number {
    if (!startTime || !endTime) {
      throw new Error('Start time and end time are required for hourly bookings');
    }

    const [startHour] = startTime.split(':').map(Number);
    const [endHour] = endTime.split(':').map(Number);

    // Handle overnight bookings (e.g., 8pm to 6am next day)
    if (endHour < startHour) {
      // Overnight booking: hours from startTime to midnight + hours from midnight to endTime
      return (24 - startHour) + endHour;
    }

    if (endHour === startHour) {
      throw new Error('End time must be different from start time');
    }

    return endHour - startHour;
  }

  /**
   * Call channel service via NATS
   */
  private async callChannelServiceNats(pattern: string, data: any): Promise<any> {
    try {
      this.logger.log(`Calling channel service via NATS: ${pattern}`);
      
      const response = await firstValueFrom(
        this.channelServiceClient.send(pattern, data)
      );
      
      this.logger.log(`Channel service response: ${JSON.stringify(response)}`);
      return response;
    } catch (error) {
      this.logger.error(`Failed to call channel service via NATS: ${error.message}`, error.stack);
      throw error;
    }
  }
}
