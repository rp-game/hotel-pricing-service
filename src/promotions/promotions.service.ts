import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Between, MoreThanOrEqual, LessThanOrEqual } from 'typeorm';
import { GetPromotionsDto } from './dto/get-promotions.dto';
import { CreatePromotionDto } from './dto/create-promotion.dto';
import { ValidatePromotionDto } from './dto/validate-promotion.dto';
import { RateAdjustmentType } from 'src/common/enums/rate-adjustment-type.enum';
import { Promotion } from '../database/entities/promotion.entity';

@Injectable()
export class PromotionsService {
  private readonly logger = new Logger(PromotionsService.name);

  constructor(
    @InjectRepository(Promotion)
    private readonly promotionRepository: Repository<Promotion>,
  ) {}

  /**
   * Get available promotions based on criteria
   */
  async getPromotions(getPromotionsDto: GetPromotionsDto) {
    this.logger.log(`Getting promotions with criteria: ${JSON.stringify(getPromotionsDto)}`);
    
    const whereConditions: any = {
      tenantId: getPromotionsDto.tenantId,
      hotelId: getPromotionsDto.hotelId,
      isActive: true,
    };

    // Filter by date range if provided
    if (getPromotionsDto.checkIn) {
      const checkInDate = new Date(getPromotionsDto.checkIn);
      whereConditions.startDate = LessThanOrEqual(checkInDate);
      whereConditions.endDate = MoreThanOrEqual(checkInDate);
    }

    const promotions = await this.promotionRepository.find({
      where: whereConditions,
      order: { startDate: 'DESC', discountValue: 'DESC' },
    });

    // Ensure promotions is an array
    const promotionsArray = Array.isArray(promotions) ? promotions : [];

    // Filter by room type if specified
    let filteredPromotions = promotionsArray;
    if (getPromotionsDto.roomTypeId) {
      filteredPromotions = promotionsArray.filter(promo => 
        !promo.applicableRoomTypes || 
        promo.applicableRoomTypes.length === 0 || 
        promo.applicableRoomTypes.includes(getPromotionsDto.roomTypeId)
      );
    }

    return {
      tenantId: getPromotionsDto.tenantId,
      hotelId: getPromotionsDto.hotelId,
      promotions: filteredPromotions.map(promo => ({
        id: promo.id,
        code: promo.code,
        name: promo.name,
        description: promo.description,
        discountType: promo.discountType,
        discountValue: Number(promo.discountValue),
        validFrom: promo.startDate instanceof Date ? promo.startDate.toISOString().split('T')[0] : promo.startDate,
        validTo: promo.endDate instanceof Date ? promo.endDate.toISOString().split('T')[0] : promo.endDate,
        minStay: promo.minimumStay,
        maxStay: promo.maximumStay,
        advanceBookingDays: promo.minimumAdvanceBookingDays,
        roomTypeIds: promo.applicableRoomTypes,
        maxUses: promo.usageLimit,
        currentUses: promo.usageCount,
        isActive: promo.isActive,
        createdAt: promo.createdAt instanceof Date ? promo.createdAt.toISOString() : promo.createdAt,
      })),
    };
  }

