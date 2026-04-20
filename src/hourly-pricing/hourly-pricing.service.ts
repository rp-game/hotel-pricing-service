import { Injectable, Logger, BadRequestException, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { HourlyPricingRule, HourlyBlock } from '../database/entities/hourly-pricing-rule.entity';
import { HourlyPeakPeriod } from '../database/entities/hourly-peak-period.entity';
import {
  CreateHourlyPricingRuleDto,
  UpdateHourlyPricingRuleDto,
  CreatePeakPeriodDto,
  UpdatePeakPeriodDto,
} from '@hotel/contracts/pricing';
import { HourlyRateCalculationResponseDto } from './dto/hourly-rate-calculation-response.dto';
import { PricingAuditService } from '../common/pricing-audit.service';

interface HourlyRateCalculationParams {
  tenantId: string;
  hotelId: string;
  roomTypeId: string;
  checkIn: string; // YYYY-MM-DD format
  startTime: string; // HH:00 format
  endTime: string; // HH:00 format
  occupancyAdjustment?: number;
  seasonalAdjustment?: number;
  promotionDiscount?: number;
}

@Injectable()
export class HourlyPricingService {
  private readonly logger = new Logger(HourlyPricingService.name);

  constructor(
    @InjectRepository(HourlyPricingRule)
    private readonly hourlyPricingRuleRepository: Repository<HourlyPricingRule>,
    @InjectRepository(HourlyPeakPeriod)
    private readonly hourlyPeakPeriodRepository: Repository<HourlyPeakPeriod>,
    private readonly auditService: PricingAuditService,
  ) {}

  /**
   * Create a new hourly pricing rule for a room type
   */
  async create(
    tenantId: string,
    hotelId: string,
    dto: CreateHourlyPricingRuleDto,
    performedBy?: string,
    performedByName?: string,
  ): Promise<HourlyPricingRule> {
    const rule = this.hourlyPricingRuleRepository.create({
      tenantId,
      hotelId,
      roomTypeId: dto.roomTypeId,
      hourlyBlocks: dto.hourlyBlocks || [],
      minHours: dto.minHours,
      maxHours: dto.maxHours,
      pricingStrategy: dto.pricingStrategy,
      fallbackHourlyRate: dto.fallbackHourlyRate,
      enableDynamicAdjustments: dto.enableDynamicAdjustments || false,
      currency: dto.currency,
      validFrom: dto.validFrom ? new Date(dto.validFrom) : null,
      validTo: dto.validTo ? new Date(dto.validTo) : null,
      priority: dto.priority,
      description: dto.description,
      isActive: true,
    });

    const saved = await this.hourlyPricingRuleRepository.save(rule);

    await this.auditService.record({
      tenantId, hotelId,
      resourceType: 'hourly_pricing',
      resourceId: saved.id, resourceName: dto.roomTypeId,
      action: 'CREATED', newData: { ...saved },
      performedBy, performedByName,
    });

    return saved;
  }

  /**
   * Update an existing hourly pricing rule
   */
  async update(
    id: string,
    dto: UpdateHourlyPricingRuleDto,
    performedBy?: string,
    performedByName?: string,
  ): Promise<HourlyPricingRule> {
    const rule = await this.hourlyPricingRuleRepository.findOne({ where: { id } });
    if (!rule) {
      throw new NotFoundException(`Hourly pricing rule with ID ${id} not found`);
    }

    const previous = { ...rule };

    if (dto.hourlyBlocks !== undefined) rule.hourlyBlocks = dto.hourlyBlocks;
    if (dto.minHours !== undefined) rule.minHours = dto.minHours;
    if (dto.maxHours !== undefined) rule.maxHours = dto.maxHours;
    if (dto.pricingStrategy !== undefined) rule.pricingStrategy = dto.pricingStrategy;
    if (dto.fallbackHourlyRate !== undefined) rule.fallbackHourlyRate = dto.fallbackHourlyRate;
    if (dto.enableDynamicAdjustments !== undefined)
      rule.enableDynamicAdjustments = dto.enableDynamicAdjustments;
    if (dto.currency !== undefined) rule.currency = dto.currency;
    if (dto.validFrom !== undefined) rule.validFrom = dto.validFrom ? new Date(dto.validFrom) : null;
    if (dto.validTo !== undefined) rule.validTo = dto.validTo ? new Date(dto.validTo) : null;
    if (dto.priority !== undefined) rule.priority = dto.priority;
    if (dto.isActive !== undefined) rule.isActive = dto.isActive;
    if (dto.description !== undefined) rule.description = dto.description;

    const saved = await this.hourlyPricingRuleRepository.save(rule);

    await this.auditService.record({
      tenantId: rule.tenantId, hotelId: rule.hotelId,
      resourceType: 'hourly_pricing',
      resourceId: id, resourceName: rule.roomTypeId,
      action: 'UPDATED', previousData: previous, newData: { ...saved },
      performedBy, performedByName,
    });

    return saved;
  }

  /**
   * Find hourly pricing rule for a specific room type
   */
  async findOne(
    tenantId: string,
    hotelId: string,
    roomTypeId: string,
  ): Promise<HourlyPricingRule | null> {
    return this.hourlyPricingRuleRepository.findOne({
      where: { tenantId, hotelId, roomTypeId },
      relations: ['peakPeriods'],
    });
  }

  /**
   * Find all hourly pricing rules for a hotel
   */
  async findAll(tenantId: string, hotelId: string): Promise<HourlyPricingRule[]> {
    return this.hourlyPricingRuleRepository.find({
      where: { tenantId, hotelId },
      relations: ['peakPeriods'],
      order: { createdAt: 'DESC' },
    });
  }

  /**
   * Delete an hourly pricing rule
   */
  async delete(id: string, performedBy?: string, performedByName?: string): Promise<void> {
    const rule = await this.hourlyPricingRuleRepository.findOne({ where: { id } });
    if (!rule) {
      throw new NotFoundException(`Hourly pricing rule with ID ${id} not found`);
    }

    await this.hourlyPricingRuleRepository.delete(id);

    await this.auditService.record({
      tenantId: rule.tenantId, hotelId: rule.hotelId,
      resourceType: 'hourly_pricing',
      resourceId: id, resourceName: rule.roomTypeId,
      action: 'DELETED', previousData: { ...rule },
      performedBy, performedByName,
    });
  }

  /**
   * Add a peak period to an hourly pricing rule
   */
  async addPeakPeriod(
    ruleId: string,
    tenantId: string,
    hotelId: string,
    dto: CreatePeakPeriodDto,
    performedBy?: string,
    performedByName?: string,
  ): Promise<HourlyPeakPeriod> {
    const rule = await this.hourlyPricingRuleRepository.findOne({ where: { id: ruleId } });
    if (!rule) {
      throw new NotFoundException(`Hourly pricing rule with ID ${ruleId} not found`);
    }

    const period = this.hourlyPeakPeriodRepository.create({
      tenantId,
      hotelId,
      hourlyPricingRuleId: ruleId,
      periodName: dto.periodName,
      startTime: dto.startTime,
      endTime: dto.endTime,
      daysOfWeek: dto.daysOfWeek,
      adjustmentType: dto.adjustmentType,
      multiplier: dto.multiplier,
      fixedAdjustment: dto.fixedAdjustment,
      priority: dto.priority || 0,
      isActive: true,
    });

    const saved = await this.hourlyPeakPeriodRepository.save(period);

    await this.auditService.record({
      tenantId, hotelId,
      resourceType: 'hourly_pricing',
      resourceId: ruleId, resourceName: `${rule.roomTypeId} - peak: ${dto.periodName}`,
      action: 'CREATED', newData: { ...saved },
      performedBy, performedByName,
    });

    return saved;
  }

  /**
   * Update an existing peak period
   */
  async updatePeakPeriod(
    periodId: string,
    dto: UpdatePeakPeriodDto,
    performedBy?: string,
    performedByName?: string,
  ): Promise<HourlyPeakPeriod> {
    const period = await this.hourlyPeakPeriodRepository.findOne({ where: { id: periodId } });
    if (!period) {
      throw new NotFoundException(`Peak period with ID ${periodId} not found`);
    }

    const previous = { ...period };

    if (dto.periodName !== undefined) period.periodName = dto.periodName;
    if (dto.startTime !== undefined) period.startTime = dto.startTime;
    if (dto.endTime !== undefined) period.endTime = dto.endTime;
    if (dto.daysOfWeek !== undefined) period.daysOfWeek = dto.daysOfWeek;
    if (dto.adjustmentType !== undefined) period.adjustmentType = dto.adjustmentType;
    if (dto.multiplier !== undefined) period.multiplier = dto.multiplier;
    if (dto.fixedAdjustment !== undefined) period.fixedAdjustment = dto.fixedAdjustment;
    if (dto.isActive !== undefined) period.isActive = dto.isActive;
    if (dto.priority !== undefined) period.priority = dto.priority;

    const saved = await this.hourlyPeakPeriodRepository.save(period);

    await this.auditService.record({
      tenantId: period.tenantId, hotelId: period.hotelId,
      resourceType: 'hourly_pricing',
      resourceId: period.hourlyPricingRuleId, resourceName: `peak: ${period.periodName}`,
      action: 'UPDATED', previousData: previous, newData: { ...saved },
      performedBy, performedByName,
    });

    return saved;
  }

  /**
   * Delete a peak period
   */
  async deletePeakPeriod(periodId: string, performedBy?: string, performedByName?: string): Promise<void> {
    const period = await this.hourlyPeakPeriodRepository.findOne({ where: { id: periodId } });
    if (!period) {
      throw new NotFoundException(`Peak period with ID ${periodId} not found`);
    }

    await this.hourlyPeakPeriodRepository.delete(periodId);

    await this.auditService.record({
      tenantId: period.tenantId, hotelId: period.hotelId,
      resourceType: 'hourly_pricing',
      resourceId: period.hourlyPricingRuleId, resourceName: `peak: ${period.periodName}`,
      action: 'DELETED', previousData: { ...period },
      performedBy, performedByName,
    });
  }

  /**
   * Main calculation method: Calculate hourly rate with tiered blocks and peak adjustments
   */
  async calculateHourlyRate(
    params: HourlyRateCalculationParams,
  ): Promise<HourlyRateCalculationResponseDto> {
    const {
      tenantId,
      hotelId,
      roomTypeId,
      checkIn,
      startTime,
      endTime,
      occupancyAdjustment = 0,
      seasonalAdjustment = 0,
      promotionDiscount = 0,
    } = params;

    // Step 1: Find active pricing rule
    const rule = await this.findOne(tenantId, hotelId, roomTypeId);
    if (!rule || !rule.isActive) {
      throw new NotFoundException(
        `No active hourly pricing rule found for room type ${roomTypeId}`,
      );
    }

    // Check validity date range
    const checkInDate = new Date(checkIn);
    if (rule.validFrom && checkInDate < rule.validFrom) {
      throw new BadRequestException('Rule is not yet valid');
    }
    if (rule.validTo && checkInDate > rule.validTo) {
      throw new BadRequestException('Rule has expired');
    }

    // Step 2: Validate and calculate hours
    const hours = this.calculateHours(startTime, endTime);
    if (hours < rule.minHours) {
      throw new BadRequestException(
        `Minimum ${rule.minHours} hours required. You selected ${hours} hours.`,
      );
    }
    if (hours > rule.maxHours) {
      throw new BadRequestException(
        `Maximum ${rule.maxHours} hours allowed. You selected ${hours} hours. Please use overnight rate instead.`,
      );
    }

    // Step 3: Apply tiered block pricing
    const { baseAmount, blockBreakdown } = this.applyTieredBlocks(hours, rule);

    // Step 4: Find applicable peak periods
    const dayOfWeek = checkInDate.getDay();
    const applicablePeaks = rule.peakPeriods.filter((p) => p.isActive && p.daysOfWeek.includes(dayOfWeek));

    // Step 5: Apply peak/off-peak adjustments
    const peakAdjustment = this.calculatePeakAdjustment(
      baseAmount,
      hours,
      startTime,
      endTime,
      applicablePeaks,
    );

    // Step 6: Apply dynamic adjustments if enabled
    let dynamicAdjustments = { occupancy: 0, seasonal: 0, promotion: 0 };
    if (rule.enableDynamicAdjustments) {
      dynamicAdjustments = {
        occupancy: Math.round(baseAmount * (occupancyAdjustment / 100)),
        seasonal: Math.round(baseAmount * (seasonalAdjustment / 100)),
        promotion: Math.round(baseAmount * (promotionDiscount / 100)),
      };
    }

    // Step 7: Calculate total
    const totalRate = Math.round(
      baseAmount + peakAdjustment +
      dynamicAdjustments.occupancy +
      dynamicAdjustments.seasonal +
      dynamicAdjustments.promotion,
    );

    return {
      baseAmount: Math.round(baseAmount),
      peakAdjustment: Math.round(peakAdjustment),
      dynamicAdjustments,
      totalRate,
      breakdown: {
        blocks: blockBreakdown,
        peakPeriods: applicablePeaks.map((p) => ({
          name: p.periodName,
          multiplier: p.multiplier,
          adjustment: Math.round(
            baseAmount * ((p.multiplier - 1) * (this.calculateOverlapHours(startTime, endTime, p.startTime, p.endTime) / hours)),
          ),
        })),
        dynamicAdjustments,
        hours,
        currency: rule.currency,
      },
    };
  }

  /**
   * Calculate hours between start and end time (HH:00 format)
   */
  private calculateHours(startTime: string, endTime: string): number {
    const [startHour] = startTime.split(':').map(Number);
    const [endHour] = endTime.split(':').map(Number);

    // Handle overnight bookings (e.g., 8pm to 6am next day)
    if (endHour < startHour) {
      // Overnight booking: hours from startTime to midnight + hours from midnight to endTime
      return (24 - startHour) + endHour;
    }

    if (endHour === startHour) {
      throw new BadRequestException('End time must be different from start time');
    }

    return endHour - startHour;
  }

  /**
   * Apply tiered block pricing
   */
  private applyTieredBlocks(
    totalHours: number,
    rule: HourlyPricingRule,
  ): { baseAmount: number; blockBreakdown: any[] } {
    if (rule.pricingStrategy === 'FLAT') {
      // Simple flat hourly rate
      const baseAmount = totalHours * (rule.fallbackHourlyRate || 0);
      return {
        baseAmount,
        blockBreakdown: [
          {
            blockName: 'Flat Rate',
            hours: totalHours,
            ratePerHour: rule.fallbackHourlyRate,
            charge: baseAmount,
          },
        ],
      };
    }

    const sortedBlocks = (rule.hourlyBlocks || []).sort((a, b) => a.fromHour - b.fromHour);
    let baseAmount = 0;
    const blockBreakdown: any[] = [];

    for (const block of sortedBlocks) {
      if (totalHours < block.fromHour) break;

      const hoursInBlock = Math.min(totalHours - (block.fromHour - 1), block.toHour - block.fromHour + 1);
      if (hoursInBlock <= 0) continue;

      let blockCharge = 0;
      if (block.isFlat && block.flatAmount) {
        blockCharge = block.flatAmount;
      } else {
        blockCharge = hoursInBlock * block.ratePerHour;
      }

      baseAmount += blockCharge;
      blockBreakdown.push({
        blockName: block.blockName,
        hours: hoursInBlock,
        ratePerHour: block.ratePerHour,
        charge: blockCharge,
      });
    }

    // If no blocks matched, use fallback rate
    if (baseAmount === 0 && rule.fallbackHourlyRate) {
      baseAmount = totalHours * rule.fallbackHourlyRate;
      blockBreakdown.push({
        blockName: 'Fallback Rate',
        hours: totalHours,
        ratePerHour: rule.fallbackHourlyRate,
        charge: baseAmount,
      });
    }

    return { baseAmount, blockBreakdown };
  }

  /**
   * Calculate peak/off-peak adjustment based on time overlap
   */
  private calculatePeakAdjustment(
    baseAmount: number,
    totalHours: number,
    startTime: string,
    endTime: string,
    peakPeriods: HourlyPeakPeriod[],
  ): number {
    if (peakPeriods.length === 0) return 0;

    const sortedPeriods = peakPeriods.sort((a, b) => b.priority - a.priority);
    let totalAdjustment = 0;

    for (const period of sortedPeriods) {
      const overlapHours = this.calculateOverlapHours(startTime, endTime, period.startTime, period.endTime);
      if (overlapHours === 0) continue;

      const proportion = overlapHours / totalHours;
      let adjustment = 0;

      if (period.adjustmentType === 'PERCENTAGE') {
        adjustment = baseAmount * proportion * (period.multiplier - 1.0);
      } else {
        adjustment = (period.fixedAdjustment || 0) * proportion;
      }

      totalAdjustment += adjustment;
    }

    return totalAdjustment;
  }

  /**
   * Calculate overlap hours between booking time and period time
   */
  private calculateOverlapHours(
    bookingStart: string,
    bookingEnd: string,
    periodStart: string,
    periodEnd: string,
  ): number {
    const [bStartHour] = bookingStart.split(':').map(Number);
    const [bEndHour] = bookingEnd.split(':').map(Number);
    const [pStartHour] = periodStart.split(':').map(Number);
    const [pEndHour] = periodEnd.split(':').map(Number);

    const overlapStart = Math.max(bStartHour, pStartHour);
    const overlapEnd = Math.min(bEndHour, pEndHour);

    return Math.max(0, overlapEnd - overlapStart);
  }
}
