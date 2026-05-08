import { Injectable } from '@nestjs/common';
import { InjectRepository, InjectDataSource } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { BaseSeeder } from './base.seeder';
import { RoomTypeBaseRate } from '../entities/room-type-base-rate.entity';
import { RatePlan } from '../entities/rate-plan.entity';
import { RatePlanPricing } from '../entities/rate-plan-pricing.entity';
import { SeasonalRate } from '../entities/seasonal-rate.entity';
import { Promotion } from '../entities/promotion.entity';
import { ChannelRateMapping } from '../entities/channel-rate-mapping.entity';
import { RateAdjustmentType } from '../../common/enums/rate-adjustment-type.enum';

@Injectable()
export class PricingSeeder extends BaseSeeder {
  constructor(
    @InjectDataSource() dataSource: DataSource,
    @InjectRepository(RoomTypeBaseRate)
    private readonly roomTypeBaseRateRepository: Repository<RoomTypeBaseRate>,
    @InjectRepository(RatePlan)
    private readonly ratePlanRepository: Repository<RatePlan>,
    @InjectRepository(RatePlanPricing)
    private readonly baseRateRepository: Repository<RatePlanPricing>,
    @InjectRepository(SeasonalRate)
    private readonly seasonalRateRepository: Repository<SeasonalRate>,
    @InjectRepository(Promotion)
    private readonly promotionRepository: Repository<Promotion>,
    @InjectRepository(ChannelRateMapping)
    private readonly channelRateMappingRepository: Repository<ChannelRateMapping>,
  ) {
    super(dataSource);
  }

  async run(options?: any): Promise<void> {
    await this.seedRatePlans(options);
    await this.seedRoomTypeBaseRates(options);
    await this.seedBaseRates(options);
    await this.seedSeasonalRates(options);
    await this.seedPromotions(options);
    await this.seedChannelRateMappings(options);
  }

  // Fixed seed ID for the default BAR rate plan
  private readonly DEFAULT_RATE_PLAN_ID = '750e8400-e29b-41d4-a716-446655440001';

  private async seedRatePlans(options?: any): Promise<void> {
    this.logStart('Rate Plans');

    const existingCount = await this.ratePlanRepository.count();
    if (existingCount > 0 && !options?.reset) {
      this.logSkip('Rate Plans', `${existingCount} records already exist`);
      return;
    }

    if (options?.reset && existingCount > 0) {
      await this.clearTable('rate_plans');
    }

    const grandChainId = '550e8400-e29b-41d4-a716-446655440001';

    const ratePlans: Partial<import('../entities/rate-plan.entity').RatePlan>[] = [
      {
        id: this.DEFAULT_RATE_PLAN_ID,
        tenantId: grandChainId,
        hotelId: '550e8400-e29b-41d4-a716-446655440010', // Grand Hotel Hanoi
        name: 'Best Available Rate',
        type: 'BASE',
        description: 'Default BAR rate plan',
        cancellationPolicy: {
          type: 'FREE_CANCELLATION',
          deadlineHours: 24,
          description: 'Free cancellation up to 24h before check-in',
        },
        mealPlan: 'ROOM_ONLY',
        paymentType: 'PAY_AT_HOTEL',
        isActive: true,
      },
      {
        id: '750e8400-e29b-41d4-a716-446655440002',
        tenantId: grandChainId,
        hotelId: '550e8400-e29b-41d4-a716-446655440010',
        name: 'Non-refundable Rate',
        type: 'DERIVED',
        parentRatePlanId: this.DEFAULT_RATE_PLAN_ID,
        derivationType: 'PERCENTAGE',
        derivationValue: -10,
        description: 'Non-refundable rate with 10% discount',
        cancellationPolicy: {
          type: 'NON_REFUNDABLE',
          description: 'Không hoàn tiền sau khi đặt',
        },
        mealPlan: 'BREAKFAST',
        paymentType: 'PAY_NOW',
        isActive: true,
      },
      {
        id: '750e8400-e29b-41d4-a716-446655440010',
        tenantId: grandChainId,
        hotelId: '550e8400-e29b-41d4-a716-446655440010',
        name: 'OTA BAR Rate',
        type: 'BASE',
        description: 'Best Available Rate for OTA channels',
        cancellationPolicy: {
          type: 'FREE_CANCELLATION',
          deadlineHours: 48,
          description: 'Free cancellation up to 48h before check-in',
        },
        mealPlan: 'ROOM_ONLY',
        paymentType: 'PAY_AT_HOTEL',
        accountType: 'OTA',
        accountIds: ['Booking.com', 'Agoda', 'Traveloka'],
        isActive: true,
      },
    ];

    await this.ratePlanRepository.save(ratePlans as any[]);
    this.logComplete('Rate Plans', ratePlans.length);
  }

