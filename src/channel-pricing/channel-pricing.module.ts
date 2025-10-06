import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ChannelRateMapping } from '../database/entities/channel-rate-mapping.entity';
import { ChannelPricingService } from './channel-pricing.service';
import { ChannelPricingNatsController } from './channel-pricing-nats.controller';

@Module({
  imports: [TypeOrmModule.forFeature([ChannelRateMapping])],
  controllers: [ChannelPricingNatsController],
  providers: [ChannelPricingService],
  exports: [ChannelPricingService],
})
export class ChannelPricingModule {}
