import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { VouchersNatsController } from './vouchers-nats.controller';
import { VouchersService } from './vouchers.service';
import { Voucher } from '../database/entities/voucher.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Voucher])],
  controllers: [VouchersNatsController],
  providers: [VouchersService],
  exports: [VouchersService],
})
export class VouchersModule {}
