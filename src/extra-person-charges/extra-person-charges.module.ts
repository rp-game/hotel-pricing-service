import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ExtraPersonCharge } from '../database/entities/extra-person-charge.entity';
import { ExtraPersonChargesService } from './extra-person-charges.service';
import { ExtraPersonChargesRepository } from './extra-person-charges.repository';
import { ExtraPersonChargesNatsController } from './extra-person-charges-nats.controller';

@Module({
  imports: [TypeOrmModule.forFeature([ExtraPersonCharge])],
  controllers: [ExtraPersonChargesNatsController],
  providers: [ExtraPersonChargesService, ExtraPersonChargesRepository],
  exports: [ExtraPersonChargesService],
})
export class ExtraPersonChargesModule {}
