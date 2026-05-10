import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { RatesNatsController } from './rates-nats.controller';
import { RatesService } from './rates.service';
import { RatePlanPricingDetailService } from './rate-plan-pricing-detail.service';
import { RatePlanPricing } from '../database/entities/rate-plan-pricing.entity';
import { SeasonalRate } from '../database/entities/seasonal-rate.entity';
import { DynamicPricingRule } from '../database/entities/dynamic-pricing-rule.entity';
import { OccupancyData } from '../database/entities/occupancy-data.entity';
import { Promotion } from '../database/entities/promotion.entity';
import { ChannelRateOverride } from '../database/entities/channel-rate-override.entity';
import { RatePlan } from '../database/entities/rate-plan.entity';
import { YieldManagementModule } from '../yield-management/yield-management.module';
import { RatePlansModule } from '../rate-plans/rate-plans.module';
import { RoomTypeBaseRatesModule } from '../room-type-base-rates/room-type-base-rates.module';
import { SeasonalAdjustmentsModule } from '../seasonal-adjustments/seasonal-adjustments.module';
import { HourlyPricingModule } from '../hourly-pricing/hourly-pricing.module';
import { RatePlanExtensionModule } from '../rate-plan-extension/rate-plan-extension.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([RatePlanPricing, SeasonalRate, DynamicPricingRule, OccupancyData, Promotion, ChannelRateOverride, RatePlan]),
    YieldManagementModule,
    RatePlansModule,
    RoomTypeBaseRatesModule,
    SeasonalAdjustmentsModule,
    HourlyPricingModule,
    RatePlanExtensionModule,
    ClientsModule.registerAsync([
      {
        name: 'CHANNEL_SERVICE',
        imports: [ConfigModule],
        useFactory: (configService: ConfigService) => ({
          transport: Transport.NATS,
          options: {
            servers: [configService.get<string>('NATS_URL', 'nats://nats:4222')],
          },
        }),
        inject: [ConfigService],
      },
      {
        name: 'INVENTORY_SERVICE',
        imports: [ConfigModule],
        useFactory: (configService: ConfigService) => ({
          transport: Transport.NATS,
          options: {
            servers: [configService.get<string>('NATS_URL', 'nats://nats:4222')],
          },
        }),
        inject: [ConfigService],
      },
    ]),
  ],
  controllers: [RatesNatsController],
  providers: [RatesService, RatePlanPricingDetailService],
  exports: [RatesService, RatePlanPricingDetailService],
})
export class RatesModule {}