  private async seedRoomTypeBaseRates(options?: any): Promise<void> {
    this.logStart('Room Type Base Rates');

    const existingCount = await this.roomTypeBaseRateRepository.count();
    if (existingCount > 0 && !options?.reset) {
      this.logSkip('Room Type Base Rates', `${existingCount} records already exist`);
      return;
    }

    // Clear table if reset flag is set
    if (options?.reset && existingCount > 0) {
      await this.clearTable('room_type_base_rates');
    }

    const grandChainId = '550e8400-e29b-41d4-a716-446655440001';
    const boutiqueChainId = '550e8400-e29b-41d4-a716-446655440002';
    const beachResortId = '550e8400-e29b-41d4-a716-446655440030';

    const roomTypeBaseRates = [
      // Grand Hotel Hanoi (550e8400-e29b-41d4-a716-446655440010)
      {
        id: '850e8400-e29b-41d4-a716-446655440001',
        tenantId: grandChainId,
        hotelId: '550e8400-e29b-41d4-a716-446655440010',
        roomTypeId: '650e8400-e29b-41d4-a716-446655440101', // Standard Room
        baseRate: 1200000.00,
        weekdayRate: 1100000.00,
        weekendRate: 1600000.00,
        hourlyRate: 60000.00,
        useWeekdayWeekend: true,
        currency: 'VND',
        isActive: true,
      },
      {
        id: '850e8400-e29b-41d4-a716-446655440002',
        tenantId: grandChainId,
        hotelId: '550e8400-e29b-41d4-a716-446655440010',
        roomTypeId: '650e8400-e29b-41d4-a716-446655440102', // Deluxe Room
        baseRate: 1800000.00,
        weekdayRate: 1700000.00,
        weekendRate: 2300000.00,
        hourlyRate: 90000.00,
        useWeekdayWeekend: true,
        currency: 'VND',
        isActive: true,
      },
      {
        id: '850e8400-e29b-41d4-a716-446655440003',
        tenantId: grandChainId,
        hotelId: '550e8400-e29b-41d4-a716-446655440010',
        roomTypeId: '650e8400-e29b-41d4-a716-446655440103', // Suite
        baseRate: 2500000.00,
        weekdayRate: 2400000.00,
        weekendRate: 3200000.00,
        hourlyRate: 125000.00,
        useWeekdayWeekend: true,
        currency: 'VND',
        isActive: true,
      },
      // Grand Hotel Sai Gon (550e8400-e29b-41d4-a716-446655440011)
      {
        id: '850e8400-e29b-41d4-a716-446655440004',
        tenantId: grandChainId,
        hotelId: '550e8400-e29b-41d4-a716-446655440011',
        roomTypeId: '650e8400-e29b-41d4-a716-446655440104', // Standard Room
        baseRate: 1200000.00,
        weekdayRate: 1100000.00,
        weekendRate: 1600000.00,
        hourlyRate: 60000.00,
        useWeekdayWeekend: true,
        currency: 'VND',
        isActive: true,
      },
      {
        id: '850e8400-e29b-41d4-a716-446655440005',
        tenantId: grandChainId,
        hotelId: '550e8400-e29b-41d4-a716-446655440011',
        roomTypeId: '650e8400-e29b-41d4-a716-446655440105', // Deluxe Room
        baseRate: 1800000.00,
        weekdayRate: 1700000.00,
        weekendRate: 2300000.00,
        hourlyRate: 90000.00,
        useWeekdayWeekend: true,
        currency: 'VND',
        isActive: true,
      },
      // Grand Hotel Da Nang (550e8400-e29b-41d4-a716-446655440012)
      {
        id: '850e8400-e29b-41d4-a716-446655440006',
        tenantId: grandChainId,
        hotelId: '550e8400-e29b-41d4-a716-446655440012',
        roomTypeId: '650e8400-e29b-41d4-a716-446655440106', // Standard Room
        baseRate: 1300000.00,
        weekdayRate: 1200000.00,
        weekendRate: 1800000.00,
        hourlyRate: 65000.00,
        useWeekdayWeekend: true,
        currency: 'VND',
        isActive: true,
      },
      {
        id: '850e8400-e29b-41d4-a716-446655440007',
        tenantId: grandChainId,
        hotelId: '550e8400-e29b-41d4-a716-446655440012',
        roomTypeId: '650e8400-e29b-41d4-a716-446655440107', // Deluxe Sea View Room
        baseRate: 2000000.00,
        weekdayRate: 1900000.00,
        weekendRate: 2600000.00,
        hourlyRate: 100000.00,
        useWeekdayWeekend: true,
        currency: 'VND',
        isActive: true,
      },
      {
        id: '850e8400-e29b-41d4-a716-446655440008',
        tenantId: grandChainId,
        hotelId: '550e8400-e29b-41d4-a716-446655440012',
        roomTypeId: '650e8400-e29b-41d4-a716-446655440108', // Beachfront Suite
        baseRate: 2800000.00,
        weekdayRate: 2700000.00,
        weekendRate: 3600000.00,
        hourlyRate: 140000.00,
        useWeekdayWeekend: true,
        currency: 'VND',
        isActive: true,
      },
      // Boutique Hotel Hoan Kiem (550e8400-e29b-41d4-a716-446655440020)
      {
        id: '850e8400-e29b-41d4-a716-446655440009',
        tenantId: boutiqueChainId,
        hotelId: '550e8400-e29b-41d4-a716-446655440020',
        roomTypeId: '650e8400-e29b-41d4-a716-446655440109', // Cozy Room
        baseRate: 1500000.00,
        weekdayRate: 1400000.00,
        weekendRate: 2000000.00,
        hourlyRate: 75000.00,
        useWeekdayWeekend: true,
        currency: 'VND',
        isActive: true,
      },
      {
        id: '850e8400-e29b-41d4-a716-446655440010',
        tenantId: boutiqueChainId,
        hotelId: '550e8400-e29b-41d4-a716-446655440020',
        roomTypeId: '650e8400-e29b-41d4-a716-446655440110', // Designer Room
        baseRate: 2200000.00,
        weekdayRate: 2100000.00,
        weekendRate: 2900000.00,
        hourlyRate: 110000.00,
        useWeekdayWeekend: true,
        currency: 'VND',
        isActive: true,
      },
      // Boutique Hotel District 1 (550e8400-e29b-41d4-a716-446655440021)
      {
        id: '850e8400-e29b-41d4-a716-446655440011',
        tenantId: boutiqueChainId,
        hotelId: '550e8400-e29b-41d4-a716-446655440021',
        roomTypeId: '650e8400-e29b-41d4-a716-446655440111', // Artist Room
        baseRate: 1400000.00,
        weekdayRate: 1300000.00,
        weekendRate: 1900000.00,
        hourlyRate: 70000.00,
        useWeekdayWeekend: true,
        currency: 'VND',
        isActive: true,
      },
      {
        id: '850e8400-e29b-41d4-a716-446655440012',
        tenantId: boutiqueChainId,
        hotelId: '550e8400-e29b-41d4-a716-446655440021',
        roomTypeId: '650e8400-e29b-41d4-a716-446655440112', // Loft Room
        baseRate: 2000000.00,
        weekdayRate: 1900000.00,
        weekendRate: 2600000.00,
        hourlyRate: 100000.00,
        useWeekdayWeekend: true,
        currency: 'VND',
        isActive: true,
      },
      // Beachfront Lumiere Resort (550e8400-e29b-41d4-a716-446655440030)
      {
        id: '850e8400-e29b-41d4-a716-446655440013',
        tenantId: beachResortId,
        hotelId: '550e8400-e29b-41d4-a716-446655440030',
        roomTypeId: '650e8400-e29b-41d4-a716-446655440113', // Standard Room
        baseRate: 1000000.00,
        weekdayRate: 900000.00,
        weekendRate: 1400000.00,
        hourlyRate: 50000.00,
        useWeekdayWeekend: true,
        currency: 'VND',
        isActive: true,
      },
      {
        id: '850e8400-e29b-41d4-a716-446655440014',
        tenantId: beachResortId,
        hotelId: '550e8400-e29b-41d4-a716-446655440030',
        roomTypeId: '650e8400-e29b-41d4-a716-446655440114', // Deluxe Room
        baseRate: 1600000.00,
        weekdayRate: 1500000.00,
        weekendRate: 2100000.00,
        hourlyRate: 80000.00,
        useWeekdayWeekend: true,
        currency: 'VND',
        isActive: true,
      },
      {
        id: '850e8400-e29b-41d4-a716-446655440015',
        tenantId: beachResortId,
        hotelId: '550e8400-e29b-41d4-a716-446655440030',
        roomTypeId: '650e8400-e29b-41d4-a716-446655440115', // Family Room
        baseRate: 2200000.00,
        weekdayRate: 2100000.00,
        weekendRate: 2800000.00,
        hourlyRate: 110000.00,
        useWeekdayWeekend: true,
        currency: 'VND',
        isActive: true,
      }
    ];

    await this.roomTypeBaseRateRepository.save(roomTypeBaseRates);
    this.logComplete('Room Type Base Rates', roomTypeBaseRates.length);
  }

