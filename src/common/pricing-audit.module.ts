import { Global, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { PricingAuditLog } from '../database/entities/pricing-audit-log.entity';
import { PricingAuditService } from './pricing-audit.service';
import { PricingAuditLogNatsController } from './pricing-audit-log.nats.controller';

@Global()
@Module({
  imports: [
    TypeOrmModule.forFeature([PricingAuditLog]),
    ClientsModule.registerAsync([
      {
        name: 'AUDIT_NATS',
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
  controllers: [PricingAuditLogNatsController],
  providers: [PricingAuditService],
  exports: [PricingAuditService],
})
export class PricingAuditModule {}
