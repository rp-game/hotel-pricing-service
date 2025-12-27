import { Injectable } from '@nestjs/common';
import { InjectRepository, InjectDataSource } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { BaseSeeder } from './base.seeder';
import { RoomTypeBaseRate } from '../entities/room-type-base-rate.entity';
import { RatePlanPricing } from '../entities/rate-plan-pricing.entity';
import { SeasonalRate } from '../entities/seasonal-rate.entity';
import { Promotion } from '../entities/promotion.entity';
import { RateAdjustmentType } from '../../common/enums/rate-adjustment-type.enum';

@Injectable()
export class PricingSeeder extends BaseSeeder {
  constructor(
    @InjectDataSource() dataSource: DataSource,
    @InjectRepository(RoomTypeBaseRate)
    private readonly roomTypeBaseRateRepository: Repository<RoomTypeBaseRate>,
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
    await this.seedRoomTypeBaseRates();
    await this.seedBaseRates();
    await this.seedSeasonalRates();
    await this.seedPromotions();
  }

  private async seedRoomTypeBaseRates(): Promise<void> {
    this.logStart('Room Type Base Rates');

    if (await this.checkExisting('Room Type Base Rates', this.roomTypeBaseRateRepository)) {
      return;
    }

    const tenantId = '550e8400-e29b-41d4-a716-446655440000';
    const hotelId = '550e8400-e29b-41d4-a716-446655440020';

    const roomTypeBaseRates = [
      {
        id: '850e8400-e29b-41d4-a716-446655440001',
        tenantId: tenantId,
        hotelId: hotelId,
        roomTypeId: '650e8400-e29b-41d4-a716-446655440109', // Cozy Room (from inventory seeder)
        baseRate: 1500000.00,
        weekdayRate: 1400000.00,
        weekendRate: 2000000.00,
        hourlyRate: 75000.00,
        useWeekdayWeekend: true,
        currency: 'VND',
        isActive: true,
      },
      {
        id: '850e8400-e29b-41d4-a716-446655440002',
        tenantId: tenantId,
        hotelId: hotelId,
        roomTypeId: '650e8400-e29b-41d4-a716-446655440110', // Designer Room (from inventory seeder)
        baseRate: 2200000.00,
        weekdayRate: 2100000.00,
        weekendRate: 2900000.00,
        hourlyRate: 110000.00,
        useWeekdayWeekend: true,
        currency: 'VND',
        isActive: true,
      }
    ];

    await this.roomTypeBaseRateRepository.save(roomTypeBaseRates);
    this.logComplete('Room Type Base Rates', roomTypeBaseRates.length);
  }

