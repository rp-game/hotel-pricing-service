import { Injectable, Logger, NotFoundException, ForbiddenException, Inject } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ClientProxy } from '@nestjs/microservices';
import { Repository, IsNull, LessThanOrEqual, MoreThanOrEqual } from 'typeorm';
import { firstValueFrom } from 'rxjs';
import { timeout, catchError } from 'rxjs/operators';
import { of } from 'rxjs';
import { GetPromotionsDto } from './dto/get-promotions.dto';
import {
  ValidatePromotionRequest,
  ValidatePromotionResponse,
  CreatePromotionRequest,
  UpdatePromotionRequest,
  PromotionDto,
  UsePromotionNatsRequest,
  UnusePromotionNatsRequest,
  GetPromotionUsageNatsRequest,
} from '@hotel/contracts/pricing';
import { AuditCategory, AuditSeverity, SYSTEM_USER_ID, SYSTEM_USER_NAME } from '@hotel/contracts/audit';
import { Promotion } from '../database/entities/promotion.entity';
import { PromotionUsage } from '../database/entities/promotion-usage.entity';
import { PromotionScope } from '../common/enums/promotion-scope.enum';

@Injectable()
export class PromotionsService {
  private readonly logger = new Logger(PromotionsService.name);

  constructor(
    @InjectRepository(Promotion)
    private readonly promotionRepository: Repository<Promotion>,
    @InjectRepository(PromotionUsage)
    private readonly promotionUsageRepository: Repository<PromotionUsage>,
    @Inject('INVENTORY_SERVICE')
    private readonly inventoryClient: ClientProxy,
    @Inject('NATS_SERVICE')
    private readonly natsClient: ClientProxy,
  ) {}

  private emitAuditLog(params: {
    tenantId: string;
    hotelId?: string;
    action: 'CREATED' | 'UPDATED' | 'DELETED';
    promotionId: string;
    promotionName: string;
    performedBy?: string;
    performedByName?: string;
    previousData?: any;
    newData?: any;
  }): void {
    try {
      const actionVerbs: Record<string, { vi: string; en: string }> = {
        CREATED: { vi: 'tạo', en: 'created' },
        UPDATED: { vi: 'cập nhật', en: 'updated' },
        DELETED: { vi: 'xóa', en: 'deleted' },
      };
      const verb = actionVerbs[params.action];
      const userId = params.performedBy || SYSTEM_USER_ID;
      const userName = params.performedByName || SYSTEM_USER_NAME;

      this.natsClient.emit('audit.activity', {
        tenantId: params.tenantId,
        hotelId: params.hotelId,
        userId,
        userName,
        service: 'pricing',
        category: AuditCategory.CONFIGURATION,
        action: `PROMOTION_${params.action}`,
        severity: params.action === 'DELETED' ? AuditSeverity.CRITICAL : AuditSeverity.WARNING,
        resource: 'promotion',
        resourceId: params.promotionId,
        resourceName: params.promotionName,
        descriptionVi: `${userName} đã ${verb.vi} khuyến mãi '${params.promotionName}'`,
        descriptionEn: `${userName} ${verb.en} promotion '${params.promotionName}'`,
        metadata: { previousData: params.previousData, newData: params.newData },
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      this.logger.error('Failed to emit promotion audit log:', error);
    }
  }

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
      maxUsagePerCustomer: p.maxUsagePerCustomer ?? undefined,
      freeNightStayRequired: p.freeNightStayRequired ?? undefined,
      freeNightCount: p.freeNightCount ?? undefined,
      flashSaleStartTime: p.flashSaleStartTime ?? undefined,
      flashSaleEndTime: p.flashSaleEndTime ?? undefined,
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
      discountType: req.discountType,
      discountValue: req.discountValue,
      freeNightStayRequired: req.freeNightStayRequired ?? null,
      freeNightCount: req.freeNightCount ?? null,
      minimumStay: req.minimumStay,
      maximumStay: req.maximumStay,
      minimumAdvanceBookingDays: req.minimumAdvanceBookingDays,
      maximumAdvanceBookingDays: req.maximumAdvanceBookingDays,
      applicableRoomTypes: req.applicableRoomTypes,
      applicableChannels: req.applicableChannels,
      usageLimit: req.usageLimit ?? 0,
      usageCount: 0,
      maxUsagePerCustomer: req.maxUsagePerCustomer ?? null,
      flashSaleStartTime: req.flashSaleStartTime ?? null,
      flashSaleEndTime: req.flashSaleEndTime ?? null,
      isActive: true,
    });