  private async seedBaseRates(options?: any): Promise<void> {
    this.logStart('Base Rates');

    const existingCount = await this.baseRateRepository.count();
    if (existingCount > 0 && !options?.reset) {
      this.logSkip('Base Rates', `${existingCount} records already exist`);
      return;
    }

    // Clear table if reset flag is set
    if (options?.reset && existingCount > 0) {
      await this.clearTable('rate_plan_pricing');
    }

    // Use the standard test hotel/tenant IDs
    const grandChainId = '550e8400-e29b-41d4-a716-446655440001';
    const boutiqueChainId = '550e8400-e29b-41d4-a716-446655440002';
    const beachResortId = '550e8400-e29b-41d4-a716-446655440030';
    const ratePlanId = this.DEFAULT_RATE_PLAN_ID;

    const baseRates = [
      // Grand Hotel Hanoi (550e8400-e29b-41d4-a716-446655440010)
      {
        id: '950e8400-e29b-41d4-a716-446655440001',
        tenantId: grandChainId,
        hotelId: '550e8400-e29b-41d4-a716-446655440010',
        roomTypeId: '650e8400-e29b-41d4-a716-446655440101', // Standard Room
        ratePlanId: ratePlanId,
        startDate: new Date('2025-01-01'),
        endDate: new Date('2025-12-31'),
        basePrice: 1200000.00,
        mondayPrice: 1100000.00,
        tuesdayPrice: 1100000.00,
        wednesdayPrice: 1100000.00,
        thursdayPrice: 1100000.00,
        fridayPrice: 1400000.00,
        saturdayPrice: 1600000.00,
        sundayPrice: 1400000.00,
        isActive: true,
      },
      {
        id: '950e8400-e29b-41d4-a716-446655440002',
        tenantId: grandChainId,
        hotelId: '550e8400-e29b-41d4-a716-446655440010',
        roomTypeId: '650e8400-e29b-41d4-a716-446655440102', // Deluxe Room
        ratePlanId: ratePlanId,
        startDate: new Date('2025-01-01'),
        endDate: new Date('2025-12-31'),
        basePrice: 1800000.00,
        mondayPrice: 1700000.00,
        tuesdayPrice: 1700000.00,
        wednesdayPrice: 1700000.00,
        thursdayPrice: 1700000.00,
        fridayPrice: 2000000.00,
        saturdayPrice: 2300000.00,
        sundayPrice: 2000000.00,
        isActive: true,
      },
      {
        id: '950e8400-e29b-41d4-a716-446655440003',
        tenantId: grandChainId,
        hotelId: '550e8400-e29b-41d4-a716-446655440010',
        roomTypeId: '650e8400-e29b-41d4-a716-446655440103', // Suite
        ratePlanId: ratePlanId,
        startDate: new Date('2025-01-01'),
        endDate: new Date('2025-12-31'),
        basePrice: 2500000.00,
        mondayPrice: 2400000.00,
        tuesdayPrice: 2400000.00,
        wednesdayPrice: 2400000.00,
        thursdayPrice: 2400000.00,
        fridayPrice: 2800000.00,
        saturdayPrice: 3200000.00,
        sundayPrice: 2800000.00,
        isActive: true,
      },
      // Grand Hotel Sai Gon (550e8400-e29b-41d4-a716-446655440011)
      {
        id: '950e8400-e29b-41d4-a716-446655440004',
        tenantId: grandChainId,
        hotelId: '550e8400-e29b-41d4-a716-446655440011',
        roomTypeId: '650e8400-e29b-41d4-a716-446655440104', // Standard Room
        ratePlanId: ratePlanId,
        startDate: new Date('2025-01-01'),
        endDate: new Date('2025-12-31'),
        basePrice: 1200000.00,
        mondayPrice: 1100000.00,
        tuesdayPrice: 1100000.00,
        wednesdayPrice: 1100000.00,
        thursdayPrice: 1100000.00,
        fridayPrice: 1400000.00,
        saturdayPrice: 1600000.00,
        sundayPrice: 1400000.00,
        isActive: true,
      },
      {
        id: '950e8400-e29b-41d4-a716-446655440005',
        tenantId: grandChainId,
        hotelId: '550e8400-e29b-41d4-a716-446655440011',
        roomTypeId: '650e8400-e29b-41d4-a716-446655440105', // Deluxe Room
        ratePlanId: ratePlanId,
        startDate: new Date('2025-01-01'),
        endDate: new Date('2025-12-31'),
        basePrice: 1800000.00,
        mondayPrice: 1700000.00,
        tuesdayPrice: 1700000.00,
        wednesdayPrice: 1700000.00,
        thursdayPrice: 1700000.00,
        fridayPrice: 2000000.00,
        saturdayPrice: 2300000.00,
        sundayPrice: 2000000.00,
        isActive: true,
      },
      // Grand Hotel Da Nang (550e8400-e29b-41d4-a716-446655440012)
      {
        id: '950e8400-e29b-41d4-a716-446655440006',
        tenantId: grandChainId,
        hotelId: '550e8400-e29b-41d4-a716-446655440012',
        roomTypeId: '650e8400-e29b-41d4-a716-446655440106', // Standard Room
        ratePlanId: ratePlanId,
        startDate: new Date('2025-01-01'),
        endDate: new Date('2025-12-31'),
        basePrice: 1300000.00,
        mondayPrice: 1200000.00,
        tuesdayPrice: 1200000.00,
        wednesdayPrice: 1200000.00,
        thursdayPrice: 1200000.00,
        fridayPrice: 1500000.00,
        saturdayPrice: 1800000.00,
        sundayPrice: 1500000.00,
        isActive: true,
      },
      {
        id: '950e8400-e29b-41d4-a716-446655440007',
        tenantId: grandChainId,
        hotelId: '550e8400-e29b-41d4-a716-446655440012',
        roomTypeId: '650e8400-e29b-41d4-a716-446655440107', // Deluxe Sea View Room
        ratePlanId: ratePlanId,
        startDate: new Date('2025-01-01'),
        endDate: new Date('2025-12-31'),
        basePrice: 2000000.00,
        mondayPrice: 1900000.00,
        tuesdayPrice: 1900000.00,
        wednesdayPrice: 1900000.00,
        thursdayPrice: 1900000.00,
        fridayPrice: 2300000.00,
        saturdayPrice: 2600000.00,
        sundayPrice: 2300000.00,
        isActive: true,
      },
      {
        id: '950e8400-e29b-41d4-a716-446655440008',
        tenantId: grandChainId,
        hotelId: '550e8400-e29b-41d4-a716-446655440012',
        roomTypeId: '650e8400-e29b-41d4-a716-446655440108', // Beachfront Suite
        ratePlanId: ratePlanId,
        startDate: new Date('2025-01-01'),
        endDate: new Date('2025-12-31'),
        basePrice: 2800000.00,
        mondayPrice: 2700000.00,
        tuesdayPrice: 2700000.00,
        wednesdayPrice: 2700000.00,
        thursdayPrice: 2700000.00,
        fridayPrice: 3200000.00,
        saturdayPrice: 3600000.00,
        sundayPrice: 3200000.00,
        isActive: true,
      },
      // Boutique Hotel Hoan Kiem (550e8400-e29b-41d4-a716-446655440020)
      {
        id: '950e8400-e29b-41d4-a716-446655440009',
        tenantId: boutiqueChainId,
        hotelId: '550e8400-e29b-41d4-a716-446655440020',
        roomTypeId: '650e8400-e29b-41d4-a716-446655440109', // Cozy Room
        ratePlanId: ratePlanId,
        startDate: new Date('2025-01-01'),
        endDate: new Date('2025-12-31'),
        basePrice: 1500000.00,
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
        id: '950e8400-e29b-41d4-a716-446655440010',
        tenantId: boutiqueChainId,
        hotelId: '550e8400-e29b-41d4-a716-446655440020',
        roomTypeId: '650e8400-e29b-41d4-a716-446655440110', // Designer Room
        ratePlanId: ratePlanId,
        startDate: new Date('2025-01-01'),
        endDate: new Date('2025-12-31'),
        basePrice: 2200000.00,
        mondayPrice: 2100000.00,
        tuesdayPrice: 2100000.00,
        wednesdayPrice: 2100000.00,
        thursdayPrice: 2100000.00,
        fridayPrice: 2600000.00,
        saturdayPrice: 2900000.00,
        sundayPrice: 2600000.00,
        isActive: true,
      },
      // Boutique Hotel District 1 (550e8400-e29b-41d4-a716-446655440021)
      {
        id: '950e8400-e29b-41d4-a716-446655440011',
        tenantId: boutiqueChainId,
        hotelId: '550e8400-e29b-41d4-a716-446655440021',
        roomTypeId: '650e8400-e29b-41d4-a716-446655440111', // Artist Room
        ratePlanId: ratePlanId,
        startDate: new Date('2025-01-01'),
        endDate: new Date('2025-12-31'),
        basePrice: 1400000.00,
        mondayPrice: 1300000.00,
        tuesdayPrice: 1300000.00,
        wednesdayPrice: 1300000.00,
        thursdayPrice: 1300000.00,
        fridayPrice: 1700000.00,
        saturdayPrice: 1900000.00,
        sundayPrice: 1700000.00,
        isActive: true,
      },
      {
        id: '950e8400-e29b-41d4-a716-446655440012',
        tenantId: boutiqueChainId,
        hotelId: '550e8400-e29b-41d4-a716-446655440021',
        roomTypeId: '650e8400-e29b-41d4-a716-446655440112', // Loft Room
        ratePlanId: ratePlanId,
        startDate: new Date('2025-01-01'),
        endDate: new Date('2025-12-31'),
        basePrice: 2000000.00,
        mondayPrice: 1900000.00,
        tuesdayPrice: 1900000.00,
        wednesdayPrice: 1900000.00,
        thursdayPrice: 1900000.00,
        fridayPrice: 2300000.00,
        saturdayPrice: 2600000.00,
        sundayPrice: 2300000.00,
        isActive: true,
      },
      // Beachfront Lumiere Resort (550e8400-e29b-41d4-a716-446655440030)
      {
        id: '950e8400-e29b-41d4-a716-446655440013',
        tenantId: beachResortId,
        hotelId: '550e8400-e29b-41d4-a716-446655440030',
        roomTypeId: '650e8400-e29b-41d4-a716-446655440113', // Standard Room
        ratePlanId: ratePlanId,
        startDate: new Date('2025-01-01'),
        endDate: new Date('2025-12-31'),
        basePrice: 1000000.00,
        mondayPrice: 900000.00,
        tuesdayPrice: 900000.00,
        wednesdayPrice: 900000.00,
        thursdayPrice: 900000.00,
        fridayPrice: 1200000.00,
        saturdayPrice: 1400000.00,
        sundayPrice: 1200000.00,
        isActive: true,
      },
      {
        id: '950e8400-e29b-41d4-a716-446655440014',
        tenantId: beachResortId,
        hotelId: '550e8400-e29b-41d4-a716-446655440030',
        roomTypeId: '650e8400-e29b-41d4-a716-446655440114', // Deluxe Room
        ratePlanId: ratePlanId,
        startDate: new Date('2025-01-01'),
        endDate: new Date('2025-12-31'),
        basePrice: 1600000.00,
        mondayPrice: 1500000.00,
        tuesdayPrice: 1500000.00,
        wednesdayPrice: 1500000.00,
        thursdayPrice: 1500000.00,
        fridayPrice: 1900000.00,
        saturdayPrice: 2100000.00,
        sundayPrice: 1900000.00,
        isActive: true,
      },
      {
        id: '950e8400-e29b-41d4-a716-446655440015',
        tenantId: beachResortId,
        hotelId: '550e8400-e29b-41d4-a716-446655440030',
        roomTypeId: '650e8400-e29b-41d4-a716-446655440115', // Family Room
        ratePlanId: ratePlanId,
        startDate: new Date('2025-01-01'),
        endDate: new Date('2025-12-31'),
        basePrice: 2200000.00,
        mondayPrice: 2100000.00,
        tuesdayPrice: 2100000.00,
        wednesdayPrice: 2100000.00,
        thursdayPrice: 2100000.00,
        fridayPrice: 2600000.00,
        saturdayPrice: 2800000.00,
        sundayPrice: 2600000.00,
        isActive: true,
      }
    ];

    await this.baseRateRepository.save(baseRates);
    this.logComplete('Base Rates', baseRates.length);
  }

