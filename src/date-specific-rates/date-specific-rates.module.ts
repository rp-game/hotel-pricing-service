import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DateSpecificRate } from '../database/entities/date-specific-rate.entity';
import { DateSpecificRatesService } from './date-specific-rates.service';
import { DateSpecificRatesRepository } from './date-specific-rates.repository';
import { DateSpecificRatesNatsController } from './date-specific-rates-nats.controller';

@Module({
  imports: [TypeOrmModule.forFeature([DateSpecificRate])],
  controllers: [DateSpecificRatesNatsController],
  providers: [DateSpecificRatesService, DateSpecificRatesRepository],
  exports: [DateSpecificRatesService],
})
export class DateSpecificRatesModule {}
