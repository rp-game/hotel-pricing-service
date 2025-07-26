import { Repository } from 'typeorm';
import { DynamicPricingRule } from '../entities/dynamic-pricing-rule.entity';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';

@Injectable()
export class DynamicPricingRuleRepository {
  constructor(
    @InjectRepository(DynamicPricingRule)
    private repository: Repository<DynamicPricingRule>,
  ) {}

  /**
   * Find dynamic pricing rules by hotel ID
   * @param hotelId Hotel ID
   * @param roomTypeId Optional room type ID filter
   * @returns Dynamic pricing rules
   */
  async findByHotel(hotelId: string, roomTypeId?: string): Promise<DynamicPricingRule[]> {
    const whereClause: any = {
      hotelId,
      isActive: true,
    };

    if (roomTypeId) {
      whereClause.roomTypeId = roomTypeId;
    }

    return this.repository.find({
      where: whereClause,
      order: {
        priority: 'DESC',
        createdAt: 'ASC',
      },
    });
  }

  /**
   * Find dynamic pricing rules by rule type
   * @param hotelId Hotel ID
   * @param ruleType Rule type
   * @param roomTypeId Optional room type ID filter
   * @returns Dynamic pricing rules
   */
  async findByRuleType(
    hotelId: string,
    ruleType: 'occupancy' | 'last-minute' | 'advance-booking',
    roomTypeId?: string,
  ): Promise<DynamicPricingRule[]> {
    const whereClause: any = {
      hotelId,
      ruleType,
      isActive: true,
    };

    if (roomTypeId) {
      whereClause.roomTypeId = roomTypeId;
    }

    return this.repository.find({
      where: whereClause,
      order: {
        priority: 'DESC',
        createdAt: 'ASC',
      },
    });
  }

  /**
   * Create a new dynamic pricing rule
   * @param ruleData Rule data
   * @returns Created dynamic pricing rule
   */
  async createRule(ruleData: Partial<DynamicPricingRule>): Promise<DynamicPricingRule> {
    const rule = this.repository.create(ruleData);
    return this.repository.save(rule);
  }

  /**
   * Update dynamic pricing rule
   * @param id Rule ID
   * @param updateData Update data
   * @returns Updated dynamic pricing rule
   */
  async updateRule(id: string, updateData: Partial<DynamicPricingRule>): Promise<DynamicPricingRule> {
    await this.repository.update(id, updateData);
    return this.repository.findOne({ where: { id } });
  }

  /**
   * Delete dynamic pricing rule (soft delete by setting isActive to false)
   * @param id Rule ID
   * @returns Updated dynamic pricing rule
   */
  async deleteRule(id: string): Promise<DynamicPricingRule> {
    await this.repository.update(id, { isActive: false });
    return this.repository.findOne({ where: { id } });
  }
}