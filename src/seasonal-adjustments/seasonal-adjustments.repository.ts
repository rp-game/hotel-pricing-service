import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Between, LessThanOrEqual, MoreThanOrEqual } from 'typeorm';
import { SeasonalRate } from '../database/entities/seasonal-rate.entity';

@Injectable()
export class SeasonalAdjustmentsRepository {
  constructor(
    @InjectRepository(SeasonalRate)
    private readonly repository: Repository<SeasonalRate>,
  ) {}

  async findAll(tenantId: string, hotelId: string, roomTypeId?: string): Promise<SeasonalRate[]> {
    const query = this.repository
      .createQueryBuilder('seasonal')
      .where('seasonal.tenantId = :tenantId', { tenantId })
      .andWhere('seasonal.hotelId = :hotelId', { hotelId });

    if (roomTypeId) {
      query.andWhere('seasonal.roomTypeId = :roomTypeId', { roomTypeId });
    }

    return query
      .orderBy('seasonal.startDate', 'DESC')
      .getMany();
  }

  async findById(id: string, tenantId: string): Promise<SeasonalRate | null> {
    return this.repository.findOne({
      where: { id, tenantId },
    });
  }

  async findByRoomTypeAndDate(
    tenantId: string,
    hotelId: string,
    roomTypeId: string,
    date: Date,
  ): Promise<SeasonalRate[]> {
    return this.repository.find({
      where: {
        tenantId,
        hotelId,
        roomTypeId,
        startDate: LessThanOrEqual(date),
        endDate: MoreThanOrEqual(date),
        isActive: true,
      },
      order: {
        createdAt: 'DESC',
      },
    });
  }

  async create(data: Partial<SeasonalRate>): Promise<SeasonalRate> {
    const seasonal = this.repository.create(data);
    return this.repository.save(seasonal);
  }

  async update(id: string, tenantId: string, data: Partial<SeasonalRate>): Promise<SeasonalRate | null> {
    await this.repository.update({ id, tenantId }, data);
    return this.findById(id, tenantId);
  }

  async delete(id: string, tenantId: string): Promise<boolean> {
    const result = await this.repository.delete({ id, tenantId });
    return (result.affected ?? 0) > 0;
  }

  async checkOverlap(
    tenantId: string,
    hotelId: string,
    roomTypeId: string,
    startDate: Date,
    endDate: Date,
    excludeId?: string,
  ): Promise<SeasonalRate[]> {
    const query = this.repository
      .createQueryBuilder('seasonal')
      .where('seasonal.tenantId = :tenantId', { tenantId })
      .andWhere('seasonal.hotelId = :hotelId', { hotelId })
      .andWhere('seasonal.roomTypeId = :roomTypeId', { roomTypeId })
      .andWhere('seasonal.isActive = :isActive', { isActive: true })
      .andWhere(
        '(seasonal.startDate <= :endDate AND seasonal.endDate >= :startDate)',
        { startDate, endDate },
      );

    if (excludeId) {
      query.andWhere('seasonal.id != :excludeId', { excludeId });
    }

    return query.getMany();
  }
}