  /**
   * Get available promotions with pagination (for NATS handler)
   */
  async getPromotionsPaginated(getPromotionsDto: GetPromotionsDto & { page?: number; limit?: number }) {
    this.logger.log(`Getting promotions with pagination: ${JSON.stringify(getPromotionsDto)}`);
    
    const { page = 1, limit = 10, ...filters } = getPromotionsDto;
    const skip = (page - 1) * limit;

    const whereConditions: any = {
      tenantId: filters.tenantId,
      hotelId: filters.hotelId,
    };

    // Filter by active status if specified, otherwise return all
    if (filters.isActive !== undefined && filters.isActive !== null) {
      whereConditions.isActive = filters.isActive;
    }

    // Filter by discount type if specified
    if (filters.discountType) {
      whereConditions.discountType = filters.discountType;
    }

    // Filter by date range if provided
    if (filters.checkIn) {
      const checkInDate = new Date(filters.checkIn);
      whereConditions.startDate = LessThanOrEqual(checkInDate);
      whereConditions.endDate = MoreThanOrEqual(checkInDate);
    }

    // Get promotions with pagination
    let [promotions, total] = await this.promotionRepository.findAndCount({
      where: whereConditions,
      order: { startDate: 'DESC', discountValue: 'DESC' },
      skip,
      take: limit,
    });

    // Filter by search term (name or code) if provided
    if (filters.search) {
      const searchTerm = filters.search.toLowerCase();
      promotions = promotions.filter(promo =>
        promo.name.toLowerCase().includes(searchTerm) ||
        promo.code.toLowerCase().includes(searchTerm)
      );
      // Update total count after search filter
      total = promotions.length;
      // Apply pagination to filtered results
      promotions = promotions.slice(skip, skip + limit);
    }

    // Filter by room type if specified
    let filteredPromotions = promotions;
    if (filters.roomTypeId) {
      filteredPromotions = promotions.filter(promo => 
        !promo.applicableRoomTypes || 
        promo.applicableRoomTypes.length === 0 || 
        promo.applicableRoomTypes.includes(filters.roomTypeId)
      );
    }

    const promotionsList = filteredPromotions.map(promo => {
      const now = new Date();
      const startDate = promo.startDate instanceof Date ? promo.startDate : new Date(promo.startDate);
      const endDate = promo.endDate instanceof Date ? promo.endDate : new Date(promo.endDate);

      // Compute status based on isActive and dates
      let status: 'ACTIVE' | 'INACTIVE' | 'EXPIRED' | 'UPCOMING';
      if (!promo.isActive) {
        status = 'INACTIVE';
      } else if (now < startDate) {
        status = 'UPCOMING';
      } else if (now > endDate) {
        status = 'EXPIRED';
      } else {
        status = 'ACTIVE';
      }

      return {
        id: promo.id,
        tenantId: promo.tenantId,
        hotelId: promo.hotelId,
        name: promo.name,
        code: promo.code,
        description: promo.description,
        startDate: promo.startDate instanceof Date ? promo.startDate.toISOString().split('T')[0] : promo.startDate,
        endDate: promo.endDate instanceof Date ? promo.endDate.toISOString().split('T')[0] : promo.endDate,
        discountType: promo.discountType,
        discountValue: Number(promo.discountValue),
        applicableRoomTypes: promo.applicableRoomTypes,
        applicableChannels: promo.applicableChannels,
        minimumStay: promo.minimumStay,
        maximumStay: promo.maximumStay,
        minimumAdvanceBookingDays: promo.minimumAdvanceBookingDays,
        maximumAdvanceBookingDays: promo.maximumAdvanceBookingDays,
        blackoutDates: promo.blackoutDates?.map(date =>
          date instanceof Date ? date.toISOString().split('T')[0] : date
        ),
        usageLimit: promo.usageLimit,
        usageCount: promo.usageCount,
        conditions: promo.conditions,
        isActive: promo.isActive,
        status,
        createdAt: promo.createdAt instanceof Date ? promo.createdAt.toISOString() : promo.createdAt,
        updatedAt: promo.updatedAt instanceof Date ? promo.updatedAt.toISOString() : promo.updatedAt,
      };
    });

    // Return standardized pagination structure
    return {
      data: promotionsList,
      total,
      page,
      limit
    };
  }

  /**
   * Get promotion by ID
   */
  async getPromotionById(id: string) {
    this.logger.log(`Getting promotion by ID: ${id}`);
    
    const promotion = await this.promotionRepository.findOne({
      where: { id, isActive: true },
    });

    if (!promotion) {
      throw new NotFoundException(`Promotion with ID ${id} not found`);
    }

    return {
      id: promotion.id,
      tenantId: promotion.tenantId,
      hotelId: promotion.hotelId,
      code: promotion.code,
      name: promotion.name,
      description: promotion.description,
      discountType: promotion.discountType,
      discountValue: Number(promotion.discountValue),
      validFrom: promotion.startDate.toISOString().split('T')[0],
      validTo: promotion.endDate.toISOString().split('T')[0],
      minStay: promotion.minimumStay,
      maxStay: promotion.maximumStay,
      advanceBookingDays: promotion.minimumAdvanceBookingDays,
      roomTypeIds: promotion.applicableRoomTypes,
      maxUses: promotion.usageLimit,
      currentUses: promotion.usageCount,
      isActive: promotion.isActive,
      createdAt: promotion.createdAt.toISOString(),
      updatedAt: promotion.updatedAt.toISOString(),
    };
  }

  /**
   * Get promotion by code
   */
  async getPromotionByCode(tenantId: string, hotelId: string, code: string) {
    this.logger.log(`Getting promotion by code: ${code} for tenant ${tenantId}, hotel ${hotelId}`);
    
    const promotion = await this.promotionRepository.findOne({
      where: { 
        tenantId, 
        hotelId, 
        code: code.toUpperCase(), 
        isActive: true 
      },
    });

    if (!promotion) {
      throw new NotFoundException(`Promotion with code '${code}' not found`);
    }

    // Check if promotion is still valid
    const now = new Date();
    if (now < promotion.startDate || now > promotion.endDate) {
      throw new Error(`Promotion '${code}' is not currently valid`);
    }

    // Check usage limits
    if (promotion.usageLimit && promotion.usageCount >= promotion.usageLimit) {
      throw new Error(`Promotion '${code}' has reached its usage limit`);
    }

    return {
      id: promotion.id,
      tenantId: promotion.tenantId,
      hotelId: promotion.hotelId,
      code: promotion.code,
      name: promotion.name,
      description: promotion.description,
      discountType: promotion.discountType,
      discountValue: Number(promotion.discountValue),
      validFrom: promotion.startDate.toISOString().split('T')[0],
      validTo: promotion.endDate.toISOString().split('T')[0],
      minStay: promotion.minimumStay,
      maxStay: promotion.maximumStay,
      advanceBookingDays: promotion.minimumAdvanceBookingDays,
      roomTypeIds: promotion.applicableRoomTypes,
      maxUses: promotion.usageLimit,
      currentUses: promotion.usageCount,
    };
  }

