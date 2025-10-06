import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Between } from 'typeorm';
import { DateSpecificRate } from '../database/entities/date-specific-rate.entity';

@Injectable()
export class DateSpecificRatesRepository {
  constructor(
    @InjectRepository(DateSpecificRate)
    private readonly repository: Repository<DateSpecificRate>,
  ) {}

  async findAll(tenantId: string, hotelId: string, roomTypeId?: string): Promise<DateSpecificRate[]> {
    const query = this.repository
      .createQueryBuilder('dateRate')
      .where('dateRate.tenantId = :tenantId', { tenantId })
      .andWhere('dateRate.hotelId = :hotelId', { hotelId });

    if (roomTypeId) {
      query.andWhere('dateRate.roomTypeId = :roomTypeId', { roomTypeId });
    }

    return query
      .orderBy('dateRate.date', 'ASC')
      .getMany();
  }

  async findById(id: string, tenantId: string): Promise<DateSpecificRate | null> {
    return this.repository.findOne({
      where: { id, tenantId },
    });
  }

  async findByDateRange(
    tenantId: string,
    hotelId: string,
    roomTypeId: string,
    startDate: Date,
    endDate: Date,
  ): Promise<DateSpecificRate[]> {
    return this.repository.find({
      where: {
        tenantId,
        hotelId,
        roomTypeId,
        date: Between(startDate, endDate),
        isActive: true,
      },
      order: {
        date: 'ASC',
      },
    });
  }

  async findByDate(
    tenantId: string,
    hotelId: string,
    roomTypeId: string,
    date: Date,
  ): Promise<DateSpecificRate | null> {
    return this.repository.findOne({
      where: {
        tenantId,
        hotelId,
        roomTypeId,
        date,
        isActive: true,
      },
    });
  }

  async create(data: Partial<DateSpecificRate>): Promise<DateSpecificRate> {
    const dateRate = this.repository.create(data);
    return this.repository.save(dateRate);
  }

  async bulkCreate(rates: Partial<DateSpecificRate>[]): Promise<DateSpecificRate[]> {
    const dateRates = this.repository.create(rates);
    return this.repository.save(dateRates);
  }

  async update(id: string, tenantId: string, data: Partial<DateSpecificRate>): Promise<DateSpecificRate | null> {
    await this.repository.update({ id, tenantId }, data);
    return this.findById(id, tenantId);
  }

  async delete(id: string, tenantId: string): Promise<boolean> {
    const result = await this.repository.delete({ id, tenantId });
    return (result.affected ?? 0) > 0;
  }

  async checkExisting(
    tenantId: string,
    hotelId: string,
    roomTypeId: string,
    date: Date,
  ): Promise<DateSpecificRate | null> {
    return this.repository.findOne({
      where: {
        tenantId,
        hotelId,
        roomTypeId,
        date,
      },
    });
  }
}
