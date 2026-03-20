import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { RatePlan } from '../database/entities/rate-plan.entity';
import { ChannelRateMapping } from '../database/entities/channel-rate-mapping.entity';
import { RatePlanHistory } from '../database/entities/rate-plan-history.entity';
import { RatePlanService } from './rate-plan.service';
import { RatePlansNatsController } from './rate-plans-nats.controller';

@Module({
  imports: [
    TypeOrmModule.forFeature([RatePlan, ChannelRateMapping, RatePlanHistory]),
    ClientsModule.registerAsync([
      {
        name: 'NATS_SERVICE',
        imports: [ConfigModule],
        inject: [ConfigService],
        useFactory: (configService: ConfigService) => ({
          transport: Transport.NATS,
          options: {
            servers: [configService.get<string>('NATS_URL', 'nats://nats:4222')],
          },
        }),
      },
    ]),
  ],
  controllers: [RatePlansNatsController],
  providers: [RatePlanService],
  exports: [RatePlanService],
})
export class RatePlansModule {}
