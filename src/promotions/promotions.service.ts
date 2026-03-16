import { Injectable, Logger, NotFoundException, ForbiddenException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, IsNull, LessThanOrEqual, MoreThanOrEqual } from 'typeorm';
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
import { PromotionScope } from '../common/enums/promotion-scope.enum';

@Injectable()
export class PromotionsService {
  private readonly logger = new Logger(PromotionsService.name);

  constructor(
    @InjectRepository(Promotion)
    private readonly promotionRepository: Repository<Promotion>,
  ) {}

  private toPromotionDto(p: Promotion, isChainPromotion = false): PromotionDto {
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
      promotionScope: p.promotionScope as 'HOTEL' | 'CHAIN',
      isChainPromotion,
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
   * Get promotions with pagination.
   *
   * Scoping rules:
   * - Chain admin (hotelId = undefined): returns CHAIN scope promotions for this tenantId
   * - Hotel admin (hotelId set): returns HOTEL scope promos for this hotel
   *   + CHAIN scope promos from the chain (if chainId provided), marked isChainPromotion=true
   */
  async getPromotionsPaginated(dto: GetPromotionsDto & { page?: number; limit?: number }) {
    this.logger.log(`Getting promotions paginated: tenantId=${dto.tenantId} hotelId=${dto.hotelId} chainId=${dto.chainId}`);

    const { page = 1, limit = 10, ...filters } = dto;
    const skip = (page - 1) * limit;

    const buildWhere = (tenantId: string, hotelId: string | null) => {
      const where: any = { tenantId, hotelId: hotelId === null ? IsNull() : hotelId };
      if (filters.isActive !== undefined) where.isActive = filters.isActive;
      if (filters.discountType) where.discountType = filters.discountType;
      if (filters.checkIn) {
        const d = new Date(filters.checkIn);
        where.startDate = LessThanOrEqual(d);
        where.endDate = MoreThanOrEqual(d);
      }
      return where;
    };

    // Build queries based on caller context
    const isChainAdmin = !filters.hotelId;

    let promotions: Promotion[] = [];
    let total = 0;

    if (isChainAdmin) {
      // Chain admin: only sees CHAIN scope promos of their own tenantId
      const [rows, count] = await this.promotionRepository.findAndCount({
        where: buildWhere(filters.tenantId, null),
        order: { startDate: 'DESC', discountValue: 'DESC' },
        skip,
        take: limit,
      });
      promotions = rows;
      total = count;
    } else {
      // Hotel admin: hotel promos + chain promos (if chainId given)
      const hotelWhere = buildWhere(filters.tenantId, filters.hotelId);
      const hotelPromos = await this.promotionRepository.find({
        where: hotelWhere,
        order: { startDate: 'DESC', discountValue: 'DESC' },
      });

      let chainPromos: Promotion[] = [];
      if (filters.chainId) {
        chainPromos = await this.promotionRepository.find({
          where: buildWhere(filters.chainId, null),
          order: { startDate: 'DESC', discountValue: 'DESC' },
        });
      }

      const allPromos = [...hotelPromos, ...chainPromos];

      // Apply in-memory search filter
      let filtered = allPromos;
      if (filters.search) {
        const term = filters.search.toLowerCase();
        filtered = allPromos.filter(p =>
          p.name.toLowerCase().includes(term) || p.code.toLowerCase().includes(term)
        );
      }
      if (filters.roomTypeId) {
        filtered = filtered.filter(p =>
          !p.applicableRoomTypes ||
          p.applicableRoomTypes.length === 0 ||
          p.applicableRoomTypes.includes(filters.roomTypeId)
        );
      }

      total = filtered.length;
      promotions = filtered.slice(skip, skip + limit);
    }

    const chainTenantId = filters.chainId;
    const data = promotions.map(p =>
      this.toPromotionDto(p, p.promotionScope === PromotionScope.CHAIN && p.tenantId === chainTenantId)
    );

    return { data, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  /**
   * Get promotion by ID — enforces tenant ownership.
   * Chain admin: can access CHAIN scope promos with their tenantId.
   * Hotel admin: can access their own HOTEL promos; can also read CHAIN promos from their chain.
   */
  async getPromotionById(id: string, tenantId: string, hotelId?: string | null): Promise<PromotionDto> {
    this.logger.log(`Getting promotion by ID: ${id} tenant=${tenantId} hotel=${hotelId}`);

    const promotion = await this.promotionRepository.findOne({ where: { id } });

    if (!promotion) {
      throw new NotFoundException(`Promotion ${id} not found`);
    }

    // Ownership check
    const isOwner = promotion.tenantId === tenantId;
    const isInheritedChain = promotion.promotionScope === PromotionScope.CHAIN && hotelId != null;

    if (!isOwner && !isInheritedChain) {
      throw new ForbiddenException(`Access denied to promotion ${id}`);
    }

    return this.toPromotionDto(promotion, isInheritedChain && !isOwner);
  }

  /**
   * Get promotion by code — 2-level lookup:
   * 1. Hotel-specific promo (exact hotel match)
   * 2. Chain promo (if chainId provided)
   */
  private async findByCode(
    tenantId: string,
    hotelId: string,
    code: string,
    chainId?: string,
  ): Promise<{ promotion: Promotion; isChain: boolean } | null> {
    const upper = code.toUpperCase();

    // Level 1: hotel-specific
    const hotelPromo = await this.promotionRepository.findOne({
      where: { tenantId, hotelId, code: upper, isActive: true },
    });
    if (hotelPromo) return { promotion: hotelPromo, isChain: false };

    // Level 2: chain promo
    if (chainId) {
      const chainPromo = await this.promotionRepository.findOne({
        where: { tenantId: chainId, hotelId: IsNull(), code: upper, isActive: true },
      });
      if (chainPromo) return { promotion: chainPromo, isChain: true };
    }

    return null;
  }

  /**
   * Create a promotion.
   *
   * CHAIN scope: hotelId must be absent; tenantId must be the chain's tenantId.
   * HOTEL scope: hotelId required.
   */
  async createPromotion(req: CreatePromotionRequest): Promise<PromotionDto> {
    this.logger.log(`Creating promotion: scope=${req.promotionScope} tenant=${req.tenantId} hotel=${req.hotelId}`);

    const scope = req.promotionScope ?? PromotionScope.HOTEL;

    if (scope === PromotionScope.HOTEL && !req.hotelId) {
      throw new Error('hotelId is required for HOTEL scope promotions');
    }
    if (scope === PromotionScope.CHAIN && req.hotelId) {
      throw new Error('hotelId must not be set for CHAIN scope promotions');
    }

    const hotelId = scope === PromotionScope.HOTEL ? req.hotelId : null;

    // Duplicate code check within same owner scope
    const existing = await this.promotionRepository.findOne({
      where: {
        tenantId: req.tenantId,
        hotelId: hotelId === null ? IsNull() : hotelId,
        code: req.code.toUpperCase(),
        isActive: true,
      },
    });
    if (existing) {
      throw new Error(`Promotion code '${req.code}' already exists for this ${scope === PromotionScope.CHAIN ? 'chain' : 'hotel'}`);
    }

    const promotion = this.promotionRepository.create({
      tenantId: req.tenantId,
      hotelId,
      promotionScope: scope as PromotionScope,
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
      applicableChannels: req.applicableChannels,
      usageLimit: req.usageLimit ?? 0,
      usageCount: 0,
      isActive: true,
    });

    const saved = await this.promotionRepository.save(promotion);
    return this.toPromotionDto(saved);
  }

  /**
   * Validate promotion for booking — hotel-level first, then chain fallback.
   */
  async validatePromotion(req: ValidatePromotionRequest): Promise<ValidatePromotionResponse> {
    this.logger.log(`Validating code=${req.promotionCode} tenant=${req.tenantId} hotel=${req.hotelId} chain=${req.chainId}`);

    const found = await this.findByCode(req.tenantId, req.hotelId, req.promotionCode, req.chainId);

    if (!found) {
      return { isValid: false, promoCode: req.promotionCode, message: 'Promotion code not found or inactive' };
    }

    const { promotion } = found;
    const now = new Date();

    if (now < new Date(promotion.startDate) || now > new Date(promotion.endDate)) {
      return { isValid: false, promoCode: req.promotionCode, message: 'Promotion is not currently valid' };
    }

    if (promotion.usageLimit && promotion.usageCount >= promotion.usageLimit) {
      return { isValid: false, promoCode: req.promotionCode, message: 'Promotion has reached its usage limit' };
    }

    const checkInDate = new Date(req.checkIn);
    const checkOutDate = new Date(req.checkOut);
    const stayLength = Math.ceil((checkOutDate.getTime() - checkInDate.getTime()) / (1000 * 60 * 60 * 24));

    if (promotion.minimumStay && stayLength < promotion.minimumStay) {
      return { isValid: false, promoCode: req.promotionCode, message: `Requires minimum ${promotion.minimumStay} nights` };
    }

    if (promotion.maximumStay && stayLength > promotion.maximumStay) {
      return { isValid: false, promoCode: req.promotionCode, message: `Allows maximum ${promotion.maximumStay} nights` };
    }

    if (promotion.minimumAdvanceBookingDays) {
      const daysDiff = Math.ceil((checkInDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
      if (daysDiff < promotion.minimumAdvanceBookingDays) {
        return { isValid: false, promoCode: req.promotionCode, message: `Must book at least ${promotion.minimumAdvanceBookingDays} days in advance` };
      }
    }

    if (promotion.applicableRoomTypes?.length && req.roomTypeId && !promotion.applicableRoomTypes.includes(req.roomTypeId)) {
      return { isValid: false, promoCode: req.promotionCode, message: 'Promotion not valid for selected room type' };
    }

    const originalAmount = req.bookingAmount;
    let applicableAmount = 0;

    if (promotion.discountType === RateAdjustmentType.PERCENTAGE) {
      applicableAmount = (originalAmount * Number(promotion.discountValue)) / 100;
    } else {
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
   * Use a promotion — increment usage count.
   * Requires tenantId to prevent cross-tenant manipulation.
   */
  async usePromotion(promotionId: string, tenantId: string) {
    this.logger.log(`Using promotion: ${promotionId} tenant=${tenantId}`);

    const promotion = await this.promotionRepository.findOne({
      where: { id: promotionId, isActive: true },
    });

    if (!promotion) {
      throw new NotFoundException(`Promotion ${promotionId} not found`);
    }

    if (promotion.tenantId !== tenantId) {
      throw new ForbiddenException(`Access denied to promotion ${promotionId}`);
    }

    promotion.usageCount = (promotion.usageCount || 0) + 1;
    if (promotion.usageLimit && promotion.usageCount >= promotion.usageLimit) {
      promotion.isActive = false;
    }

    await this.promotionRepository.save(promotion);
    return { promotionId: promotion.id, currentUses: promotion.usageCount, maxUses: promotion.usageLimit, isActive: promotion.isActive };
  }

  /**
   * Update a promotion — enforces ownership.
   * Hotel admins can only update HOTEL scope promos.
   * Chain admins can only update CHAIN scope promos of their tenantId.
   */
  async updatePromotion(id: string, tenantId: string, hotelId: string | null | undefined, req: Partial<UpdatePromotionRequest>): Promise<PromotionDto> {
    this.logger.log(`Updating promotion ${id} tenant=${tenantId} hotel=${hotelId}`);

    const promotion = await this.promotionRepository.findOne({ where: { id } });

    if (!promotion) {
      throw new NotFoundException(`Promotion ${id} not found`);
    }

    // Ownership: tenantId must match
    if (promotion.tenantId !== tenantId) {
      throw new ForbiddenException(`Cannot update promotion belonging to another tenant`);
    }

    // Hotel admins cannot update chain promotions
    if (promotion.promotionScope === PromotionScope.CHAIN && hotelId != null) {
      throw new ForbiddenException(`Hotel admins cannot update chain-level promotions. Contact chain management.`);
    }

    // Chain admins cannot update hotel-specific promotions
    if (promotion.promotionScope === PromotionScope.HOTEL && hotelId == null) {
      throw new ForbiddenException(`Chain admins cannot update hotel-specific promotions`);
    }

    const updateData: Partial<Promotion> = {};
    if (req.name !== undefined) updateData.name = req.name;
    if (req.description !== undefined) updateData.description = req.description;
    if (req.code !== undefined) updateData.code = req.code.toUpperCase();
    if (req.startDate !== undefined) updateData.startDate = new Date(req.startDate);
    if (req.endDate !== undefined) updateData.endDate = new Date(req.endDate);
    if (req.discountType !== undefined) updateData.discountType = req.discountType as RateAdjustmentType;
    if (req.discountValue !== undefined) updateData.discountValue = req.discountValue;
    if (req.applicableRoomTypes !== undefined) updateData.applicableRoomTypes = req.applicableRoomTypes;
    if (req.applicableChannels !== undefined) updateData.applicableChannels = req.applicableChannels;
    if (req.minimumStay !== undefined) updateData.minimumStay = req.minimumStay;
    if (req.maximumStay !== undefined) updateData.maximumStay = req.maximumStay;
    if (req.minimumAdvanceBookingDays !== undefined) updateData.minimumAdvanceBookingDays = req.minimumAdvanceBookingDays;
    if (req.maximumAdvanceBookingDays !== undefined) updateData.maximumAdvanceBookingDays = req.maximumAdvanceBookingDays;
    if (req.blackoutDates !== undefined) updateData.blackoutDates = req.blackoutDates as any;
    if (req.usageLimit !== undefined) updateData.usageLimit = req.usageLimit;
    if (req.conditions !== undefined) updateData.conditions = req.conditions as any;
    if (req.isActive !== undefined) updateData.isActive = req.isActive;

    Object.assign(promotion, updateData);
    const saved = await this.promotionRepository.save(promotion);
    return this.toPromotionDto(saved);
  }

  /**
   * Deactivate a promotion — enforces ownership.
   */
  async deactivatePromotion(id: string, tenantId: string, hotelId?: string | null) {
    this.logger.log(`Deactivating promotion: ${id} tenant=${tenantId}`);

    const promotion = await this.promotionRepository.findOne({ where: { id } });

    if (!promotion) {
      throw new NotFoundException(`Promotion ${id} not found`);
    }

    if (promotion.tenantId !== tenantId) {
      throw new ForbiddenException(`Cannot delete promotion belonging to another tenant`);
    }

    if (promotion.promotionScope === PromotionScope.CHAIN && hotelId != null) {
      throw new ForbiddenException(`Hotel admins cannot delete chain-level promotions`);
    }

    promotion.isActive = false;
    await this.promotionRepository.save(promotion);

    return { id: promotion.id, code: promotion.code, isActive: false, deactivatedAt: new Date().toISOString() };
  }
}
