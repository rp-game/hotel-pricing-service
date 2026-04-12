import { Injectable, Logger, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Like } from 'typeorm';
import { randomBytes } from 'crypto';
import { Voucher } from '../database/entities/voucher.entity';
import {
  CreateVoucherNatsRequest,
  CreateVoucherBatchNatsRequest,
  GetVouchersNatsRequest,
  GetVoucherByIdNatsRequest,
  UpdateVoucherNatsRequest,
  DeleteVoucherNatsRequest,
  ValidateVoucherNatsRequest,
  ValidateVoucherResponse,
  UseVoucherNatsRequest,
  UnuseVoucherNatsRequest,
} from '@hotel/contracts/pricing';

@Injectable()
export class VouchersService {
  private readonly logger = new Logger(VouchersService.name);

  constructor(
    @InjectRepository(Voucher)
    private readonly voucherRepository: Repository<Voucher>,
  ) {}

  private toDto(v: Voucher) {
    return {
      id: v.id,
      tenantId: v.tenantId,
      hotelId: v.hotelId ?? undefined,
      code: v.code,
      batchId: v.batchId ?? undefined,
      type: v.type,
      value: Number(v.value),
      minBookingAmount: v.minBookingAmount ? Number(v.minBookingAmount) : undefined,
      applicableRoomTypes: v.applicableRoomTypes ?? undefined,
      validFrom: v.validFrom instanceof Date ? v.validFrom.toISOString().split('T')[0] : v.validFrom,
      validTo: v.validTo instanceof Date ? v.validTo.toISOString().split('T')[0] : v.validTo,
      status: v.status,
      issuedToCustomerId: v.issuedToCustomerId ?? undefined,
      usedByCustomerId: v.usedByCustomerId ?? undefined,
      usedInBookingId: v.usedInBookingId ?? undefined,
      usedAt: v.usedAt ? v.usedAt.toISOString() : undefined,
      source: v.source ?? undefined,
      notes: v.notes ?? undefined,
      createdBy: v.createdBy,
      createdAt: v.createdAt instanceof Date ? v.createdAt.toISOString() : v.createdAt,
      updatedAt: v.updatedAt instanceof Date ? v.updatedAt.toISOString() : v.updatedAt,
    };
  }

  private generateCode(prefix: string): string {
    const suffix = randomBytes(4).toString('hex').toUpperCase().substring(0, 6);
    return `${prefix}-${suffix}`;
  }

  async createVoucher(req: CreateVoucherNatsRequest) {
    const code = req.code.toUpperCase();

    const existing = await this.voucherRepository.findOne({
      where: { tenantId: req.tenantId, code },
    });
    if (existing && existing.status !== 'CANCELLED') {
      throw new BadRequestException(`Voucher code '${code}' already exists`);
    }

    const voucher = this.voucherRepository.create({
      tenantId: req.tenantId,
      hotelId: req.hotelId || null,
      code,
      type: req.type,
      value: req.value,
      minBookingAmount: req.minBookingAmount ?? null,
      applicableRoomTypes: req.applicableRoomTypes ?? null,
      validFrom: new Date(req.validFrom),
      validTo: new Date(req.validTo),
      issuedToCustomerId: req.issuedToCustomerId ?? null,
      source: req.source ?? null,
      notes: req.notes ?? null,
      createdBy: req.createdBy,
      status: 'ACTIVE',
    });

    const saved = await this.voucherRepository.save(voucher);
    return this.toDto(saved);
  }

  async createBatch(req: CreateVoucherBatchNatsRequest) {
    const batchId = randomBytes(16).toString('hex');
    const prefix = req.prefix.toUpperCase();
    const vouchers: Voucher[] = [];

    for (let i = 0; i < req.count; i++) {
      let code: string;
      let attempts = 0;
      // Retry loop for unique code generation
      while (true) {
        code = this.generateCode(prefix);
        const existing = await this.voucherRepository.findOne({
          where: { tenantId: req.tenantId, code },
        });
        if (!existing) break;
        attempts++;
        if (attempts > 10) throw new BadRequestException('Failed to generate unique voucher codes');
      }

      const voucher = this.voucherRepository.create({
        tenantId: req.tenantId,
        hotelId: req.hotelId || null,
        code,
        batchId,
        type: req.type,
        value: req.value,
        minBookingAmount: req.minBookingAmount ?? null,
        applicableRoomTypes: req.applicableRoomTypes ?? null,
        validFrom: new Date(req.validFrom),
        validTo: new Date(req.validTo),
        source: req.source ?? null,
        createdBy: req.createdBy,
        status: 'ACTIVE',
      });

      const saved = await this.voucherRepository.save(voucher);
      vouchers.push(saved);
    }

    return {
      created: vouchers.length,
      batchId,
      vouchers: vouchers.map(v => this.toDto(v)),
    };
  }

