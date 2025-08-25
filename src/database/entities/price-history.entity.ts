import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

@Entity()
@Index('price_history_tenantid_hotelid_idx', ['tenantId', 'hotelId'])
@Index('price_history_roomtypeid_idx', ['roomTypeId'])
@Index('price_history_date_idx', ['date'])
export class PriceHistory {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  tenantId: string;

  @Column({ type: 'uuid' })
  hotelId: string;

  @Column({ type: 'uuid' })
  roomTypeId: string;

  @Column({ type: 'date' })
  date: Date;

  @Column({ type: 'decimal', precision: 10, scale: 2 })
  basePrice: number;

  @Column({ type: 'decimal', precision: 10, scale: 2 })
  finalPrice: number;

  @Column({ type: 'jsonb', nullable: true })
  priceComponents: any;

  @Column({ type: 'varchar', length: 50, nullable: true })
  channel: string;

  @Column({ type: 'varchar', length: 50, nullable: true })
  promotionCode: string;

  // Room move pricing fields
  @Column({ type: 'varchar', length: 50, nullable: true })
  eventType: string; // 'ROOM_MOVE_PRICING', 'RATE_CHANGE', etc.

  @Column({ type: 'decimal', precision: 10, scale: 2, nullable: true })
  oldPrice: number;

  @Column({ type: 'decimal', precision: 10, scale: 2, nullable: true })
  newPrice: number;

  @Column({ type: 'decimal', precision: 10, scale: 2, nullable: true })
  priceDifference: number;

  @Column({ type: 'text', nullable: true })
  reason: string;

  @Column({ type: 'jsonb', nullable: true })
  metadata: any;

  @CreateDateColumn()
  createdAt: Date;
}
