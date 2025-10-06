import { Injectable, Logger, NotFoundException, BadRequestException } from '@nestjs/common';
import { ExtraPersonChargesRepository } from './extra-person-charges.repository';
import { CreateExtraPersonChargeDto } from './dto/create-extra-person-charge.dto';
import { UpdateExtraPersonChargeDto } from './dto/update-extra-person-charge.dto';
import { ExtraPersonCharge } from '../database/entities/extra-person-charge.entity';

@Injectable()
export class ExtraPersonChargesService {
  private readonly logger = new Logger(ExtraPersonChargesService.name);

  constructor(private readonly repository: ExtraPersonChargesRepository) {}

  async findAll(tenantId: string, hotelId: string): Promise<ExtraPersonCharge[]> {
    return this.repository.findAllByHotel(tenantId, hotelId);
  }

  async findById(id: string, tenantId: string): Promise<ExtraPersonCharge> {
    const charge = await this.repository.findOne({ where: { id, tenantId } });

    if (!charge) {
      throw new NotFoundException(`Extra person charge with ID ${id} not found`);
    }

    return charge;
  }

  async findByRoomType(
    tenantId: string,
    hotelId: string,
    roomTypeId: string,
  ): Promise<ExtraPersonCharge | null> {
    return this.repository.findByRoomType(tenantId, hotelId, roomTypeId);
  }

  async create(dto: CreateExtraPersonChargeDto): Promise<ExtraPersonCharge> {
    this.logger.log(`Creating extra person charge for room type ${dto.roomTypeId}`);

    if (dto.maxOccupancy < dto.standardOccupancy) {
      throw new BadRequestException('Max occupancy must be >= standard occupancy');
    }

    const existing = await this.repository.findByRoomType(dto.tenantId, dto.hotelId, dto.roomTypeId);
    if (existing) {
      throw new BadRequestException('Extra person charge already exists for this room type');
    }

    const charge = this.repository.create({
      ...dto,
      childMaxAge: dto.childMaxAge ?? 12,
      currency: dto.currency ?? 'VND',
      isActive: dto.isActive ?? true,
    });

    return this.repository.save(charge);
  }

  async update(id: string, tenantId: string, dto: UpdateExtraPersonChargeDto): Promise<ExtraPersonCharge> {
    this.logger.log(`Updating extra person charge ${id}`);

    const charge = await this.findById(id, tenantId);

    if (dto.maxOccupancy && dto.standardOccupancy) {
      if (dto.maxOccupancy < dto.standardOccupancy) {
        throw new BadRequestException('Max occupancy must be >= standard occupancy');
      }
    }

    Object.assign(charge, dto);
    return this.repository.save(charge);
  }

  async delete(id: string, tenantId: string): Promise<void> {
    this.logger.log(`Deleting extra person charge ${id}`);

    const charge = await this.findById(id, tenantId);
    await this.repository.remove(charge);
  }
}
