import { Injectable, Logger, NotFoundException, BadRequestException } from '@nestjs/common';
import { SeasonalAdjustmentsRepository } from './seasonal-adjustments.repository';
import { CreateSeasonalAdjustmentRequest, UpdateSeasonalAdjustmentDto } from '@hotel/contracts/pricing';
import { SeasonalRate } from '../database/entities/seasonal-rate.entity';
import { RateAdjustmentType } from '../common/enums/rate-adjustment-type.enum';
import { PricingAuditService } from '../common/pricing-audit.service';

@Injectable()
export class SeasonalAdjustmentsService {
  private readonly logger = new Logger(SeasonalAdjustmentsService.name);

  constructor(
    private readonly repository: SeasonalAdjustmentsRepository,
    private readonly auditService: PricingAuditService,
  ) {}

  async findAll(tenantId: string, hotelId: string, roomTypeId?: string): Promise<SeasonalRate[]> {
    this.logger.log(`Finding seasonal adjustments for hotel ${hotelId}, roomType: ${roomTypeId || 'all'}`);
    return this.repository.findAll(tenantId, hotelId, roomTypeId);
  }

  async findById(id: string, tenantId: string): Promise<SeasonalRate> {
    this.logger.log(`Finding seasonal adjustment ${id}`);

    const seasonal = await this.repository.findById(id, tenantId);
    if (!seasonal) {
      throw new NotFoundException(`Seasonal adjustment with ID ${id} not found`);
    }

    return seasonal;
  }

  async create(dto: CreateSeasonalAdjustmentRequest): Promise<SeasonalRate> {
    this.logger.log(`Creating seasonal adjustment for room type ${dto.roomTypeId}`);

    const startDate = new Date(dto.startDate);
    const endDate = new Date(dto.endDate);

    if (endDate <= startDate) {
      throw new BadRequestException('End date must be after start date');
    }

    const overlapping = await this.repository.checkOverlap(
      dto.tenantId,
      dto.hotelId,
      dto.roomTypeId,
      startDate,
      endDate,
    );

    if (overlapping.length > 0) {
      this.logger.warn(`Overlapping seasonal adjustments found for room type ${dto.roomTypeId}`);
    }

    const saved = await this.repository.create({
      ...dto,
      adjustmentType: dto.adjustmentType as RateAdjustmentType,
      startDate,
      endDate,
      isActive: dto.isActive ?? true,
    });

    await this.auditService.record({
      tenantId: dto.tenantId, hotelId: dto.hotelId,
      resourceType: 'seasonal_adjustment',
      resourceId: saved.id, resourceName: dto.seasonName,
      action: 'CREATED', newData: { ...saved },
      performedBy: dto.performedBy, performedByName: dto.performedByName,
    });

    return saved;
  }

  async update(
    id: string,
    tenantId: string,
    dto: UpdateSeasonalAdjustmentDto,
    performedBy?: string,
    performedByName?: string,
  ): Promise<SeasonalRate> {
    this.logger.log(`Updating seasonal adjustment ${id}`);

    const existing = await this.findById(id, tenantId);
    const previous = { ...existing };

    if (dto.startDate && dto.endDate) {
      const startDate = new Date(dto.startDate);
      const endDate = new Date(dto.endDate);

      if (endDate <= startDate) {
        throw new BadRequestException('End date must be after start date');
      }

      const overlapping = await this.repository.checkOverlap(
        existing.tenantId,
        existing.hotelId,
        existing.roomTypeId,
        startDate,
        endDate,
        id,
      );

      if (overlapping.length > 0) {
        this.logger.warn(`Overlapping seasonal adjustments found`);
      }
    }

    const updateData: Partial<SeasonalRate> = {};

    if (dto.seasonName !== undefined) updateData.seasonName = dto.seasonName;
    if (dto.adjustmentType !== undefined) updateData.adjustmentType = dto.adjustmentType as RateAdjustmentType;
    if (dto.adjustmentValue !== undefined) updateData.adjustmentValue = dto.adjustmentValue;
    if (dto.description !== undefined) updateData.description = dto.description;
    if (dto.isActive !== undefined) updateData.isActive = dto.isActive;
    if (dto.startDate) updateData.startDate = new Date(dto.startDate);
    if (dto.endDate) updateData.endDate = new Date(dto.endDate);

    const updated = await this.repository.update(id, tenantId, updateData);
    if (!updated) {
      throw new NotFoundException(`Seasonal adjustment with ID ${id} not found`);
    }

    await this.auditService.record({
      tenantId, hotelId: existing.hotelId,
      resourceType: 'seasonal_adjustment',
      resourceId: id, resourceName: existing.seasonName,
      action: 'UPDATED', previousData: previous, newData: { ...updated },
      performedBy, performedByName,
    });

    return updated;
  }

  async delete(id: string, tenantId: string, performedBy?: string, performedByName?: string): Promise<void> {
    this.logger.log(`Deleting seasonal adjustment ${id}`);

    const existing = await this.findById(id, tenantId);
    const deleted = await this.repository.delete(id, tenantId);
    if (!deleted) {
      throw new NotFoundException(`Seasonal adjustment with ID ${id} not found`);
    }

    await this.auditService.record({
      tenantId, hotelId: existing.hotelId,
      resourceType: 'seasonal_adjustment',
      resourceId: id, resourceName: existing.seasonName,
      action: 'DELETED', previousData: { ...existing },
      performedBy, performedByName,
    });
  }

  async findApplicableSeasons(
    tenantId: string,
    hotelId: string,
    roomTypeId: string,
    date: Date,
  ): Promise<SeasonalRate[]> {
    this.logger.log(`Finding applicable seasons for room type ${roomTypeId} on ${date.toISOString()}`);
    return this.repository.findByRoomTypeAndDate(tenantId, hotelId, roomTypeId, date);
  }
}