  /**
   * Create a new promotion
   */
  async createPromotion(createPromotionDto: CreatePromotionDto) {
    this.logger.log(`Creating promotion: ${JSON.stringify(createPromotionDto)}`);
    
    // Check if promotion code already exists
    const existingPromotion = await this.promotionRepository.findOne({
      where: {
        tenantId: createPromotionDto.tenantId,
        hotelId: createPromotionDto.hotelId,
        code: createPromotionDto.code.toUpperCase(),
        isActive: true,
      },
    });

    if (existingPromotion) {
      throw new Error(`Promotion with code '${createPromotionDto.code}' already exists`);
    }

    const promotion = this.promotionRepository.create({
      tenantId: createPromotionDto.tenantId,
      hotelId: createPromotionDto.hotelId,
      name: createPromotionDto.name,
      description: createPromotionDto.description,
      code: createPromotionDto.code.toUpperCase(),
      startDate: new Date(createPromotionDto.startDate),
      endDate: new Date(createPromotionDto.endDate),
      discountType: createPromotionDto.discountType,
      discountValue: createPromotionDto.discountValue,
      minimumStay: createPromotionDto.minimumStay,
      maximumStay: createPromotionDto.maximumStay,
      minimumAdvanceBookingDays: createPromotionDto.minimumAdvanceBookingDays,
      maximumAdvanceBookingDays: createPromotionDto.maximumAdvanceBookingDays,
      applicableRoomTypes: createPromotionDto.applicableRoomTypes,
      usageLimit: createPromotionDto.usageLimit,
      usageCount: 0,
      isActive: true,
    });

    const savedPromotion = await this.promotionRepository.save(promotion) as Promotion;

    return {
      id: savedPromotion.id,
      tenantId: savedPromotion.tenantId,
      hotelId: savedPromotion.hotelId,
      code: savedPromotion.code,
      name: savedPromotion.name,
      description: savedPromotion.description,
      discountType: savedPromotion.discountType,
      discountValue: Number(savedPromotion.discountValue),
      validFrom: savedPromotion.startDate.toISOString().split('T')[0],
      validTo: savedPromotion.endDate.toISOString().split('T')[0],
      minStay: savedPromotion.minimumStay,
      maxStay: savedPromotion.maximumStay,
      advanceBookingDays: savedPromotion.minimumAdvanceBookingDays,
      roomTypeIds: savedPromotion.applicableRoomTypes,
      maxUses: savedPromotion.usageLimit,
      currentUses: savedPromotion.usageCount,
      isActive: savedPromotion.isActive,
      createdAt: savedPromotion.createdAt.toISOString(),
    };
  }

