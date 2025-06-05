import { Repository } from 'typeorm';
import { Promotion } from '../entities/promotion.entity';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';

@Injectable()
export class PromotionRepository {
  constructor(
    @InjectRepository(Promotion)
    private repository: Repository<Promotion>,
  ) {}
  /**
   * Find active promotions by hotel ID
   * @param hotelId Hotel ID
   * @returns Active promotions
   */
  async findActivePromotions(hotelId: string): Promise<Promotion[]> {
    const currentDate = new Date();
    
    return this.repository.createQueryBuilder('promotion')
      .where('promotion.hotelId = :hotelId', { hotelId })
      .andWhere('promotion.isActive = :isActive', { isActive: true })
      .andWhere('promotion.startDate <= :currentDate', { currentDate })
      .andWhere('promotion.endDate >= :currentDate', { currentDate })
      .andWhere('(promotion.usageLimit = 0 OR promotion.usageCount < promotion.usageLimit)')
      .orderBy('promotion.createdAt', 'DESC')
      .getMany();
  }

  /**
   * Find promotion by code
   * @param code Promotion code
   * @returns Promotion
   */
  async findByCode(code: string): Promise<Promotion> {
    const currentDate = new Date();
    
    return this.repository.createQueryBuilder('promotion')
      .where('promotion.code = :code', { code })
      .andWhere('promotion.isActive = :isActive', { isActive: true })
      .andWhere('promotion.startDate <= :currentDate', { currentDate })
      .andWhere('promotion.endDate >= :currentDate', { currentDate })
      .andWhere('(promotion.usageLimit = 0 OR promotion.usageCount < promotion.usageLimit)')
      .getOne();
  }

  /**
   * Find applicable promotions for a room type and channel
   * @param hotelId Hotel ID
   * @param roomTypeId Room type ID
   * @param channel Channel name
   * @param stayLength Length of stay
   * @param bookingDate Booking date
   * @returns Applicable promotions
   */
  async findApplicablePromotions(
    hotelId: string,
    roomTypeId: string,
    channel: string,
    stayLength: number,
    bookingDate: Date,
  ): Promise<Promotion[]> {
    const currentDate = new Date();
    const daysInAdvance = Math.floor((bookingDate.getTime() - currentDate.getTime()) / (1000 * 60 * 60 * 24));
    
    return this.repository.createQueryBuilder('promotion')
      .where('promotion.hotelId = :hotelId', { hotelId })
      .andWhere('promotion.isActive = :isActive', { isActive: true })
      .andWhere('promotion.startDate <= :currentDate', { currentDate })
      .andWhere('promotion.endDate >= :currentDate', { currentDate })
      .andWhere('(promotion.usageLimit = 0 OR promotion.usageCount < promotion.usageLimit)')
      .andWhere('(promotion.applicableRoomTypes IS NULL OR :roomTypeId = ANY(promotion.applicableRoomTypes))', { roomTypeId })
      .andWhere('(promotion.applicableChannels IS NULL OR :channel = ANY(promotion.applicableChannels))', { channel })
      .andWhere('(promotion.minimumStay IS NULL OR promotion.minimumStay <= :stayLength)', { stayLength })
      .andWhere('(promotion.maximumStay IS NULL OR promotion.maximumStay >= :stayLength)', { stayLength })
      .andWhere('(promotion.minimumAdvanceBookingDays IS NULL OR promotion.minimumAdvanceBookingDays <= :daysInAdvance)', { daysInAdvance })
      .andWhere('(promotion.maximumAdvanceBookingDays IS NULL OR promotion.maximumAdvanceBookingDays >= :daysInAdvance)', { daysInAdvance })
      .orderBy('promotion.discountValue', 'DESC')
      .getMany();
  }

  /**
   * Increment usage count for a promotion
   * @param promotionId Promotion ID
   * @returns Updated promotion
   */
  async incrementUsageCount(promotionId: string): Promise<void> {
    await this.repository.createQueryBuilder()
      .update(Promotion)
      .set({
        usageCount: () => 'usageCount + 1',
      })
      .where('id = :promotionId', { promotionId })
      .execute();
  }
}
