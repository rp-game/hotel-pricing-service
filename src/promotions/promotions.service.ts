import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Between, MoreThanOrEqual, LessThanOrEqual } from 'typeorm';
import { GetPromotionsDto } from './dto/get-promotions.dto';
import { RateAdjustmentType } from 'src/common/enums/rate-adjustment-type.enum';
import {
  ValidatePromotionRequest,
  ValidatePromotionResponse,
  CreatePromotionRequest,
  UpdatePromotionRequest,
  PromotionDto,
} from '@hotel/contracts/pricing';
import { Promotion } from '../database/entities/promotion.entity';

@Injectable()
export class PromotionsService {
  private readonly logger = new Logger(PromotionsService.name);

  constructor(
    @InjectRepository(Promotion)
    private readonly promotionRepository: Repository<Promotion>,
  ) {}

  private toPromotionDto(p: Promotion): PromotionDto {
    const now = new Date();
    let status: 'ACTIVE' | 'INACTIVE' | 'EXPIRED' | 'UPCOMING';
    if (!p.isActive) status = 'INACTIVE';
    else if (now > new Date(p.endDate)) status = 'EXPIRED';
    else if (now < new Date(p.startDate)) status = 'UPCOMING';
    else status = 'ACTIVE';

    return {
      id: p.id,
      tenantId: p.tenantId,
      hotelId: p.hotelId,
      name: p.name,
      code: p.code,
      description: p.description,
      startDate: p.startDate instanceof Date ? p.startDate.toISOString().split('T')[0] : p.startDate,
      endDate: p.endDate instanceof Date ? p.endDate.toISOString().split('T')[0] : p.endDate,
      discountType: p.discountType as 'PERCENTAGE' | 'FIXED',
      discountValue: Number(p.discountValue),
      applicableRoomTypes: p.applicableRoomTypes ?? undefined,
      applicableChannels: p.applicableChannels ?? undefined,
      minimumStay: p.minimumStay ?? undefined,
      maximumStay: p.maximumStay ?? undefined,
      minimumAdvanceBookingDays: p.minimumAdvanceBookingDays ?? undefined,
      maximumAdvanceBookingDays: p.maximumAdvanceBookingDays ?? undefined,
      blackoutDates: p.blackoutDates?.map(d => d instanceof Date ? d.toISOString().split('T')[0] : d) ?? undefined,
      usageLimit: p.usageLimit ?? 0,
      usageCount: p.usageCount ?? 0,
      conditions: p.conditions ?? undefined,
      isActive: p.isActive,
      status,
      createdAt: p.createdAt instanceof Date ? p.createdAt.toISOString() : p.createdAt,
      updatedAt: p.updatedAt instanceof Date ? p.updatedAt.toISOString() : p.updatedAt,
    };
  }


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
  async getPromotionById(id: string): Promise<PromotionDto> {
    this.logger.log(`Getting promotion by ID: ${id}`);

    const promotion = await this.promotionRepository.findOne({ where: { id } });

    if (!promotion) {
      throw new NotFoundException(`Promotion with ID ${id} not found`);
    }

    return this.toPromotionDto(promotion);
  }

  /**
   * Get promotion by code
   */
  async getPromotionByCode(tenantId: string, hotelId: string, code: string): Promise<Promotion> {
    this.logger.log(`Getting promotion by code: ${code} for tenant ${tenantId}, hotel ${hotelId}`);

    const promotion = await this.promotionRepository.findOne({
      where: { tenantId, hotelId, code: code.toUpperCase(), isActive: true },
    });

    if (!promotion) {
      throw new NotFoundException(`Promotion with code '${code}' not found`);
    }

    const now = new Date();
    if (now < new Date(promotion.startDate) || now > new Date(promotion.endDate)) {
      throw new Error(`Promotion '${code}' is not currently valid`);
    }

    if (promotion.usageLimit && promotion.usageCount >= promotion.usageLimit) {
      throw new Error(`Promotion '${code}' has reached its usage limit`);
    }

    return promotion;
  }

