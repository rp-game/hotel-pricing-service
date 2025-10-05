import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { RatesModule } from './rates/rates.module';
import { RatePlansModule } from './rate-plans/rate-plans.module';
import { PromotionsModule } from './promotions/promotions.module';
import { BaseRatesModule } from './base-rates/base-rates.module';
import { YieldManagementModule } from './yield-management/yield-management.module';
import { AnalyticsModule } from './analytics/analytics.module';
import { EventsModule } from './events/events.module';
import { CacheModule } from './cache/cache.module';
import { DatabaseModule } from './database/database.module';
import { RoomMovePricingModule } from './room-move-pricing/room-move-pricing.module';
import { RoomTypeBaseRatesModule } from './room-type-base-rates/room-type-base-rates.module';
import { SeasonalAdjustmentsModule } from './seasonal-adjustments/seasonal-adjustments.module';
import { TypeOrmModule } from '@nestjs/typeorm';
import * as entities from './database/entities';
import { SeedingModule } from './database/seeders/seeding.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true, // Makes ConfigModule available globally
    }),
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
    BaseRatesModule,
    YieldManagementModule,
    AnalyticsModule,
    EventsModule,
    CacheModule,
    RoomMovePricingModule,
    RoomTypeBaseRatesModule,
    SeasonalAdjustmentsModule,
    SeedingModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
