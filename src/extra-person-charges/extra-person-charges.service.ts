import { Injectable, Logger, NotFoundException, BadRequestException } from '@nestjs/common';
import { ExtraPersonChargesRepository } from './extra-person-charges.repository';
import { CreateExtraPersonChargeRequest, UpdateExtraPersonChargeRequest } from '@hotel/contracts/pricing';
import { ExtraPersonCharge } from '../database/entities/extra-person-charge.entity';
import { PricingAuditService } from '../common/pricing-audit.service';

@Injectable()
export class ExtraPersonChargesService {
  private readonly logger = new Logger(ExtraPersonChargesService.name);

  constructor(
    private readonly repository: ExtraPersonChargesRepository,
    private readonly auditService: PricingAuditService,
  ) {}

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

  async create(dto: CreateExtraPersonChargeRequest): Promise<ExtraPersonCharge> {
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

    const saved = await this.repository.save(charge);

    await this.auditService.record({
      tenantId: dto.tenantId, hotelId: dto.hotelId,
      resourceType: 'extra_person_charge',
      resourceId: saved.id, resourceName: dto.roomTypeId,
      action: 'CREATED', newData: { ...saved },
      performedBy: dto.performedBy, performedByName: dto.performedByName,
    });

    return saved;
  }

  async update(id: string, tenantId: string, dto: UpdateExtraPersonChargeRequest): Promise<ExtraPersonCharge> {
    this.logger.log(`Updating extra person charge ${id}`);

    const charge = await this.findById(id, tenantId);
    const previous = { ...charge };

    if (dto.maxOccupancy && dto.standardOccupancy) {
      if (dto.maxOccupancy < dto.standardOccupancy) {
        throw new BadRequestException('Max occupancy must be >= standard occupancy');
      }
    }

    Object.assign(charge, dto);
    const saved = await this.repository.save(charge);

    await this.auditService.record({
      tenantId, hotelId: charge.hotelId,
      resourceType: 'extra_person_charge',
      resourceId: id, resourceName: charge.roomTypeId,
      action: 'UPDATED', previousData: previous, newData: { ...saved },
      performedBy: dto.performedBy, performedByName: dto.performedByName,
    });

    return saved;
  }

  async delete(id: string, tenantId: string, performedBy?: string, performedByName?: string): Promise<void> {
    this.logger.log(`Deleting extra person charge ${id}`);

    const charge = await this.findById(id, tenantId);
    await this.repository.remove(charge);

    await this.auditService.record({
      tenantId, hotelId: charge.hotelId,
      resourceType: 'extra_person_charge',
      resourceId: id, resourceName: charge.roomTypeId,
      action: 'DELETED', previousData: { ...charge },
      performedBy, performedByName,
    });
  }
}
