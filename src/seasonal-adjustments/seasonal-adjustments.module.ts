import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SeasonalRate } from '../database/entities/seasonal-rate.entity';
import { SeasonalAdjustmentsService } from './seasonal-adjustments.service';
import { SeasonalAdjustmentsRepository } from './seasonal-adjustments.repository';
import { SeasonalAdjustmentsNatsController } from './seasonal-adjustments-nats.controller';

@Module({
  imports: [TypeOrmModule.forFeature([SeasonalRate])],
  controllers: [SeasonalAdjustmentsNatsController],
  providers: [SeasonalAdjustmentsService, SeasonalAdjustmentsRepository],
  exports: [SeasonalAdjustmentsService, SeasonalAdjustmentsRepository],
})
export class SeasonalAdjustmentsModule {}
