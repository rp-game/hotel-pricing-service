import { Injectable, Logger, NotFoundException, BadRequestException } from '@nestjs/common';
import { LosDiscountsRepository } from './los-discounts.repository';
import { CreateLosDiscountDto } from './dto/create-los-discount.dto';
import { UpdateLosDiscountDto } from './dto/update-los-discount.dto';
import { LosDiscount } from '../database/entities/los-discount.entity';

const VALID_DISCOUNT_TYPES = ['PERCENTAGE', 'FIXED'];

@Injectable()
export class LosDiscountsService {
  private readonly logger = new Logger(LosDiscountsService.name);

  constructor(private readonly repository: LosDiscountsRepository) {}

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

  async create(dto: CreateLosDiscountDto): Promise<LosDiscount> {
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

    return this.repository.save(discount);
  }

  async update(id: string, tenantId: string, dto: UpdateLosDiscountDto): Promise<LosDiscount> {
    this.logger.log(`Updating LOS discount ${id}`);

    const discount = await this.findById(id, tenantId);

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

    return this.repository.save(discount);
  }

  async delete(id: string, tenantId: string): Promise<void> {
    this.logger.log(`Deleting LOS discount ${id}`);

    const discount = await this.findById(id, tenantId);
    await this.repository.remove(discount);
  }
}