  /**
   * Validate a promotion for a specific booking
   */
  async validatePromotion(validatePromotionDto: ValidatePromotionDto) {
    this.logger.log(`Validating promotion: ${JSON.stringify(validatePromotionDto)}`);
    
    const promotion = await this.getPromotionByCode(
      validatePromotionDto.tenantId,
      validatePromotionDto.hotelId,
      validatePromotionDto.promoCode
    );

    const checkInDate = new Date(validatePromotionDto.checkIn);
    const checkOutDate = new Date(validatePromotionDto.checkOut);
    const stayLength = Math.ceil((checkOutDate.getTime() - checkInDate.getTime()) / (1000 * 60 * 60 * 24));

    // Validate stay length
    if (promotion.minStay && stayLength < promotion.minStay) {
      throw new Error(`Promotion '${validatePromotionDto.promoCode}' requires minimum ${promotion.minStay} nights`);
    }

    if (promotion.maxStay && stayLength > promotion.maxStay) {
      throw new Error(`Promotion '${validatePromotionDto.promoCode}' allows maximum ${promotion.maxStay} nights`);
    }

    // Validate advance booking
    if (promotion.advanceBookingDays) {
      const daysDifference = Math.ceil((checkInDate.getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24));
      if (daysDifference < promotion.advanceBookingDays) {
        throw new Error(`Promotion '${validatePromotionDto.promoCode}' requires booking ${promotion.advanceBookingDays} days in advance`);
      }
    }

    // Validate room type
    if (promotion.roomTypeIds && promotion.roomTypeIds.length > 0) {
      if (!validatePromotionDto.roomTypeId || !promotion.roomTypeIds.includes(validatePromotionDto.roomTypeId)) {
        throw new Error(`Promotion '${validatePromotionDto.promoCode}' is not valid for the selected room type`);
      }
    }

    // Calculate discount amount
    let discountAmount = 0;
    const originalAmount = validatePromotionDto.amount;

    if (promotion.discountType === RateAdjustmentType.PERCENTAGE) {
      discountAmount = (originalAmount * Number(promotion.discountValue)) / 100;
    } else if (promotion.discountType === RateAdjustmentType.FIXED) {
      discountAmount = Number(promotion.discountValue);
    }

    // Ensure discount doesn't exceed original amount
    discountAmount = Math.min(discountAmount, originalAmount);

    return {
      isValid: true,
      promotion: {
        id: promotion.id,
        code: promotion.code,
        name: promotion.name,
        discountType: promotion.discountType,
        discountValue: Number(promotion.discountValue),
      },
      discountAmount,
      finalAmount: originalAmount - discountAmount,
      message: `Promotion '${promotion.code}' applied successfully`,
    };
  }

  /**
   * Apply/use a promotion (increment usage count)
   */
  async usePromotion(promotionId: string) {
    this.logger.log(`Using promotion: ${promotionId}`);
    
    const promotion = await this.promotionRepository.findOne({
      where: { id: promotionId, isActive: true },
    });

    if (!promotion) {
      throw new NotFoundException(`Promotion with ID ${promotionId} not found`);
    }

    // Increment usage count
    promotion.usageCount = (promotion.usageCount || 0) + 1;
    
    // Deactivate if max uses reached
    if (promotion.usageLimit && promotion.usageCount >= promotion.usageLimit) {
      promotion.isActive = false;
    }

    await this.promotionRepository.save(promotion);

    return {
      promotionId: promotion.id,
      currentUses: promotion.usageCount,
      maxUses: promotion.usageLimit,
      isActive: promotion.isActive,
    };
  }

  /**
   * Update a promotion
   */
  async updatePromotion(id: string, updatePromotionDto: Partial<CreatePromotionDto>) {
    this.logger.log(`Updating promotion ${id}: ${JSON.stringify(updatePromotionDto)}`);
    
    const promotion = await this.promotionRepository.findOne({
      where: { id },
    });

    if (!promotion) {
      throw new NotFoundException(`Promotion with ID ${id} not found`);
    }

    // Update fields
    Object.assign(promotion, updatePromotionDto);
    
    if (updatePromotionDto.startDate) {
      promotion.startDate = new Date(updatePromotionDto.startDate);
    }
    
    if (updatePromotionDto.endDate) {
      promotion.endDate = new Date(updatePromotionDto.endDate);
    }

    if (updatePromotionDto.code) {
      promotion.code = updatePromotionDto.code.toUpperCase();
    }

    const savedPromotion = await this.promotionRepository.save(promotion);

    return {
      id: savedPromotion.id,
      tenantId: savedPromotion.tenantId,
      hotelId: savedPromotion.hotelId,
      code: savedPromotion.code,
      name: savedPromotion.name,
      description: savedPromotion.description,
      discountType: savedPromotion.discountType,
      discountValue: Number(savedPromotion.discountValue),
      validFrom: savedPromotion.startDate.toISOString().split('T')[0],
      validTo: savedPromotion.endDate.toISOString().split('T')[0],
      minStay: savedPromotion.minimumStay,
      maxStay: savedPromotion.maximumStay,
      advanceBookingDays: savedPromotion.minimumAdvanceBookingDays,
      roomTypeIds: savedPromotion.applicableRoomTypes,
      maxUses: savedPromotion.usageLimit,
      currentUses: savedPromotion.usageCount,
      isActive: savedPromotion.isActive,
      updatedAt: savedPromotion.updatedAt.toISOString(),
    };
  }

  /**
   * Deactivate a promotion
   */
  async deactivatePromotion(id: string) {
    this.logger.log(`Deactivating promotion: ${id}`);
    
    const promotion = await this.promotionRepository.findOne({
      where: { id },
    });

    if (!promotion) {
      throw new NotFoundException(`Promotion with ID ${id} not found`);
    }

    promotion.isActive = false;
    await this.promotionRepository.save(promotion);

    return {
      id: promotion.id,
      code: promotion.code,
      isActive: promotion.isActive,
      deactivatedAt: new Date().toISOString(),
    };
  }
}