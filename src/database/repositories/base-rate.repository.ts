import { Repository } from 'typeorm';
import { BaseRate } from '../entities/base-rate.entity';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';

@Injectable()
export class BaseRateRepository {
  constructor(
    @InjectRepository(BaseRate)
    private repository: Repository<BaseRate>,
  ) {}
  /**
   * Find base rates by hotel ID and room type ID
   * @param hotelId Hotel ID
   * @param roomTypeId Room type ID
   * @returns Base rates
   */
  async findByHotelAndRoomType(hotelId: string, roomTypeId: string): Promise<BaseRate[]> {
    return this.repository.find({
      where: {
        hotelId,
        roomTypeId,
        isActive: true,
      },
      order: {
        startDate: 'ASC',
      },
    });
  }

  /**
   * Find base rates for a specific date range
   * @param hotelId Hotel ID
   * @param roomTypeId Room type ID
   * @param startDate Start date
   * @param endDate End date
   * @returns Base rates
   */
  async findByDateRange(
    hotelId: string,
    roomTypeId: string,
    startDate: Date,
    endDate: Date,
  ): Promise<BaseRate[]> {
    return this.repository.createQueryBuilder('baseRate')
      .where('baseRate.hotelId = :hotelId', { hotelId })
      .andWhere('baseRate.roomTypeId = :roomTypeId', { roomTypeId })
      .andWhere('baseRate.isActive = :isActive', { isActive: true })
      .andWhere(
        '(baseRate.startDate <= :endDate AND baseRate.endDate >= :startDate)',
        { startDate, endDate },
      )
      .orderBy('baseRate.startDate', 'ASC')
      .getMany();
  }

  /**
   * Find base rate for a specific date
   * @param hotelId Hotel ID
   * @param roomTypeId Room type ID
   * @param date Date
   * @returns Base rate
   */
  async findByDate(
    hotelId: string,
    roomTypeId: string,
    date: Date,
  ): Promise<BaseRate> {
    return this.repository.createQueryBuilder('baseRate')
      .where('baseRate.hotelId = :hotelId', { hotelId })
      .andWhere('baseRate.roomTypeId = :roomTypeId', { roomTypeId })
      .andWhere('baseRate.isActive = :isActive', { isActive: true })
      .andWhere('baseRate.startDate <= :date', { date })
      .andWhere('baseRate.endDate >= :date', { date })
      .getOne();
  }

  /**
   * Find base rates by hotel ID
   * @param hotelId Hotel ID
   * @param roomTypeId Optional room type ID filter
   * @returns Base rates
   */
  async findByHotel(hotelId: string, roomTypeId?: string): Promise<BaseRate[]> {
    const whereClause: any = {
      hotelId,
      isActive: true,
    };

    if (roomTypeId) {
      whereClause.roomTypeId = roomTypeId;
    }

    return this.repository.find({
      where: whereClause,
      order: {
        roomTypeId: 'ASC',
        startDate: 'ASC',
      },
    });
  }
}