  private async seedSeasonalRates(options?: any): Promise<void> {
    this.logStart('Seasonal Rates');

    const existingCount = await this.seasonalRateRepository.count();
    if (existingCount > 0 && !options?.reset) {
      this.logSkip('Seasonal Rates', `${existingCount} records already exist`);
      return;
    }

    // Clear table if reset flag is set
    if (options?.reset && existingCount > 0) {
      await this.clearTable('seasonal_rates');
    }

    const grandChainId = '550e8400-e29b-41d4-a716-446655440001';
    const boutiqueChainId = '550e8400-e29b-41d4-a716-446655440002';
    const beachResortId = '550e8400-e29b-41d4-a716-446655440030';

    const seasonalRates = [
      // Summer Peak - All hotels (June-August, 50% increase for standard, 40% for deluxe, 35% for premium)
      // Grand Hotel Hanoi
      {
        id: '950e8400-e29b-41d4-a716-446655440101',
        tenantId: grandChainId,
        hotelId: '550e8400-e29b-41d4-a716-446655440010',
        roomTypeId: '650e8400-e29b-41d4-a716-446655440101', // Standard Room
        seasonName: 'Summer Peak',
        startDate: new Date('2025-06-01'),
        endDate: new Date('2025-08-31'),
        adjustmentType: RateAdjustmentType.PERCENTAGE,
        adjustmentValue: 50.00,
        description: 'High demand summer season',
        isActive: true
      },
      {
        id: '950e8400-e29b-41d4-a716-446655440102',
        tenantId: grandChainId,
        hotelId: '550e8400-e29b-41d4-a716-446655440010',
        roomTypeId: '650e8400-e29b-41d4-a716-446655440102', // Deluxe Room
        seasonName: 'Summer Peak',
        startDate: new Date('2025-06-01'),
        endDate: new Date('2025-08-31'),
        adjustmentType: RateAdjustmentType.PERCENTAGE,
        adjustmentValue: 40.00,
        description: 'High demand summer season',
        isActive: true
      },
      {
        id: '950e8400-e29b-41d4-a716-446655440103',
        tenantId: grandChainId,
        hotelId: '550e8400-e29b-41d4-a716-446655440010',
        roomTypeId: '650e8400-e29b-41d4-a716-446655440103', // Suite
        seasonName: 'Summer Peak',
        startDate: new Date('2025-06-01'),
        endDate: new Date('2025-08-31'),
        adjustmentType: RateAdjustmentType.PERCENTAGE,
        adjustmentValue: 35.00,
        description: 'High demand summer season',
        isActive: true
      },
      // Grand Hotel Sai Gon
      {
        id: '950e8400-e29b-41d4-a716-446655440104',
        tenantId: grandChainId,
        hotelId: '550e8400-e29b-41d4-a716-446655440011',
        roomTypeId: '650e8400-e29b-41d4-a716-446655440104', // Standard Room
        seasonName: 'Summer Peak',
        startDate: new Date('2025-06-01'),
        endDate: new Date('2025-08-31'),
        adjustmentType: RateAdjustmentType.PERCENTAGE,
        adjustmentValue: 50.00,
        description: 'High demand summer season',
        isActive: true
      },
      {
        id: '950e8400-e29b-41d4-a716-446655440105',
        tenantId: grandChainId,
        hotelId: '550e8400-e29b-41d4-a716-446655440011',
        roomTypeId: '650e8400-e29b-41d4-a716-446655440105', // Deluxe Room
        seasonName: 'Summer Peak',
        startDate: new Date('2025-06-01'),
        endDate: new Date('2025-08-31'),
        adjustmentType: RateAdjustmentType.PERCENTAGE,
        adjustmentValue: 40.00,
        description: 'High demand summer season',
        isActive: true
      },
      // Grand Hotel Da Nang (coastal, higher summer demand)
      {
        id: '950e8400-e29b-41d4-a716-446655440106',
        tenantId: grandChainId,
        hotelId: '550e8400-e29b-41d4-a716-446655440012',
        roomTypeId: '650e8400-e29b-41d4-a716-446655440106', // Standard Room
        seasonName: 'Summer Peak',
        startDate: new Date('2025-06-01'),
        endDate: new Date('2025-08-31'),
        adjustmentType: RateAdjustmentType.PERCENTAGE,
        adjustmentValue: 60.00,
        description: 'High demand summer season (coastal)',
        isActive: true
      },
      {
        id: '950e8400-e29b-41d4-a716-446655440107',
        tenantId: grandChainId,
        hotelId: '550e8400-e29b-41d4-a716-446655440012',
        roomTypeId: '650e8400-e29b-41d4-a716-446655440107', // Deluxe Sea View Room
        seasonName: 'Summer Peak',
        startDate: new Date('2025-06-01'),
        endDate: new Date('2025-08-31'),
        adjustmentType: RateAdjustmentType.PERCENTAGE,
        adjustmentValue: 50.00,
        description: 'High demand summer season (coastal)',
        isActive: true
      },
      {
        id: '950e8400-e29b-41d4-a716-446655440108',
        tenantId: grandChainId,
        hotelId: '550e8400-e29b-41d4-a716-446655440012',
        roomTypeId: '650e8400-e29b-41d4-a716-446655440108', // Beachfront Suite
        seasonName: 'Summer Peak',
        startDate: new Date('2025-06-01'),
        endDate: new Date('2025-08-31'),
        adjustmentType: RateAdjustmentType.PERCENTAGE,
        adjustmentValue: 45.00,
        description: 'High demand summer season (coastal)',
        isActive: true
      },
      // Boutique Hotel Hoan Kiem
      {
        id: '950e8400-e29b-41d4-a716-446655440109',
        tenantId: boutiqueChainId,
        hotelId: '550e8400-e29b-41d4-a716-446655440020',
        roomTypeId: '650e8400-e29b-41d4-a716-446655440109', // Cozy Room
        seasonName: 'Summer Peak',
        startDate: new Date('2025-06-01'),
        endDate: new Date('2025-08-31'),
        adjustmentType: RateAdjustmentType.PERCENTAGE,
        adjustmentValue: 50.00,
        description: 'High demand summer season',
        isActive: true
      },
      {
        id: '950e8400-e29b-41d4-a716-446655440110',
        tenantId: boutiqueChainId,
        hotelId: '550e8400-e29b-41d4-a716-446655440020',
        roomTypeId: '650e8400-e29b-41d4-a716-446655440110', // Designer Room
        seasonName: 'Summer Peak',
        startDate: new Date('2025-06-01'),
        endDate: new Date('2025-08-31'),
        adjustmentType: RateAdjustmentType.PERCENTAGE,
        adjustmentValue: 40.00,
        description: 'High demand summer season',
        isActive: true
      },
      // Boutique Hotel District 1
      {
        id: '950e8400-e29b-41d4-a716-446655440111',
        tenantId: boutiqueChainId,
        hotelId: '550e8400-e29b-41d4-a716-446655440021',
        roomTypeId: '650e8400-e29b-41d4-a716-446655440111', // Artist Room
        seasonName: 'Summer Peak',
        startDate: new Date('2025-06-01'),
        endDate: new Date('2025-08-31'),
        adjustmentType: RateAdjustmentType.PERCENTAGE,
        adjustmentValue: 50.00,
        description: 'High demand summer season',
        isActive: true
      },
      {
        id: '950e8400-e29b-41d4-a716-446655440112',
        tenantId: boutiqueChainId,
        hotelId: '550e8400-e29b-41d4-a716-446655440021',
        roomTypeId: '650e8400-e29b-41d4-a716-446655440112', // Loft Room
        seasonName: 'Summer Peak',
        startDate: new Date('2025-06-01'),
        endDate: new Date('2025-08-31'),
        adjustmentType: RateAdjustmentType.PERCENTAGE,
        adjustmentValue: 40.00,
        description: 'High demand summer season',
        isActive: true
      },
      // Beachfront Lumiere Resort
      {
        id: '950e8400-e29b-41d4-a716-446655440113',
        tenantId: beachResortId,
        hotelId: '550e8400-e29b-41d4-a716-446655440030',
        roomTypeId: '650e8400-e29b-41d4-a716-446655440113', // Standard Room
        seasonName: 'Summer Peak',
        startDate: new Date('2025-06-01'),
        endDate: new Date('2025-08-31'),
        adjustmentType: RateAdjustmentType.PERCENTAGE,
        adjustmentValue: 50.00,
        description: 'High demand summer season',
        isActive: true
      },
      {
        id: '950e8400-e29b-41d4-a716-446655440114',
        tenantId: beachResortId,
        hotelId: '550e8400-e29b-41d4-a716-446655440030',
        roomTypeId: '650e8400-e29b-41d4-a716-446655440114', // Deluxe Room
        seasonName: 'Summer Peak',
        startDate: new Date('2025-06-01'),
        endDate: new Date('2025-08-31'),
        adjustmentType: RateAdjustmentType.PERCENTAGE,
        adjustmentValue: 40.00,
        description: 'High demand summer season',
        isActive: true
      },
      {
        id: '950e8400-e29b-41d4-a716-446655440115',
        tenantId: beachResortId,
        hotelId: '550e8400-e29b-41d4-a716-446655440030',
        roomTypeId: '650e8400-e29b-41d4-a716-446655440115', // Family Room
        seasonName: 'Summer Peak',
        startDate: new Date('2025-06-01'),
        endDate: new Date('2025-08-31'),
        adjustmentType: RateAdjustmentType.PERCENTAGE,
        adjustmentValue: 35.00,
        description: 'High demand summer season',
        isActive: true
      },
      // Winter Low - Sample for Marais only
      {
        id: '950e8400-e29b-41d4-a716-446655440116',
        tenantId: boutiqueChainId,
        hotelId: '550e8400-e29b-41d4-a716-446655440020',
        roomTypeId: '650e8400-e29b-41d4-a716-446655440109', // Cozy Room
        seasonName: 'Winter Low',
        startDate: new Date('2025-12-01'),
        endDate: new Date('2026-02-28'),
        adjustmentType: RateAdjustmentType.PERCENTAGE,
        adjustmentValue: -20.00,
        description: 'Low demand winter season',
        isActive: true
      },
      {
        id: '950e8400-e29b-41d4-a716-446655440117',
        tenantId: boutiqueChainId,
        hotelId: '550e8400-e29b-41d4-a716-446655440020',
        roomTypeId: '650e8400-e29b-41d4-a716-446655440110', // Designer Room
        seasonName: 'Winter Low',
        startDate: new Date('2025-12-01'),
        endDate: new Date('2026-02-28'),
        adjustmentType: RateAdjustmentType.PERCENTAGE,
        adjustmentValue: -15.00,
        description: 'Low demand winter season',
        isActive: true
      }
    ];

    await this.seasonalRateRepository.save(seasonalRates);
    this.logComplete('Seasonal Rates', seasonalRates.length);
  }

