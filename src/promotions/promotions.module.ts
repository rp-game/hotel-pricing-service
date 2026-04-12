import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { PromotionsNatsController } from './promotions-nats.controller';
import { PromotionsService } from './promotions.service';
import { Promotion } from '../database/entities/promotion.entity';
import { PromotionUsage } from '../database/entities/promotion-usage.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([Promotion, PromotionUsage]),
    ClientsModule.registerAsync([
      {
        name: 'NATS_SERVICE',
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
  controllers: [PromotionsNatsController],
  providers: [PromotionsService],
  exports: [PromotionsService],
})
export class PromotionsModule {}
