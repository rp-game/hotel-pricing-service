import { Injectable, Logger, NotFoundException, Inject } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ClientProxy } from '@nestjs/microservices';
import { RoomTypeBaseRate } from '../database/entities/room-type-base-rate.entity';
import { UpsertRoomTypeBaseRateRequest } from '@hotel/contracts/pricing';
import { PricingAuditService } from '../common/pricing-audit.service';

@Injectable()
export class RoomTypeBaseRatesService {
  private readonly logger = new Logger(RoomTypeBaseRatesService.name);

  constructor(
    @InjectRepository(RoomTypeBaseRate)
    private readonly repository: Repository<RoomTypeBaseRate>,
    private readonly auditService: PricingAuditService,
    @Inject('PRICING_NATS') private readonly natsClient: ClientProxy,
  ) {}

  async findAll(tenantId: string, hotelId: string): Promise<RoomTypeBaseRate[]> {
    return this.repository.find({
      where: { tenantId, hotelId, isActive: true },
      order: { createdAt: 'DESC' },
    });
  }

  async findOne(tenantId: string, hotelId: string, roomTypeId: string): Promise<RoomTypeBaseRate> {
    const baseRate = await this.repository.findOne({
      where: { tenantId, hotelId, roomTypeId, isActive: true },
    });

    if (!baseRate) {
      throw new NotFoundException(`Base rate not found for room type ${roomTypeId}`);
    }

    return baseRate;
  }

  async upsert(dto: UpsertRoomTypeBaseRateRequest): Promise<RoomTypeBaseRate> {
    const { tenantId, hotelId, roomTypeId, performedBy, performedByName } = dto;
    this.logger.log(`Upserting base rate for room type ${roomTypeId}`);

    const existing = await this.repository.findOne({
      where: { tenantId, hotelId, roomTypeId },
    });

    let saved: RoomTypeBaseRate;
    let action: string;

    if (existing) {
      const previous = { ...existing };
      existing.baseRate = dto.baseRate;
      existing.currency = dto.currency || existing.currency;
      existing.isActive = dto.isActive !== undefined ? dto.isActive : existing.isActive;
      if (dto.hourlyRate !== undefined) existing.hourlyRate = dto.hourlyRate;
      if (dto.weekdayRate !== undefined) existing.weekdayRate = dto.weekdayRate;
      if (dto.weekendRate !== undefined) existing.weekendRate = dto.weekendRate;
      if (dto.useWeekdayWeekend !== undefined) existing.useWeekdayWeekend = dto.useWeekdayWeekend;

      saved = await this.repository.save(existing);
      action = 'UPDATED';

      await this.auditService.record({
        tenantId, hotelId,
        resourceType: 'base_rate',
        resourceId: saved.id,
        resourceName: roomTypeId,
        action,
        previousData: previous,
        newData: { ...saved },
        performedBy, performedByName,
      });
    } else {
      const newRate = this.repository.create({
        tenantId, hotelId, roomTypeId,
        baseRate: dto.baseRate,
        hourlyRate: dto.hourlyRate,
        weekdayRate: dto.weekdayRate,
        weekendRate: dto.weekendRate,
        useWeekdayWeekend: dto.useWeekdayWeekend ?? false,
        currency: dto.currency || 'VND',
        isActive: dto.isActive !== undefined ? dto.isActive : true,
      });

      saved = await this.repository.save(newRate);
      action = 'CREATED';

      await this.auditService.record({
        tenantId, hotelId,
        resourceType: 'base_rate',
        resourceId: saved.id,
        resourceName: roomTypeId,
        action,
        newData: { ...saved },
        performedBy, performedByName,
      });
    }

    this.natsClient.emit('pricing.room-type-base-rate.updated', {
      tenantId: saved.tenantId,
      hotelId: saved.hotelId,
      roomTypeId: saved.roomTypeId,
      baseRate: saved.baseRate,
    });

    return saved;
  }

  async remove(tenantId: string, hotelId: string, roomTypeId: string, performedBy?: string, performedByName?: string): Promise<void> {
    this.logger.log(`Removing base rate for room type ${roomTypeId}`);

    const baseRate = await this.findOne(tenantId, hotelId, roomTypeId);
    const previous = { ...baseRate };
    baseRate.isActive = false;
    await this.repository.save(baseRate);

    await this.auditService.record({
      tenantId, hotelId,
      resourceType: 'base_rate',
      resourceId: baseRate.id,
      resourceName: roomTypeId,
      action: 'DELETED',
      previousData: previous,
      performedBy, performedByName,
    });
  }

  async bulkUpsert(
    tenantId: string,
    hotelId: string,
    rates: Array<{ roomTypeId: string; baseRate: number; currency?: string }>,
    performedBy?: string,
    performedByName?: string,
  ): Promise<RoomTypeBaseRate[]> {
    this.logger.log(`Bulk upserting ${rates.length} base rates`);

    const results: RoomTypeBaseRate[] = [];
    for (const rate of rates) {
      const result = await this.upsert({
        tenantId, hotelId,
        roomTypeId: rate.roomTypeId,
        baseRate: rate.baseRate,
        currency: rate.currency,
        performedBy, performedByName,
      } as UpsertRoomTypeBaseRateRequest);
      results.push(result);
    }
    return results;
  }
}