  private async seedPromotions(options?: any): Promise<void> {
    this.logStart('Promotions');

    const existingCount = await this.promotionRepository.count();
    if (existingCount > 0 && !options?.reset) {
      this.logSkip('Promotions', `${existingCount} records already exist`);
      return;
    }

    // Clear table if reset flag is set
    if (options?.reset && existingCount > 0) {
      await this.clearTable('promotions');
    }

    const grandChainId = '550e8400-e29b-41d4-a716-446655440001';
    const boutiqueChainId = '550e8400-e29b-41d4-a716-446655440002';
    const beachResortId = '550e8400-e29b-41d4-a716-446655440030';

    const promotions = [
      // Grand Hotel Hanoi - Promotions
      {
        id: '950e8400-e29b-41d4-a716-446655440201',
        tenantId: grandChainId,
        hotelId: '550e8400-e29b-41d4-a716-446655440010',
        code: 'PARIS15',
        name: 'Paris Early Bird',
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
        id: '950e8400-e29b-41d4-a716-446655440202',
        tenantId: grandChainId,
        hotelId: '550e8400-e29b-41d4-a716-446655440010',
        code: 'PARISLONGSTAY',
        name: 'Paris Long Stay',
        description: 'Extended stay offers 25% discount',
        discountType: RateAdjustmentType.PERCENTAGE,
        discountValue: 25.00,
        startDate: new Date('2025-01-01'),
        endDate: new Date('2025-12-31'),
        minimumStay: 7,
        usageLimit: 150,
        usageCount: 0,
        isActive: true,
      },
      // Grand Hotel Sai Gon - Promotions
      {
        id: '950e8400-e29b-41d4-a716-446655440203',
        tenantId: grandChainId,
        hotelId: '550e8400-e29b-41d4-a716-446655440011',
        code: 'LYON15',
        name: 'Lyon Early Bird',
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
        id: '950e8400-e29b-41d4-a716-446655440204',
        tenantId: grandChainId,
        hotelId: '550e8400-e29b-41d4-a716-446655440011',
        code: 'LYONWEEKEND',
        name: 'Lyon Weekend Special',
        description: 'Special weekend rates for 2+ nights',
        discountType: RateAdjustmentType.FIXED,
        discountValue: 500000.00,
        startDate: new Date('2025-01-01'),
        endDate: new Date('2025-12-31'),
        minimumStay: 2,
        usageLimit: 150,
        usageCount: 0,
        isActive: true,
      },
      // Grand Hotel Nice - Promotions
      {
        id: '950e8400-e29b-41d4-a716-446655440205',
        tenantId: grandChainId,
        hotelId: '550e8400-e29b-41d4-a716-446655440012',
        code: 'NICE20',
        name: 'Nice Beach Escape',
        description: 'Early booking discount 20% off',
        discountType: RateAdjustmentType.PERCENTAGE,
        discountValue: 20.00,
        startDate: new Date('2025-01-01'),
        endDate: new Date('2025-12-31'),
        minimumStay: 3,
        minimumAdvanceBookingDays: 30,
        usageLimit: 120,
        usageCount: 0,
        isActive: true,
      },
      {
        id: '950e8400-e29b-41d4-a716-446655440206',
        tenantId: grandChainId,
        hotelId: '550e8400-e29b-41d4-a716-446655440012',
        code: 'NICELONGSTAY',
        name: 'Nice Long Stay',
        description: 'Extended stay offers 30% discount',
        discountType: RateAdjustmentType.PERCENTAGE,
        discountValue: 30.00,
        startDate: new Date('2025-01-01'),
        endDate: new Date('2025-12-31'),
        minimumStay: 7,
        usageLimit: 100,
        usageCount: 0,
        isActive: true,
      },
      // Boutique Hotel Hoan Kiem - Promotions
      {
        id: '950e8400-e29b-41d4-a716-446655440207',
        tenantId: boutiqueChainId,
        hotelId: '550e8400-e29b-41d4-a716-446655440020',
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
        id: '950e8400-e29b-41d4-a716-446655440208',
        tenantId: boutiqueChainId,
        hotelId: '550e8400-e29b-41d4-a716-446655440020',
        code: 'WEEKEND50',
        name: 'Weekend Getaway',
        description: 'Special weekend rates for 2+ nights',
        discountType: RateAdjustmentType.FIXED,
        discountValue: 500000.00,
        startDate: new Date('2025-01-01'),
        endDate: new Date('2025-12-31'),
        minimumStay: 2,
        usageLimit: 150,
        usageCount: 0,
        isActive: true,
      },
      {
        id: '950e8400-e29b-41d4-a716-446655440209',
        tenantId: boutiqueChainId,
        hotelId: '550e8400-e29b-41d4-a716-446655440020',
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
      },
      // Boutique Hotel District 1 - Promotions
      {
        id: '950e8400-e29b-41d4-a716-446655440210',
        tenantId: boutiqueChainId,
        hotelId: '550e8400-e29b-41d4-a716-446655440021',
        code: 'MONTMARTRE15',
        name: 'Montmartre Early Bird',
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
        id: '950e8400-e29b-41d4-a716-446655440211',
        tenantId: boutiqueChainId,
        hotelId: '550e8400-e29b-41d4-a716-446655440021',
        code: 'MONTMARTREWEEKEND',
        name: 'Montmartre Weekend',
        description: 'Weekend special - 20% off',
        discountType: RateAdjustmentType.PERCENTAGE,
        discountValue: 20.00,
        startDate: new Date('2025-01-01'),
        endDate: new Date('2025-12-31'),
        minimumStay: 2,
        usageLimit: 120,
        usageCount: 0,
        isActive: true,
      },
      // Beachfront Lumiere Resort - Promotions
      {
        id: '950e8400-e29b-41d4-a716-446655440212',
        tenantId: beachResortId,
        hotelId: '550e8400-e29b-41d4-a716-446655440030',
        code: 'LUMIERE10',
        name: 'Lumière Early Booking',
        description: 'Book 30 days in advance and save 10%',
        discountType: RateAdjustmentType.PERCENTAGE,
        discountValue: 10.00,
        startDate: new Date('2025-01-01'),
        endDate: new Date('2025-12-31'),
        minimumStay: 2,
        minimumAdvanceBookingDays: 30,
        usageLimit: 150,
        usageCount: 0,
        isActive: true,
      },
      {
        id: '950e8400-e29b-41d4-a716-446655440213',
        tenantId: beachResortId,
        hotelId: '550e8400-e29b-41d4-a716-446655440030',
        code: 'LUMIEREFAMILY',
        name: 'Lumière Family Package',
        description: 'Family stays 5+ nights get 20% off',
        discountType: RateAdjustmentType.PERCENTAGE,
        discountValue: 20.00,
        startDate: new Date('2025-01-01'),
        endDate: new Date('2025-12-31'),
        minimumStay: 5,
        usageLimit: 100,
        usageCount: 0,
        isActive: true,
      }
    ];

    await this.promotionRepository.save(promotions);
    this.logComplete('Promotions', promotions.length);
  }