  /**
   * Create a new promotion
   */
  async createPromotion(req: CreatePromotionRequest): Promise<PromotionDto> {
    this.logger.log(`Creating promotion: ${JSON.stringify(req)}`);

    const existingPromotion = await this.promotionRepository.findOne({
      where: { tenantId: req.tenantId, hotelId: req.hotelId, code: req.code.toUpperCase(), isActive: true },
    });

    if (existingPromotion) {
      throw new Error(`Promotion with code '${req.code}' already exists`);
    }

    const promotion = this.promotionRepository.create({
      tenantId: req.tenantId,
      hotelId: req.hotelId,
      name: req.name,
      description: req.description,
      code: req.code.toUpperCase(),
      startDate: new Date(req.startDate),
      endDate: new Date(req.endDate),
      discountType: req.discountType as RateAdjustmentType,
      discountValue: req.discountValue,
      minimumStay: req.minimumStay,
      maximumStay: req.maximumStay,
      minimumAdvanceBookingDays: req.minimumAdvanceBookingDays,
      maximumAdvanceBookingDays: req.maximumAdvanceBookingDays,
      applicableRoomTypes: req.applicableRoomTypes,
      usageLimit: req.usageLimit,
      usageCount: 0,
      isActive: true,
    });

    const saved = await this.promotionRepository.save(promotion);
    return this.toPromotionDto(saved);
  }

  /**
   * Validate a promotion for a specific booking
   */
  async validatePromotion(req: ValidatePromotionRequest): Promise<ValidatePromotionResponse> {
    this.logger.log(`Validating promotion: ${JSON.stringify(req)}`);

    const promotion = await this.getPromotionByCode(req.tenantId, req.hotelId, req.promotionCode);

    const checkInDate = new Date(req.checkIn);
    const checkOutDate = new Date(req.checkOut);
    const stayLength = Math.ceil((checkOutDate.getTime() - checkInDate.getTime()) / (1000 * 60 * 60 * 24));

    if (promotion.minimumStay && stayLength < promotion.minimumStay) {
      throw new Error(`Promotion '${req.promotionCode}' requires minimum ${promotion.minimumStay} nights`);
    }

    if (promotion.maximumStay && stayLength > promotion.maximumStay) {
      throw new Error(`Promotion '${req.promotionCode}' allows maximum ${promotion.maximumStay} nights`);
    }

    if (promotion.minimumAdvanceBookingDays) {
      const daysDifference = Math.ceil((checkInDate.getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24));
      if (daysDifference < promotion.minimumAdvanceBookingDays) {
        throw new Error(`Promotion '${req.promotionCode}' requires booking ${promotion.minimumAdvanceBookingDays} days in advance`);
      }
    }

    if (promotion.applicableRoomTypes && promotion.applicableRoomTypes.length > 0) {
      if (!req.roomTypeId || !promotion.applicableRoomTypes.includes(req.roomTypeId)) {
        throw new Error(`Promotion '${req.promotionCode}' is not valid for the selected room type`);
      }
    }

    let applicableAmount = 0;
    const originalAmount = req.bookingAmount;

    if (promotion.discountType === RateAdjustmentType.PERCENTAGE) {
      applicableAmount = (originalAmount * Number(promotion.discountValue)) / 100;
    } else if (promotion.discountType === RateAdjustmentType.FIXED) {
      applicableAmount = Number(promotion.discountValue);
    }

    applicableAmount = Math.min(applicableAmount, originalAmount);

    return {
      isValid: true,
      promotionId: promotion.id,
      promoCode: promotion.code,
      discountType: promotion.discountType as 'PERCENTAGE' | 'FIXED',
      discountValue: Number(promotion.discountValue),
      applicableAmount,
      finalAmount: originalAmount - applicableAmount,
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
  async updatePromotion(id: string, req: Partial<UpdatePromotionRequest>): Promise<PromotionDto> {
    this.logger.log(`Updating promotion ${id}: ${JSON.stringify(req)}`);

    const promotion = await this.promotionRepository.findOne({ where: { id } });

    if (!promotion) {
      throw new NotFoundException(`Promotion with ID ${id} not found`);
    }

    Object.assign(promotion, req);

    if (req.startDate) promotion.startDate = new Date(req.startDate);
    if (req.endDate) promotion.endDate = new Date(req.endDate);
    if (req.code) promotion.code = req.code.toUpperCase();

    const saved = await this.promotionRepository.save(promotion);
    return this.toPromotionDto(saved);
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