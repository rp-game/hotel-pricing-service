import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { RatesModule } from './rates/rates.module';
import { RatePlansModule } from './rate-plans/rate-plans.module';
import { PromotionsModule } from './promotions/promotions.module';
import { VouchersModule } from './vouchers/vouchers.module';
import { YieldManagementModule } from './yield-management/yield-management.module';
import { AnalyticsModule } from './analytics/analytics.module';
import { EventsModule } from './events/events.module';
import { CacheModule } from './cache/cache.module';
import { DatabaseModule } from './database/database.module';
import { RoomMovePricingModule } from './room-move-pricing/room-move-pricing.module';
import { RoomTypeBaseRatesModule } from './room-type-base-rates/room-type-base-rates.module';
import { SeasonalAdjustmentsModule } from './seasonal-adjustments/seasonal-adjustments.module';
import { DateSpecificRatesModule } from './date-specific-rates/date-specific-rates.module';
import { ExtraPersonChargesModule } from './extra-person-charges/extra-person-charges.module';
import { MealPlanRatesModule } from './meal-plan-rates/meal-plan-rates.module';
import { LosDiscountsModule } from './los-discounts/los-discounts.module';
import { ChannelPricingModule } from './channel-pricing/channel-pricing.module';
import { HourlyPricingModule } from './hourly-pricing/hourly-pricing.module';
import { TypeOrmModule } from '@nestjs/typeorm';
import * as entities from './database/entities';
import { SeedingModule } from './database/seeders/seeding.module';
import { DbOperationsModule } from './database/db-operations.module';
import { PricingAuditModule } from './common/pricing-audit.module';
import { ScheduleModule } from '@nestjs/schedule';
import { RatePlanExtensionModule } from './rate-plan-extension/rate-plan-extension.module';
import { RoomTypeWeeklyPricingModule } from './room-type-weekly-pricing/room-type-weekly-pricing.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true, // Makes ConfigModule available globally
    }),
    ScheduleModule.forRoot(),
    ClientsModule.registerAsync([
      {
        name: 'PRICING_SERVICE',
        inject: [ConfigService],
        useFactory: (configService: ConfigService) => ({
          transport: Transport.NATS,
          options: {
            servers: [configService.get<string>('NATS_URL', 'nats://nats:4222')],
          },
        }),
      },
    ]),
    DatabaseModule,
    RatesModule,
    RatePlansModule,
    PromotionsModule,
    VouchersModule,
    YieldManagementModule,
    AnalyticsModule,
    EventsModule,
    CacheModule,
    RoomMovePricingModule,
    RoomTypeBaseRatesModule,
    SeasonalAdjustmentsModule,
    DateSpecificRatesModule,
    ExtraPersonChargesModule,
    MealPlanRatesModule,
    LosDiscountsModule,
    ChannelPricingModule,
    HourlyPricingModule,
    SeedingModule,
    DbOperationsModule,
    PricingAuditModule,
    RatePlanExtensionModule,
    RoomTypeWeeklyPricingModule,
  ],
  controllers: [],
  providers: [],
})
export class AppModule {}
