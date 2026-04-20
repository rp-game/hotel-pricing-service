import { Injectable, Logger, NotFoundException, BadRequestException } from '@nestjs/common';
import { LosDiscountsRepository } from './los-discounts.repository';
import { CreateLosDiscountRequest, UpdateLosDiscountRequest } from '@hotel/contracts/pricing/nats';
import { LosDiscount } from '../database/entities/los-discount.entity';
import { PricingAuditService } from '../common/pricing-audit.service';

const VALID_DISCOUNT_TYPES = ['PERCENTAGE', 'FIXED'];

@Injectable()
export class LosDiscountsService {
  private readonly logger = new Logger(LosDiscountsService.name);

  constructor(
    private readonly repository: LosDiscountsRepository,
    private readonly auditService: PricingAuditService,
  ) {}

  async findAll(tenantId: string, hotelId: string, roomTypeId?: string): Promise<LosDiscount[]> {
    if (roomTypeId) {
      return this.repository.findByRoomType(tenantId, hotelId, roomTypeId);
    }
    return this.repository.findAllByHotel(tenantId, hotelId);
  }

  async findById(id: string, tenantId: string): Promise<LosDiscount> {
    const discount = await this.repository.findOne({ where: { id, tenantId } });

    if (!discount) {
      throw new NotFoundException(`LOS discount with ID ${id} not found`);
    }

    return discount;
  }

  async create(dto: CreateLosDiscountRequest): Promise<LosDiscount> {
    this.logger.log(`Creating LOS discount: ${dto.minNights} nights`);

    if (!VALID_DISCOUNT_TYPES.includes(dto.discountType.toUpperCase())) {
      throw new BadRequestException(
        `Invalid discount type. Valid types: ${VALID_DISCOUNT_TYPES.join(', ')}`,
      );
    }

    if (dto.maxNights && dto.maxNights < dto.minNights) {
      throw new BadRequestException('maxNights must be >= minNights');
    }

    if (dto.discountType.toUpperCase() === 'PERCENTAGE' && dto.discountValue > 100) {
      throw new BadRequestException('Percentage discount cannot exceed 100%');
    }

    const discount = this.repository.create({
      ...dto,
      discountType: dto.discountType.toUpperCase(),
      currency: dto.currency ?? 'VND',
      isActive: dto.isActive ?? true,
    });

    const saved = await this.repository.save(discount);

    await this.auditService.record({
      tenantId: dto.tenantId, hotelId: dto.hotelId,
      resourceType: 'los_discount',
      resourceId: saved.id, resourceName: `${dto.minNights}+ nights`,
      action: 'CREATED', newData: { ...saved },
      performedBy: dto.performedBy, performedByName: dto.performedByName,
    });

    return saved;
  }

  async update(
    id: string,
    tenantId: string,
    dto: Partial<UpdateLosDiscountRequest>,
    performedBy?: string,
    performedByName?: string,
  ): Promise<LosDiscount> {
    this.logger.log(`Updating LOS discount ${id}`);

    const discount = await this.findById(id, tenantId);
    const previous = { ...discount };

    if (dto.discountType && !VALID_DISCOUNT_TYPES.includes(dto.discountType.toUpperCase())) {
      throw new BadRequestException(
        `Invalid discount type. Valid types: ${VALID_DISCOUNT_TYPES.join(', ')}`,
      );
    }

    if (dto.maxNights && dto.minNights) {
      if (dto.maxNights < dto.minNights) {
        throw new BadRequestException('maxNights must be >= minNights');
      }
    }

    if (dto.discountType?.toUpperCase() === 'PERCENTAGE' && dto.discountValue && dto.discountValue > 100) {
      throw new BadRequestException('Percentage discount cannot exceed 100%');
    }

    Object.assign(discount, dto);
    if (dto.discountType) {
      discount.discountType = dto.discountType.toUpperCase();
    }

    const saved = await this.repository.save(discount);

    await this.auditService.record({
      tenantId, hotelId: discount.hotelId,
      resourceType: 'los_discount',
      resourceId: id, resourceName: `${discount.minNights}+ nights`,
      action: 'UPDATED', previousData: previous, newData: { ...saved },
      performedBy, performedByName,
    });

    return saved;
  }

  async delete(id: string, tenantId: string, performedBy?: string, performedByName?: string): Promise<void> {
    this.logger.log(`Deleting LOS discount ${id}`);

    const discount = await this.findById(id, tenantId);
    await this.repository.remove(discount);

    await this.auditService.record({
      tenantId, hotelId: discount.hotelId,
      resourceType: 'los_discount',
      resourceId: id, resourceName: `${discount.minNights}+ nights`,
      action: 'DELETED', previousData: { ...discount },
      performedBy, performedByName,
    });
  }
}
