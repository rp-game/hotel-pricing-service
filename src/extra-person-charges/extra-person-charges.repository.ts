import { Injectable } from '@nestjs/common';
import { DataSource, Repository } from 'typeorm';
import { ExtraPersonCharge } from '../database/entities/extra-person-charge.entity';

@Injectable()
export class ExtraPersonChargesRepository extends Repository<ExtraPersonCharge> {
  constructor(private dataSource: DataSource) {
    super(ExtraPersonCharge, dataSource.createEntityManager());
  }

  async findByRoomType(
    tenantId: string,
    hotelId: string,
    roomTypeId: string,
  ): Promise<ExtraPersonCharge | null> {
    return this.findOne({
      where: { tenantId, hotelId, roomTypeId, isActive: true },
    });
  }

  async findAllByHotel(tenantId: string, hotelId: string): Promise<ExtraPersonCharge[]> {
    return this.find({
      where: { tenantId, hotelId },
      order: { roomTypeId: 'ASC' },
    });
  }
}
