import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AnalyticsService } from './analytics.service';
import { OccupancyData } from 'src/database/entities/occupancy-data.entity';
import { Promotion } from 'src/database/entities/promotion.entity';
import { OccupancyDataRepository, PromotionRepository } from 'src/database/repositories';

@Module({
  imports: [
    TypeOrmModule.forFeature([OccupancyData, Promotion]),
  ],
  controllers: [],
  providers: [
    AnalyticsService,
    OccupancyDataRepository,
    PromotionRepository,
  ],
  exports: [AnalyticsService],
})
export class AnalyticsModule {}
