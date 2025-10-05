import { Injectable } from '@nestjs/common';
import { InjectRepository, InjectDataSource } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { BaseSeeder } from './base.seeder';
import { RatePlanPricing } from '../entities/rate-plan-pricing.entity';
import { SeasonalRate } from '../entities/seasonal-rate.entity';
import { Promotion } from '../entities/promotion.entity';
import { RateAdjustmentType } from '../../common/enums/rate-adjustment-type.enum';

@Injectable()
export class PricingSeeder extends BaseSeeder {
  constructor(
    @InjectDataSource() dataSource: DataSource,
    @InjectRepository(RatePlanPricing)
    private readonly baseRateRepository: Repository<RatePlanPricing>,
    @InjectRepository(SeasonalRate)
    private readonly seasonalRateRepository: Repository<SeasonalRate>,
    @InjectRepository(Promotion)
    private readonly promotionRepository: Repository<Promotion>
  ) {
    super(dataSource);
  }

  async run(): Promise<void> {
    await this.seedBaseRates();
    await this.seedSeasonalRates();
    await this.seedPromotions();
  }

  private async seedBaseRates(): Promise<void> {
    this.logStart('Base Rates');

    if (await this.checkExisting('Base Rates', this.baseRateRepository)) {
      return;
    }

    // Get hotel/tenant ID (should match across services)
    const grandParisHotelId = '550e8400-e29b-41d4-a716-446655440010';

    const baseRates = [
      {
        id: '950e8400-e29b-41d4-a716-446655440001',
        tenantId: grandParisHotelId,
        roomType: 'STANDARD',
        basePrice: 150.00,
        currency: 'EUR',
        effectiveFrom: new Date('2024-01-01'),
        effectiveTo: new Date('2024-12-31'),
        isActive: true,
        description: 'Standard room base rate for 2024'
      },
      {
        id: '950e8400-e29b-41d4-a716-446655440002',
        tenantId: grandParisHotelId,
        roomType: 'DELUXE',
        basePrice: 220.00,
        currency: 'EUR',
        effectiveFrom: new Date('2024-01-01'),
        effectiveTo: new Date('2024-12-31'),
        isActive: true,
        description: 'Deluxe room base rate for 2024'
      },
      {
        id: '950e8400-e29b-41d4-a716-446655440003',
        tenantId: grandParisHotelId,
        roomType: 'SUITE',
        basePrice: 350.00,
        currency: 'EUR',
        effectiveFrom: new Date('2024-01-01'),
        effectiveTo: new Date('2024-12-31'),
        isActive: true,
        description: 'Suite base rate for 2024'
      }
    ];

    await this.baseRateRepository.save(baseRates);
    this.logComplete('Base Rates', baseRates.length);
  }

  private async seedSeasonalRates(): Promise<void> {
    this.logStart('Seasonal Rates');

    if (await this.checkExisting('Seasonal Rates', this.seasonalRateRepository)) {
      return;
    }

    const grandParisHotelId = '550e8400-e29b-41d4-a716-446655440010';

    const seasonalRates = [
      {
        id: '950e8400-e29b-41d4-a716-446655440011',
        tenantId: grandParisHotelId,
        seasonName: 'Summer Peak',
        roomType: 'STANDARD',
        multiplier: 1.5,
        startDate: new Date('2024-07-01'),
        endDate: new Date('2024-08-31'),
        isActive: true
      },
      {
        id: '950e8400-e29b-41d4-a716-446655440012',
        tenantId: grandParisHotelId,
        seasonName: 'Summer Peak',
        roomType: 'DELUXE',
        multiplier: 1.4,
        startDate: new Date('2024-07-01'),
        endDate: new Date('2024-08-31'),
        isActive: true
      },
      {
        id: '950e8400-e29b-41d4-a716-446655440013',
        tenantId: grandParisHotelId,
        seasonName: 'Winter Low',
        roomType: 'STANDARD',
        multiplier: 0.8,
        startDate: new Date('2024-12-01'),
        endDate: new Date('2025-02-28'),
        isActive: true
      }
    ];

    await this.seasonalRateRepository.save(seasonalRates);
    this.logComplete('Seasonal Rates', seasonalRates.length);
  }

  private async seedPromotions(): Promise<void> {
    this.logStart('Promotions');

    if (await this.checkExisting('Promotions', this.promotionRepository)) {
      return;
    }

    const grandParisHotelId = '550e8400-e29b-41d4-a716-446655440010';

    const promotions = [
      {
        id: '950e8400-e29b-41d4-a716-446655440021',
        tenantId: grandParisHotelId,
        name: 'Early Bird Special',
        description: 'Book 30 days in advance and save 15%',
        discountType: RateAdjustmentType.PERCENTAGE,
        discountValue: 15.0,
        validFrom: new Date('2024-01-01'),
        validTo: new Date('2024-12-31'),
        minStayNights: 2,
        bookingWindowDays: 30,
        isActive: true,
        promoCode: 'EARLY15'
      },
      {
        id: '950e8400-e29b-41d4-a716-446655440022',
        tenantId: grandParisHotelId,
        name: 'Weekend Getaway',
        description: 'Special weekend rates for 2+ nights',
        discountType: RateAdjustmentType.FIXED,
        discountValue: 50.0,
        validFrom: new Date('2024-01-01'),
        validTo: new Date('2024-12-31'),
        minStayNights: 2,
        isActive: true,
        promoCode: 'WEEKEND50'
      }
    ];

    await this.promotionRepository.save(promotions);
    this.logComplete('Promotions', promotions.length);
  }
}