    const saved = await this.promotionRepository.save(promotion);
    const dto = this.toPromotionDto(saved);

    this.emitAuditLog({
      tenantId: req.tenantId,
      hotelId: hotelId ?? undefined,
      action: 'CREATED',
      promotionId: saved.id,
      promotionName: saved.name,
      performedBy: req.performedBy,
      performedByName: req.performedByName,
      newData: dto,
    });

    return dto;
  }

  /**
   * Validate promotion for booking — hotel-level first, then chain fallback.
   */
  async validatePromotion(req: ValidatePromotionRequest): Promise<ValidatePromotionResponse> {
    this.logger.log(`Validating code=${req.promotionCode} tenant=${req.tenantId} hotel=${req.hotelId} chain=${req.chainId}`);

    const found = await this.findByCode(req.tenantId, req.hotelId, req.promotionCode, req.chainId);

    if (!found) {
      return { isValid: false, promoCode: req.promotionCode, errorCode: 'NOT_FOUND', message: 'Promotion code not found or inactive' };
    }

    const { promotion } = found;
    const now = new Date();

    if (now < new Date(promotion.startDate) || now > new Date(promotion.endDate)) {
      return { isValid: false, promoCode: req.promotionCode, errorCode: 'EXPIRED', message: 'Promotion is not currently valid' };
    }

    if (promotion.usageLimit && promotion.usageCount >= promotion.usageLimit) {
      return { isValid: false, promoCode: req.promotionCode, errorCode: 'USAGE_LIMIT', message: 'Promotion has reached its usage limit' };
    }

    // Per-customer usage limit (D2: skip if no customerId)
    if (promotion.maxUsagePerCustomer && req.customerId) {
      const customerUsageCount = await this.promotionUsageRepository.count({
        where: { promotionId: promotion.id, customerId: req.customerId, status: 'ACTIVE' },
      });
      if (customerUsageCount >= promotion.maxUsagePerCustomer) {
        return {
          isValid: false,
          promoCode: req.promotionCode,
          errorCode: 'CUSTOMER_LIMIT',
          message: `Max ${promotion.maxUsagePerCustomer} per customer. Used: ${customerUsageCount}.`,
          params: { max: promotion.maxUsagePerCustomer, used: customerUsageCount },
        };
      }
    }

    // Flash sale time restriction (D4: hotel timezone)
    if (promotion.flashSaleStartTime && promotion.flashSaleEndTime) {
      let hotelTimezone = 'Asia/Ho_Chi_Minh';
      try {
        const hotelResponse = await firstValueFrom(
          this.inventoryClient.send('inventory.hotel.findOne', { id: req.hotelId }).pipe(
            timeout(3000),
            catchError(() => of(null)),
          ),
        );
        if (hotelResponse?.success && hotelResponse?.data?.timezone) {
          hotelTimezone = hotelResponse.data.timezone;
        }
      } catch (e) {
        this.logger.warn(`Failed to get hotel timezone, using default: ${(e as Error).message}`);
      }

      const hotelLocalTime = new Intl.DateTimeFormat('en-US', {
        timeZone: hotelTimezone,
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }).format(now);

      const currentMinutes = this.parseTimeToMinutes(hotelLocalTime);
      const startMinutes = this.parseTimeToMinutes(promotion.flashSaleStartTime);
      const endMinutes = this.parseTimeToMinutes(promotion.flashSaleEndTime);

      let inWindow: boolean;
      if (startMinutes <= endMinutes) {
        inWindow = currentMinutes >= startMinutes && currentMinutes < endMinutes;
      } else {
        // Overnight: e.g., 22:00 - 02:00
        inWindow = currentMinutes >= startMinutes || currentMinutes < endMinutes;
      }

      if (!inWindow) {
        return {
          isValid: false,
          promoCode: req.promotionCode,
          errorCode: 'FLASH_SALE_TIME',
          message: `Only valid from ${promotion.flashSaleStartTime} to ${promotion.flashSaleEndTime} hotel local time.`,
          params: { start: promotion.flashSaleStartTime, end: promotion.flashSaleEndTime },
        };
      }
    }

    const checkInDate = new Date(req.checkIn);
    const checkOutDate = new Date(req.checkOut);
    const stayLength = Math.ceil((checkOutDate.getTime() - checkInDate.getTime()) / (1000 * 60 * 60 * 24));

    if (promotion.minimumStay && stayLength < promotion.minimumStay) {
      return { isValid: false, promoCode: req.promotionCode, errorCode: 'MIN_STAY', message: `Requires minimum ${promotion.minimumStay} nights`, params: { min: promotion.minimumStay } };
    }

    if (promotion.maximumStay && stayLength > promotion.maximumStay) {
      return { isValid: false, promoCode: req.promotionCode, errorCode: 'MAX_STAY', message: `Allows maximum ${promotion.maximumStay} nights`, params: { max: promotion.maximumStay } };
    }

    if (promotion.minimumAdvanceBookingDays) {
      const daysDiff = Math.ceil((checkInDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
      if (daysDiff < promotion.minimumAdvanceBookingDays) {
        return { isValid: false, promoCode: req.promotionCode, errorCode: 'ADVANCE_BOOKING', message: `Must book at least ${promotion.minimumAdvanceBookingDays} days in advance`, params: { days: promotion.minimumAdvanceBookingDays } };
      }
    }

    if (promotion.applicableRoomTypes?.length && req.roomTypeId && !promotion.applicableRoomTypes.includes(req.roomTypeId)) {
      return { isValid: false, promoCode: req.promotionCode, errorCode: 'ROOM_TYPE', message: 'Promotion not valid for selected room type' };
    }

    // Check minimum rooms requirement (group discount)
    if (promotion.conditions?.minRooms && req.totalRooms) {
      if (req.totalRooms < promotion.conditions.minRooms) {
        return { isValid: false, promoCode: req.promotionCode, errorCode: 'MIN_ROOMS', message: `Minimum ${promotion.conditions.minRooms} rooms required.`, params: { min: promotion.conditions.minRooms } };
      }
    }

    const originalAmount = req.bookingAmount;
    let applicableAmount = 0;

    if (promotion.discountType === 'FREE_NIGHT') {
      const stayRequired = promotion.freeNightStayRequired || 3;
      const freeCount = promotion.freeNightCount || 1;
      if (stayLength < stayRequired) {
        return { isValid: false, promoCode: req.promotionCode, message: `Cần ở tối thiểu ${stayRequired} đêm để được tặng ${freeCount} đêm. (Minimum ${stayRequired} nights required for ${freeCount} free night(s).)` };
      }
      // Estimate discount for preview (B1): freeCount * average per-night rate
      const avgPerNight = originalAmount > 0 ? originalAmount / stayLength : 0;
      applicableAmount = freeCount * avgPerNight;
    } else if (promotion.discountType === 'PERCENTAGE') {
      applicableAmount = (originalAmount * Number(promotion.discountValue)) / 100;
    } else {
      applicableAmount = Number(promotion.discountValue);
    }
    applicableAmount = Math.min(applicableAmount, originalAmount);

    return {
      isValid: true,
      promotionId: promotion.id,
      promoCode: promotion.code,
      discountType: promotion.discountType as 'PERCENTAGE' | 'FIXED' | 'FREE_NIGHT',
      discountValue: Number(promotion.discountValue),
      applicableAmount,
      finalAmount: originalAmount - applicableAmount,
      message: promotion.discountType === 'FREE_NIGHT'
        ? `Ở ${promotion.freeNightStayRequired} đêm tặng ${promotion.freeNightCount} đêm! (Stay ${promotion.freeNightStayRequired} nights, get ${promotion.freeNightCount} free!)`
        : `Promotion '${promotion.code}' applied successfully`,
    };
  }

  private parseTimeToMinutes(time: string): number {
    const [h, m] = time.split(':').map(Number);
    return h * 60 + (m || 0);
  }

  /**
   * Use a promotion — increment usage count + create usage record.
   */
  async usePromotion(req: UsePromotionNatsRequest) {
    this.logger.log(`Using promotion: ${req.promotionId} tenant=${req.tenantId} booking=${req.bookingId}`);

    const promotion = await this.promotionRepository.findOne({
      where: { id: req.promotionId, isActive: true },
    });

    if (!promotion) {
      throw new NotFoundException(`Promotion ${req.promotionId} not found`);
    }

    if (promotion.tenantId !== req.tenantId) {
      throw new ForbiddenException(`Access denied to promotion ${req.promotionId}`);
    }

    // Increment usage count
    promotion.usageCount = (promotion.usageCount || 0) + 1;
    if (promotion.usageLimit && promotion.usageCount >= promotion.usageLimit) {
      promotion.isActive = false;
    }
    await this.promotionRepository.save(promotion);

    // Create usage record (idempotent — UNIQUE(promotionId, bookingId) prevents duplicates)
    try {
      const usage = this.promotionUsageRepository.create({
        tenantId: req.tenantId,
        promotionId: req.promotionId,
        bookingId: req.bookingId,
        customerId: req.customerId || null,
        hotelId: req.hotelId,
        discountAmount: req.discountAmount,
        discountType: req.discountType,
        originalAmount: req.originalAmount,
        status: 'ACTIVE',
      });
      await this.promotionUsageRepository.save(usage);
    } catch (e) {
      // Duplicate — already recorded for this booking
      this.logger.warn(`Promotion usage already recorded for booking ${req.bookingId}: ${e.message}`);
    }

    return { promotionId: promotion.id, currentUses: promotion.usageCount, maxUses: promotion.usageLimit, isActive: promotion.isActive };
  }

  /**
   * Reverse promotion usage — decrement usage count + mark usage as REVERSED.
   * Called when booking is cancelled.
   */
  async unusePromotion(req: UnusePromotionNatsRequest) {
    this.logger.log(`Reversing promotion usage: ${req.promotionId} booking=${req.bookingId}`);

    // Find the usage record
    const usage = await this.promotionUsageRepository.findOne({
      where: { promotionId: req.promotionId, bookingId: req.bookingId, status: 'ACTIVE' },
    });

    if (!usage) {
      this.logger.warn(`No active promotion usage found for promotion=${req.promotionId} booking=${req.bookingId}`);
      return { promotionId: req.promotionId, currentUses: 0, isActive: true };
    }

    // Mark as reversed
    usage.status = 'REVERSED';
    usage.reversedAt = new Date();
    await this.promotionUsageRepository.save(usage);

    // Decrement usage count on promotion
    const promotion = await this.promotionRepository.findOne({
      where: { id: req.promotionId, tenantId: req.tenantId },
    });

    if (promotion) {
      promotion.usageCount = Math.max(0, (promotion.usageCount || 0) - 1);
      // Re-activate if was deactivated due to usage limit
      if (promotion.usageLimit && promotion.usageCount < promotion.usageLimit && !promotion.isActive) {
        promotion.isActive = true;
        this.logger.log(`Re-activated promotion ${promotion.id} after usage reversal (${promotion.usageCount}/${promotion.usageLimit})`);
      }
      await this.promotionRepository.save(promotion);
      return { promotionId: promotion.id, currentUses: promotion.usageCount, isActive: promotion.isActive };
    }

    return { promotionId: req.promotionId, currentUses: 0, isActive: false };
  }

  /**
   * Get promotion usage history (only ACTIVE records).
   */
  async getPromotionUsage(req: GetPromotionUsageNatsRequest) {
    const page = req.page || 1;
    const limit = req.limit || 20;

    const [data, total] = await this.promotionUsageRepository.findAndCount({
      where: { promotionId: req.promotionId, tenantId: req.tenantId, status: 'ACTIVE' },
      order: { usedAt: 'DESC' },
      skip: (page - 1) * limit,
      take: limit,
    });

    return { data, total };
  }

  /**
   * Get promotion analytics — aggregated usage stats.
   */
  async getPromotionAnalytics(req: any) {
    const qb = this.promotionUsageRepository.createQueryBuilder('pu');
    qb.where('pu.tenant_id = :tenantId', { tenantId: req.tenantId });
    qb.andWhere('pu.status = :status', { status: 'ACTIVE' });

    if (req.hotelId) qb.andWhere('pu.hotel_id = :hotelId', { hotelId: req.hotelId });
    if (req.dateFrom) qb.andWhere('pu.used_at >= :dateFrom', { dateFrom: req.dateFrom });
    if (req.dateTo) qb.andWhere('pu.used_at <= :dateTo', { dateTo: req.dateTo });
    if (req.promotionId) qb.andWhere('pu.promotion_id = :promotionId', { promotionId: req.promotionId });

    // Summary stats
    const summary = await qb.clone()
      .select('COUNT(*)', 'totalUsages')
      .addSelect('COALESCE(SUM(pu.discount_amount), 0)', 'totalDiscount')
      .addSelect('COUNT(DISTINCT pu.booking_id)', 'totalBookings')
      .getRawOne();

    // Top 10 promotions
    const topPromotions = await qb.clone()
      .select('pu.promotion_id', 'promotionId')
      .addSelect('COUNT(*)', 'usages')
      .addSelect('COALESCE(SUM(pu.discount_amount), 0)', 'totalDiscount')
      .groupBy('pu.promotion_id')
      .orderBy('usages', 'DESC')
      .limit(10)
      .getRawMany();

    // Get promotion details (code, name) for top promotions
    const enriched = await Promise.all(
      topPromotions.map(async (tp: any) => {
        const promo = await this.promotionRepository.findOne({
          where: { id: tp.promotionId },
          select: ['id', 'code', 'name'],
        });
        return {
          promotionId: tp.promotionId,
          code: promo?.code || 'N/A',
          name: promo?.name || 'N/A',
          usages: Number(tp.usages),
          totalDiscount: Number(tp.totalDiscount),
        };
      }),
    );

    return {
      totalUsages: Number(summary?.totalUsages || 0),
      totalDiscount: Number(summary?.totalDiscount || 0),
      totalBookings: Number(summary?.totalBookings || 0),
      topPromotions: enriched,
    };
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
    if (req.discountType !== undefined) updateData.discountType = req.discountType;
    if (req.discountValue !== undefined) updateData.discountValue = req.discountValue;
    if ((req as any).freeNightStayRequired !== undefined) updateData.freeNightStayRequired = (req as any).freeNightStayRequired;
    if ((req as any).freeNightCount !== undefined) updateData.freeNightCount = (req as any).freeNightCount;
    if (req.applicableRoomTypes !== undefined) updateData.applicableRoomTypes = req.applicableRoomTypes;
    if (req.applicableChannels !== undefined) updateData.applicableChannels = req.applicableChannels;
    if (req.minimumStay !== undefined) updateData.minimumStay = req.minimumStay;
    if (req.maximumStay !== undefined) updateData.maximumStay = req.maximumStay;
    if (req.minimumAdvanceBookingDays !== undefined) updateData.minimumAdvanceBookingDays = req.minimumAdvanceBookingDays;
    if (req.maximumAdvanceBookingDays !== undefined) updateData.maximumAdvanceBookingDays = req.maximumAdvanceBookingDays;
    if (req.blackoutDates !== undefined) updateData.blackoutDates = req.blackoutDates as any;
    if (req.usageLimit !== undefined) updateData.usageLimit = req.usageLimit;
    if ((req as any).maxUsagePerCustomer !== undefined) updateData.maxUsagePerCustomer = (req as any).maxUsagePerCustomer;
    if ((req as any).flashSaleStartTime !== undefined) updateData.flashSaleStartTime = (req as any).flashSaleStartTime;
    if ((req as any).flashSaleEndTime !== undefined) updateData.flashSaleEndTime = (req as any).flashSaleEndTime;
    if (req.conditions !== undefined) updateData.conditions = req.conditions as any;
    if (req.isActive !== undefined) updateData.isActive = req.isActive;

    const previousData = this.toPromotionDto(promotion);
    Object.assign(promotion, updateData);
    const saved = await this.promotionRepository.save(promotion);
    const dto = this.toPromotionDto(saved);

    this.emitAuditLog({
      tenantId,
      hotelId: hotelId ?? undefined,
      action: 'UPDATED',
      promotionId: saved.id,
      promotionName: saved.name,
      performedBy: req.performedBy,
      performedByName: req.performedByName,
      previousData,
      newData: dto,
    });

    return dto;
  }

  /**
   * Deactivate a promotion — enforces ownership.
   */
  async deactivatePromotion(id: string, tenantId: string, hotelId?: string | null, performedBy?: string, performedByName?: string) {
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

    this.emitAuditLog({
      tenantId,
      hotelId: hotelId ?? undefined,
      action: 'DELETED',
      promotionId: promotion.id,
      promotionName: promotion.name,
      performedBy,
      performedByName,
    });

    return { id: promotion.id, code: promotion.code, isActive: false, deactivatedAt: new Date().toISOString() };
  }
}
