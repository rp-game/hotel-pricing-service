import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { RatesModule } from './rates/rates.module';
import { PromotionsModule } from './promotions/promotions.module';
import { BaseRatesModule } from './base-rates/base-rates.module';
import { YieldManagementModule } from './yield-management/yield-management.module';
import { AnalyticsModule } from './analytics/analytics.module';
import { EventsModule } from './events/events.module';
import { CacheModule } from './cache/cache.module';
import { DatabaseModule } from './database/database.module';
import { TypeOrmModule } from '@nestjs/typeorm';
import * as entities from './database/entities';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true, // Makes ConfigModule available globally
    }),
    DatabaseModule,
    RatesModule,
    PromotionsModule,
    BaseRatesModule,
    YieldManagementModule,
    AnalyticsModule,
    EventsModule,
    CacheModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