  async findAll(req: GetVouchersNatsRequest) {
    const page = req.page || 1;
    const limit = req.limit || 20;
    const where: any = { tenantId: req.tenantId };

    if (req.hotelId) where.hotelId = req.hotelId;
    if (req.status) where.status = req.status;
    if (req.batchId) where.batchId = req.batchId;
    if (req.source) where.source = req.source;
    if (req.search) where.code = Like(`%${req.search.toUpperCase()}%`);

    const [data, total] = await this.voucherRepository.findAndCount({
      where,
      order: { createdAt: 'DESC' },
      skip: (page - 1) * limit,
      take: limit,
    });

    return {
      data: data.map(v => this.toDto(v)),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  async findOne(req: GetVoucherByIdNatsRequest) {
    const voucher = await this.voucherRepository.findOne({
      where: { id: req.id, tenantId: req.tenantId },
    });
    if (!voucher) throw new NotFoundException(`Voucher ${req.id} not found`);
    return this.toDto(voucher);
  }

  async update(req: UpdateVoucherNatsRequest) {
    const voucher = await this.voucherRepository.findOne({
      where: { id: req.id, tenantId: req.tenantId },
    });
    if (!voucher) throw new NotFoundException(`Voucher ${req.id} not found`);
    if (voucher.status !== 'ACTIVE') {
      throw new BadRequestException(`Cannot update voucher in status ${voucher.status}`);
    }

    if (req.value !== undefined) voucher.value = req.value;
    if (req.minBookingAmount !== undefined) voucher.minBookingAmount = req.minBookingAmount;
    if (req.applicableRoomTypes !== undefined) voucher.applicableRoomTypes = req.applicableRoomTypes;
    if (req.validFrom !== undefined) voucher.validFrom = new Date(req.validFrom);
    if (req.validTo !== undefined) voucher.validTo = new Date(req.validTo);
    if (req.issuedToCustomerId !== undefined) voucher.issuedToCustomerId = req.issuedToCustomerId;
    if (req.notes !== undefined) voucher.notes = req.notes;

    const saved = await this.voucherRepository.save(voucher);
    return this.toDto(saved);
  }

  async delete(req: DeleteVoucherNatsRequest) {
    const voucher = await this.voucherRepository.findOne({
      where: { id: req.id, tenantId: req.tenantId },
    });
    if (!voucher) throw new NotFoundException(`Voucher ${req.id} not found`);

    voucher.status = 'CANCELLED';
    await this.voucherRepository.save(voucher);
    return { id: voucher.id, status: voucher.status };
  }

  async validateVoucher(req: ValidateVoucherNatsRequest): Promise<ValidateVoucherResponse> {
    const code = req.voucherCode.toUpperCase();
    const voucher = await this.voucherRepository.findOne({
      where: { tenantId: req.tenantId, code, status: 'ACTIVE' },
    });

    if (!voucher) {
      return { isValid: false, voucherCode: req.voucherCode, message: 'Voucher not found or not active' };
    }

    // Check hotel scope
    if (voucher.hotelId && voucher.hotelId !== req.hotelId) {
      return { isValid: false, voucherCode: req.voucherCode, message: 'Voucher not valid for this hotel' };
    }

    // Check date range
    const now = new Date();
    if (now < new Date(voucher.validFrom) || now > new Date(voucher.validTo)) {
      return { isValid: false, voucherCode: req.voucherCode, message: 'Voucher has expired or not yet valid' };
    }

    // Check customer ownership
    if (voucher.issuedToCustomerId && req.customerId && voucher.issuedToCustomerId !== req.customerId) {
      return { isValid: false, voucherCode: req.voucherCode, message: 'This voucher was issued to a different customer' };
    }

    // Check min booking amount
    if (voucher.minBookingAmount && req.bookingAmount && req.bookingAmount < Number(voucher.minBookingAmount)) {
      return { isValid: false, voucherCode: req.voucherCode, message: `Minimum booking amount: ${voucher.minBookingAmount}` };
    }

    // Check room type
    if (voucher.applicableRoomTypes?.length && req.roomTypeId && !voucher.applicableRoomTypes.includes(req.roomTypeId)) {
      return { isValid: false, voucherCode: req.voucherCode, message: 'Voucher not valid for this room type' };
    }

    // Calculate discount
    const bookingAmount = req.bookingAmount || 0;
    let applicableAmount = 0;
    if (voucher.type === 'VALUE' || voucher.type === 'DISCOUNT_FIXED') {
      applicableAmount = Number(voucher.value);
    } else if (voucher.type === 'DISCOUNT_PERCENT') {
      applicableAmount = (bookingAmount * Number(voucher.value)) / 100;
    }
    applicableAmount = Math.min(applicableAmount, bookingAmount || applicableAmount);

    return {
      isValid: true,
      voucherId: voucher.id,
      voucherCode: voucher.code,
      type: voucher.type as any,
      value: Number(voucher.value),
      applicableAmount,
      finalAmount: Math.max(0, bookingAmount - applicableAmount),
      message: `Voucher '${voucher.code}' applied successfully`,
    };
  }

  async useVoucher(req: UseVoucherNatsRequest) {
    const voucher = await this.voucherRepository.findOne({
      where: { id: req.voucherId, tenantId: req.tenantId, status: 'ACTIVE' },
    });
    if (!voucher) throw new NotFoundException(`Voucher ${req.voucherId} not found or not active`);

    voucher.status = 'USED';
    voucher.usedByCustomerId = req.customerId || null;
    voucher.usedInBookingId = req.bookingId;
    voucher.usedAt = new Date();
    await this.voucherRepository.save(voucher);

    return { voucherId: voucher.id, status: voucher.status };
  }

  async unuseVoucher(req: UnuseVoucherNatsRequest) {
    const voucher = await this.voucherRepository.findOne({
      where: { id: req.voucherId, tenantId: req.tenantId, usedInBookingId: req.bookingId },
    });
    if (!voucher) {
      this.logger.warn(`No voucher found for unuse: ${req.voucherId} booking=${req.bookingId}`);
      return { voucherId: req.voucherId, status: 'NOT_FOUND' };
    }

    voucher.status = 'ACTIVE';
    voucher.usedByCustomerId = null;
    voucher.usedInBookingId = null;
    voucher.usedAt = null;
    await this.voucherRepository.save(voucher);

    this.logger.log(`Voucher ${voucher.id} reverted to ACTIVE (booking ${req.bookingId} cancelled)`);
    return { voucherId: voucher.id, status: voucher.status };
  }
}
