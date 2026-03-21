import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { VouchersService } from './vouchers.service';
import {
  CreateVoucherNatsRequest,
  CreateVoucherBatchNatsRequest,
  GetVouchersNatsRequest,
  GetVoucherByIdNatsRequest,
  UpdateVoucherNatsRequest,
  DeleteVoucherNatsRequest,
  ValidateVoucherNatsRequest,
  UseVoucherNatsRequest,
  UnuseVoucherNatsRequest,
} from '@hotel/contracts/pricing';
import { NatsResponseHelper } from '../common/nats-response.helper';

@Controller()
export class VouchersNatsController {
  private readonly logger = new Logger(VouchersNatsController.name);

  constructor(private readonly vouchersService: VouchersService) {}

  @MessagePattern('pricing.vouchers.create')
  async handleCreate(@Payload() data: CreateVoucherNatsRequest): Promise<any> {
    this.logger.log(`NATS create voucher: code=${data.code} tenant=${data.tenantId}`);
    try {
      const result = await this.vouchersService.createVoucher(data);
      return NatsResponseHelper.success(result);
    } catch (error) {
      this.logger.error(`Failed to create voucher: ${error.message}`);
      return NatsResponseHelper.fromError(error);
    }
  }

  @MessagePattern('pricing.vouchers.create_batch')
  async handleCreateBatch(@Payload() data: CreateVoucherBatchNatsRequest): Promise<any> {
    this.logger.log(`NATS create voucher batch: prefix=${data.prefix} count=${data.count}`);
    try {
      const result = await this.vouchersService.createBatch(data);
      return NatsResponseHelper.success(result);
    } catch (error) {
      this.logger.error(`Failed to create voucher batch: ${error.message}`);
      return NatsResponseHelper.fromError(error);
    }
  }

  @MessagePattern('pricing.vouchers.find_all')
  async handleFindAll(@Payload() data: GetVouchersNatsRequest): Promise<any> {
    try {
      const result = await this.vouchersService.findAll(data);
      return NatsResponseHelper.success(result);
    } catch (error) {
      this.logger.error(`Failed to list vouchers: ${error.message}`);
      return NatsResponseHelper.fromError(error);
    }
  }

  @MessagePattern('pricing.vouchers.find_one')
  async handleFindOne(@Payload() data: GetVoucherByIdNatsRequest): Promise<any> {
    try {
      const result = await this.vouchersService.findOne(data);
      return NatsResponseHelper.success(result);
    } catch (error) {
      this.logger.error(`Failed to get voucher: ${error.message}`);
      return NatsResponseHelper.fromError(error);
    }
  }

  @MessagePattern('pricing.vouchers.update')
  async handleUpdate(@Payload() data: UpdateVoucherNatsRequest): Promise<any> {
    this.logger.log(`NATS update voucher: id=${data.id}`);
    try {
      const result = await this.vouchersService.update(data);
      return NatsResponseHelper.success(result);
    } catch (error) {
      this.logger.error(`Failed to update voucher: ${error.message}`);
      return NatsResponseHelper.fromError(error);
    }
  }

  @MessagePattern('pricing.vouchers.delete')
  async handleDelete(@Payload() data: DeleteVoucherNatsRequest): Promise<any> {
    this.logger.log(`NATS delete voucher: id=${data.id}`);
    try {
      const result = await this.vouchersService.delete(data);
      return NatsResponseHelper.success(result);
    } catch (error) {
      this.logger.error(`Failed to delete voucher: ${error.message}`);
      return NatsResponseHelper.fromError(error);
    }
  }

  @MessagePattern('pricing.vouchers.validate')
  async handleValidate(@Payload() data: ValidateVoucherNatsRequest): Promise<any> {
    this.logger.log(`NATS validate voucher: code=${data.voucherCode} tenant=${data.tenantId}`);
    try {
      const result = await this.vouchersService.validateVoucher(data);
      return NatsResponseHelper.success(result);
    } catch (error) {
      this.logger.error(`Failed to validate voucher: ${error.message}`);
      return NatsResponseHelper.fromError(error);
    }
  }

  @MessagePattern('pricing.vouchers.use')
  async handleUse(@Payload() data: UseVoucherNatsRequest): Promise<any> {
    this.logger.log(`NATS use voucher: id=${data.voucherId} booking=${data.bookingId}`);
    try {
      const result = await this.vouchersService.useVoucher(data);
      return NatsResponseHelper.success(result);
    } catch (error) {
      this.logger.error(`Failed to use voucher: ${error.message}`);
      return NatsResponseHelper.fromError(error);
    }
  }

  @MessagePattern('pricing.vouchers.unuse')
  async handleUnuse(@Payload() data: UnuseVoucherNatsRequest): Promise<any> {
    this.logger.log(`NATS unuse voucher: id=${data.voucherId} booking=${data.bookingId}`);
    try {
      const result = await this.vouchersService.unuseVoucher(data);
      return NatsResponseHelper.success(result);
    } catch (error) {
      this.logger.error(`Failed to unuse voucher: ${error.message}`);
      return NatsResponseHelper.fromError(error);
    }
  }
}
