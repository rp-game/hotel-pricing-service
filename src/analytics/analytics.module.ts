import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AnalyticsController } from './analytics.controller';
import { AnalyticsService } from './analytics.service';
import { OccupancyData } from 'src/database/entities/occupancy-data.entity';
import { BaseRate } from 'src/database/entities/base-rate.entity';
import { Promotion } from 'src/database/entities/promotion.entity';
import { OccupancyDataRepository, BaseRateRepository, PromotionRepository } from 'src/database/repositories';

@Module({
  imports: [
    TypeOrmModule.forFeature([OccupancyData, BaseRate, Promotion]),
  ],
  controllers: [AnalyticsController],
  providers: [
    AnalyticsService,
    OccupancyDataRepository,
    BaseRateRepository,
    PromotionRepository,
  ],
  exports: [AnalyticsService],
})
export class AnalyticsModule {}
