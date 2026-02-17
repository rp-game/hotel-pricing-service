import { Injectable, Logger, NotFoundException, ConflictException } from '@nestjs/common';
import { DateSpecificRatesRepository } from './date-specific-rates.repository';
import { CreateSpecificDateRateRequest, BulkCreateSpecificDateRatesRequest } from '@hotel/contracts/pricing';
import { DateSpecificRate } from '../database/entities/date-specific-rate.entity';

@Injectable()
export class DateSpecificRatesService {
  private readonly logger = new Logger(DateSpecificRatesService.name);

  constructor(
    private readonly repository: DateSpecificRatesRepository,
  ) {}

  async findAll(tenantId: string, hotelId: string, roomTypeId?: string): Promise<DateSpecificRate[]> {
    this.logger.log(`Finding date-specific rates for hotel ${hotelId}, roomType: ${roomTypeId || 'all'}`);
    return this.repository.findAll(tenantId, hotelId, roomTypeId);
  }

  async findById(id: string, tenantId: string): Promise<DateSpecificRate> {
    this.logger.log(`Finding date-specific rate ${id}`);

    const dateRate = await this.repository.findById(id, tenantId);
    if (!dateRate) {
      throw new NotFoundException(`Date-specific rate with ID ${id} not found`);
    }

    return dateRate;
  }

  async findCalendar(
    tenantId: string,
    hotelId: string,
    roomTypeId: string,
    startDate: string,
    endDate: string,
  ): Promise<Record<string, DateSpecificRate>> {
    this.logger.log(`Loading calendar for room type ${roomTypeId} from ${startDate} to ${endDate}`);

    const start = new Date(startDate);
    const end = new Date(endDate);

    const rates = await this.repository.findByDateRange(tenantId, hotelId, roomTypeId, start, end);

    // Convert array to date-keyed object for easy lookup
    const calendar: Record<string, DateSpecificRate> = {};
    rates.forEach(rate => {
      const dateKey = rate.date.toISOString().split('T')[0];
      calendar[dateKey] = rate;
    });

    return calendar;
  }

  async create(dto: CreateSpecificDateRateRequest): Promise<DateSpecificRate> {
    this.logger.log(`Creating date-specific rate for ${dto.date}`);

    const date = new Date(dto.date);

    // Check if rate already exists for this date
    const existing = await this.repository.checkExisting(
      dto.tenantId,
      dto.hotelId,
      dto.roomTypeId,
      date,
    );

    if (existing) {
      throw new ConflictException(`Rate already exists for date ${dto.date}. Use update instead.`);
    }

    return this.repository.create({
      ...dto,
      date,
      currency: dto.currency || 'USD',
      isActive: dto.isActive ?? true,
    });
  }

  async bulkCreate(dto: BulkCreateSpecificDateRatesRequest): Promise<{ created: number; dates: string[] }> {
    this.logger.log(`Bulk creating ${dto.rates.length} date-specific rates`);

    const createdRates: DateSpecificRate[] = [];
    const createdDates: string[] = [];

    for (const rateEntry of dto.rates) {
      const date = new Date(rateEntry.date);

      // Check if already exists
      const existing = await this.repository.checkExisting(
        dto.tenantId,
        dto.hotelId,
        dto.roomTypeId,
        date,
      );

      if (!existing) {
        const created = await this.repository.create({
          tenantId: dto.tenantId,
          hotelId: dto.hotelId,
          roomTypeId: dto.roomTypeId,
          date,
          rate: rateEntry.rate,
          notes: rateEntry.notes,
          currency: dto.currency || 'USD',
          isActive: true,
        });

        createdRates.push(created);
        createdDates.push(rateEntry.date);
      } else {
        this.logger.warn(`Skipping duplicate date: ${rateEntry.date}`);
      }
    }

    return {
      created: createdRates.length,
      dates: createdDates,
    };
  }

  async update(id: string, tenantId: string, updateDto: { rate?: number; notes?: string; isActive?: boolean }): Promise<DateSpecificRate> {
    this.logger.log(`Updating date-specific rate ${id}`);

    await this.findById(id, tenantId); // Verify it exists

    const updated = await this.repository.update(id, tenantId, updateDto);
    if (!updated) {
      throw new NotFoundException(`Date-specific rate with ID ${id} not found`);
    }

    return updated;
  }

  async delete(id: string, tenantId: string): Promise<void> {
    this.logger.log(`Deleting date-specific rate ${id}`);

    const deleted = await this.repository.delete(id, tenantId);
    if (!deleted) {
      throw new NotFoundException(`Date-specific rate with ID ${id} not found`);
    }
  }
}
