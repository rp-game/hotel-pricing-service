import { Injectable } from '@nestjs/common';
import { DataSource, Repository, IsNull } from 'typeorm';
import { LosDiscount } from '../database/entities/los-discount.entity';

@Injectable()
export class LosDiscountsRepository extends Repository<LosDiscount> {
  constructor(private dataSource: DataSource) {
    super(LosDiscount, dataSource.createEntityManager());
  }

  async findAllByHotel(tenantId: string, hotelId: string): Promise<LosDiscount[]> {
    return this.find({
      where: { tenantId, hotelId },
      order: { minNights: 'ASC' },
    });
  }

  async findByRoomType(
    tenantId: string,
    hotelId: string,
    roomTypeId: string,
  ): Promise<LosDiscount[]> {
    return this.find({
      where: [
        { tenantId, hotelId, roomTypeId, isActive: true },
        { tenantId, hotelId, roomTypeId: IsNull(), isActive: true }, // Hotel-wide discounts
      ],
      order: { minNights: 'ASC' },
    });
  }
}