  private async seedBaseRates(): Promise<void> {
    this.logStart('Base Rates');

    if (await this.checkExisting('Base Rates', this.baseRateRepository)) {
      return;
    }

    // Use the standard test hotel/tenant IDs
    const tenantId = '550e8400-e29b-41d4-a716-446655440000';
    const hotelId = '550e8400-e29b-41d4-a716-446655440020';
    const ratePlanId = 'de1c5287-35b1-4e12-82de-465c26d3c9be'; // Existing rate plan from DB

    const baseRates = [
      {
        id: '950e8400-e29b-41d4-a716-446655440001',
        tenantId: tenantId,
        hotelId: hotelId,
        roomTypeId: '650e8400-e29b-41d4-a716-446655440109', // Cozy Room (from inventory seeder)
        ratePlanId: ratePlanId,
        startDate: new Date('2025-01-01'),
        endDate: new Date('2025-12-31'),
        basePrice: 1500000.00, // 1,500,000 VND
        mondayPrice: 1400000.00,
        tuesdayPrice: 1400000.00,
        wednesdayPrice: 1400000.00,
        thursdayPrice: 1400000.00,
        fridayPrice: 1800000.00,
        saturdayPrice: 2000000.00,
        sundayPrice: 1800000.00,
        isActive: true,
      },
      {
        id: '950e8400-e29b-41d4-a716-446655440002',
        tenantId: tenantId,
        hotelId: hotelId,
        roomTypeId: '650e8400-e29b-41d4-a716-446655440110', // Designer Room (from inventory seeder)
        ratePlanId: ratePlanId,
        startDate: new Date('2025-01-01'),
        endDate: new Date('2025-12-31'),
        basePrice: 2200000.00, // 2,200,000 VND
        mondayPrice: 2100000.00,
        tuesdayPrice: 2100000.00,
        wednesdayPrice: 2100000.00,
        thursdayPrice: 2100000.00,
        fridayPrice: 2600000.00,
        saturdayPrice: 2900000.00,
        sundayPrice: 2600000.00,
        isActive: true,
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

    const tenantId = '550e8400-e29b-41d4-a716-446655440000';
    const hotelId = '550e8400-e29b-41d4-a716-446655440020';

    const seasonalRates = [
      {
        id: '950e8400-e29b-41d4-a716-446655440011',
        tenantId: tenantId,
        hotelId: hotelId,
        roomTypeId: '650e8400-e29b-41d4-a716-446655440109', // Cozy Room (from inventory seeder)
        seasonName: 'Summer Peak',
        startDate: new Date('2025-06-01'),
        endDate: new Date('2025-08-31'),
        adjustmentType: RateAdjustmentType.PERCENTAGE,
        adjustmentValue: 50.00, // 50% increase
        description: 'High demand summer season',
        isActive: true
      },
      {
        id: '950e8400-e29b-41d4-a716-446655440012',
        tenantId: tenantId,
        hotelId: hotelId,
        roomTypeId: '650e8400-e29b-41d4-a716-446655440110', // Designer Room (from inventory seeder)
        seasonName: 'Summer Peak',
        startDate: new Date('2025-06-01'),
        endDate: new Date('2025-08-31'),
        adjustmentType: RateAdjustmentType.PERCENTAGE,
        adjustmentValue: 40.00, // 40% increase
        description: 'High demand summer season',
        isActive: true
      },
      {
        id: '950e8400-e29b-41d4-a716-446655440013',
        tenantId: tenantId,
        hotelId: hotelId,
        roomTypeId: '650e8400-e29b-41d4-a716-446655440109', // Cozy Room (from inventory seeder)
        seasonName: 'Winter Low',
        startDate: new Date('2025-12-01'),
        endDate: new Date('2026-02-28'),
        adjustmentType: RateAdjustmentType.PERCENTAGE,
        adjustmentValue: -20.00, // 20% decrease
        description: 'Low demand winter season',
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

    const tenantId = '550e8400-e29b-41d4-a716-446655440000';
    const hotelId = '550e8400-e29b-41d4-a716-446655440020';

    const promotions = [
      {
        id: '950e8400-e29b-41d4-a716-446655440021',
        tenantId: tenantId,
        hotelId: hotelId,
        code: 'EARLY15',
        name: 'Early Bird Special',
        description: 'Book 30 days in advance and save 15%',
        discountType: RateAdjustmentType.PERCENTAGE,
        discountValue: 15.00,
        startDate: new Date('2025-01-01'),
        endDate: new Date('2025-12-31'),
        minimumStay: 2,
        minimumAdvanceBookingDays: 30,
        usageLimit: 100,
        usageCount: 0,
        isActive: true,
      },
      {
        id: '950e8400-e29b-41d4-a716-446655440022',
        tenantId: tenantId,
        hotelId: hotelId,
        code: 'WEEKEND50',
        name: 'Weekend Getaway',
        description: 'Special weekend rates for 2+ nights',
        discountType: RateAdjustmentType.FIXED,
        discountValue: 500000.00, // 500,000 VND fixed discount
        startDate: new Date('2025-01-01'),
        endDate: new Date('2025-12-31'),
        minimumStay: 2,
        applicableChannels: ['direct', 'website'],
        usageLimit: 150,
        usageCount: 0,
        isActive: true,
      },
      {
        id: '950e8400-e29b-41d4-a716-446655440023',
        tenantId: tenantId,
        hotelId: hotelId,
        code: 'LONGSTAY',
        name: 'Long Stay Discount',
        description: 'Extended stay offers 25% discount',
        discountType: RateAdjustmentType.PERCENTAGE,
        discountValue: 25.00,
        startDate: new Date('2025-01-01'),
        endDate: new Date('2025-12-31'),
        minimumStay: 7,
        usageLimit: 200,
        usageCount: 0,
        isActive: true,
      }
    ];

    await this.promotionRepository.save(promotions);
    this.logComplete('Promotions', promotions.length);
  }
}