  private async seedChannelRateMappings(options?: any): Promise<void> {
    this.logStart('Channel Rate Mappings');

    const existingCount = await this.channelRateMappingRepository.count();
    if (existingCount > 0 && !options?.reset) {
      this.logSkip('Channel Rate Mappings', `${existingCount} records already exist`);
      return;
    }

    if (options?.reset && existingCount > 0) {
      await this.clearTable('channel_rate_mappings');
    }

    const grandChainId = '550e8400-e29b-41d4-a716-446655440001';
    const grandHotelHanoiId = '550e8400-e29b-41d4-a716-446655440010';
    const otaRatePlanId = '750e8400-e29b-41d4-a716-446655440010'; // OTA BAR Rate

    const mappings: Partial<ChannelRateMapping>[] = [
      {
        id: '950e8400-e29b-41d4-a716-446655440201',
        tenantId: grandChainId,
        hotelId: grandHotelHanoiId,
        ratePlanId: otaRatePlanId,
        channelName: 'Booking.com',
        isActive: true,
        pricingConfig: {
          markupType: 'PERCENTAGE',
          markupValue: 15,
          commissionIncluded: false,
        } as any,
      },
      {
        id: '950e8400-e29b-41d4-a716-446655440202',
        tenantId: grandChainId,
        hotelId: grandHotelHanoiId,
        ratePlanId: otaRatePlanId,
        channelName: 'Agoda',
        isActive: true,
        pricingConfig: {
          markupType: 'PERCENTAGE',
          markupValue: 18,
          commissionIncluded: false,
        } as any,
      },
      {
        id: '950e8400-e29b-41d4-a716-446655440203',
        tenantId: grandChainId,
        hotelId: grandHotelHanoiId,
        ratePlanId: otaRatePlanId,
        channelName: 'Traveloka',
        isActive: true,
        pricingConfig: {
          markupType: 'PERCENTAGE',
          markupValue: 12,
          commissionIncluded: false,
        } as any,
      },
    ];

    await this.channelRateMappingRepository.save(mappings);
    this.logComplete('Channel Rate Mappings', mappings.length);
  }
}