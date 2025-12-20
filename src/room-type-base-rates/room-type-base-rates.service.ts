import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { RoomTypeBaseRate } from '../database/entities/room-type-base-rate.entity';
import { CreateRoomTypeBaseRateDto } from './dto/create-room-type-base-rate.dto';
import { UpdateRoomTypeBaseRateDto } from './dto/update-room-type-base-rate.dto';

/**
 * RoomTypeBaseRatesService
 *
 * Simple CRUD service for room type base rates (Layer 1 - Foundation)
 * Manages one base rate per room type for simple pricing
 */
@Injectable()
export class RoomTypeBaseRatesService {
  private readonly logger = new Logger(RoomTypeBaseRatesService.name);

  constructor(
    @InjectRepository(RoomTypeBaseRate)
    private readonly repository: Repository<RoomTypeBaseRate>,
  ) {}

  /**
   * Get all room type base rates for a hotel
   */
  async findAll(tenantId: string, hotelId: string): Promise<RoomTypeBaseRate[]> {
    this.logger.log(`Finding all room type base rates for hotel ${hotelId}`);

    return this.repository.find({
      where: {
        tenantId,
        hotelId,
        isActive: true,
      },
      order: {
        createdAt: 'DESC',
      },
    });
  }

  /**
   * Get base rate for a specific room type
   */
  async findOne(tenantId: string, hotelId: string, roomTypeId: string): Promise<RoomTypeBaseRate> {
    this.logger.log(`Finding base rate for room type ${roomTypeId}`);

    const baseRate = await this.repository.findOne({
      where: {
        tenantId,
        hotelId,
        roomTypeId,
        isActive: true,
      },
    });

    if (!baseRate) {
      throw new NotFoundException(`Base rate not found for room type ${roomTypeId}`);
    }

    return baseRate;
  }

  /**
   * Create or update base rate for a room type
   */
  async upsert(
    tenantId: string,
    hotelId: string,
    roomTypeId: string,
    dto: CreateRoomTypeBaseRateDto | UpdateRoomTypeBaseRateDto,
  ): Promise<RoomTypeBaseRate> {
    this.logger.log(`Upserting base rate for room type ${roomTypeId}`);

    // Check if base rate already exists
    const existing = await this.repository.findOne({
      where: {
        tenantId,
        hotelId,
        roomTypeId,
      },
    });

    if (existing) {
      // Update existing
      existing.baseRate = dto.baseRate;
      existing.currency = dto.currency || existing.currency;
      existing.isActive = dto.isActive !== undefined ? dto.isActive : existing.isActive;

      // Update hourly rate if provided
      if ('hourlyRate' in dto && dto.hourlyRate !== undefined) {
        existing.hourlyRate = dto.hourlyRate;
      }

      // Update weekday/weekend rates if provided
      if ('weekdayRate' in dto && dto.weekdayRate !== undefined) {
        existing.weekdayRate = dto.weekdayRate;
      }
      if ('weekendRate' in dto && dto.weekendRate !== undefined) {
        existing.weekendRate = dto.weekendRate;
      }
      if ('useWeekdayWeekend' in dto && dto.useWeekdayWeekend !== undefined) {
        existing.useWeekdayWeekend = dto.useWeekdayWeekend;
      }

      return this.repository.save(existing);
    } else {
      // Create new
      const newRate = this.repository.create({
        tenantId,
        hotelId,
        roomTypeId,
        baseRate: dto.baseRate,
        hourlyRate: ('hourlyRate' in dto) ? dto.hourlyRate : undefined,
        weekdayRate: ('weekdayRate' in dto) ? dto.weekdayRate : undefined,
        weekendRate: ('weekendRate' in dto) ? dto.weekendRate : undefined,
        useWeekdayWeekend: ('useWeekdayWeekend' in dto) ? dto.useWeekdayWeekend : false,
        currency: dto.currency || 'VND',
        isActive: dto.isActive !== undefined ? dto.isActive : true,
      });

      return this.repository.save(newRate);
    }
  }

  /**
   * Delete base rate for a room type (soft delete by setting isActive = false)
   */
  async remove(tenantId: string, hotelId: string, roomTypeId: string): Promise<void> {
    this.logger.log(`Removing base rate for room type ${roomTypeId}`);

    const baseRate = await this.findOne(tenantId, hotelId, roomTypeId);
    baseRate.isActive = false;

    await this.repository.save(baseRate);
  }

  /**
   * Bulk upsert base rates for multiple room types
   */
  async bulkUpsert(
    tenantId: string,
    hotelId: string,
    rates: Array<{ roomTypeId: string; baseRate: number; currency?: string }>,
  ): Promise<RoomTypeBaseRate[]> {
    this.logger.log(`Bulk upserting ${rates.length} base rates`);

    const results: RoomTypeBaseRate[] = [];

    for (const rate of rates) {
      const result = await this.upsert(tenantId, hotelId, rate.roomTypeId, rate);
      results.push(result);
    }

    return results;
  }
}
