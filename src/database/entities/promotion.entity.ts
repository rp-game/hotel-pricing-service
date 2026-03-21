import { PromotionScope } from 'src/common/enums/promotion-scope.enum';
import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';

@Entity('promotions')
// Composite index for filtering by owner
@Index('promotions_tenantid_hotelid_idx', ['tenantId', 'hotelId'])
// Unique code per hotel (for HOTEL scope)
@Index('promotions_code_hotel_unique', ['tenantId', 'hotelId', 'code'], {
  unique: true,
  where: '"hotel_id" IS NOT NULL',
})
// Unique code per chain (for CHAIN scope)
@Index('promotions_code_chain_unique', ['tenantId', 'code'], {
  unique: true,
  where: '"hotel_id" IS NULL',
})
@Index('promotions_startdate_enddate_idx', ['startDate', 'endDate'])
@Index('promotions_isactive_idx', ['isActive'])
@Index('promotions_scope_idx', ['promotionScope'])
export class Promotion {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  tenantId: string;

  /**
   * NULL for CHAIN scope promotions.
   * Set for HOTEL scope promotions.
   */
  @Column({ type: 'uuid', nullable: true, name: 'hotel_id' })
  hotelId: string | null;

  /**
   * HOTEL = owned by a specific hotel, only visible to that hotel.
   * CHAIN = owned by a chain, inherited (read-only) by all hotels in the chain.
   */
  @Column({
    type: 'enum',
    enum: PromotionScope,
    default: PromotionScope.HOTEL,
    name: 'promotion_scope',
  })
  promotionScope: PromotionScope;

  @Column({ type: 'varchar', length: 100 })
  name: string;

  @Column({ type: 'varchar', length: 50 })
  code: string;

  @Column({ type: 'text', nullable: true })
  description: string;

  @Column({ type: 'date' })
  startDate: Date;

  @Column({ type: 'date' })
  endDate: Date;

  @Column({ type: 'varchar', length: 20 })
  discountType: string; // PERCENTAGE | FIXED | FREE_NIGHT

  @Column({ type: 'decimal', precision: 10, scale: 2 })
  discountValue: number;

  @Column({ type: 'int', nullable: true, name: 'free_night_stay_required' })
  freeNightStayRequired: number | null;

  @Column({ type: 'int', nullable: true, name: 'free_night_count', default: 1 })
  freeNightCount: number | null;

  @Column({ type: 'jsonb', nullable: true })
  applicableRoomTypes: string[];

  @Column({ type: 'jsonb', nullable: true })
  applicableChannels: string[];

  @Column({ type: 'int', nullable: true })
  minimumStay: number;

  @Column({ type: 'int', nullable: true })
  maximumStay: number;

  @Column({ type: 'int', nullable: true })
  minimumAdvanceBookingDays: number;

  @Column({ type: 'int', nullable: true })
  maximumAdvanceBookingDays: number;

  @Column({ type: 'jsonb', nullable: true })
  blackoutDates: Date[];

  @Column({ type: 'int', default: 0 })
  usageLimit: number;

  @Column({ type: 'int', default: 0 })
  usageCount: number;

  @Column({ type: 'int', nullable: true, name: 'max_usage_per_customer' })
  maxUsagePerCustomer: number | null;

  @Column({ type: 'varchar', length: 5, nullable: true, name: 'flash_sale_start_time' })
  flashSaleStartTime: string | null;

  @Column({ type: 'varchar', length: 5, nullable: true, name: 'flash_sale_end_time' })
  flashSaleEndTime: string | null;

  @Column({ type: 'jsonb', nullable: true })
  conditions: {
    minNights?: number;
    minGuests?: number;
    roomTypes?: string[];
    channels?: string[];
    minRooms?: number;
  };

  @Column({ default: true })
  isActive: boolean;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
