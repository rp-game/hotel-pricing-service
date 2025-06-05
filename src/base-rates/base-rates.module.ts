import { Module } from '@nestjs/common';
import { BaseRatesController } from './base-rates.controller';
import { BaseRatesService } from './base-rates.service';

@Module({
  controllers: [BaseRatesController],
  providers: [BaseRatesService],
  exports: [BaseRatesService],
})
export class BaseRatesModule {}
