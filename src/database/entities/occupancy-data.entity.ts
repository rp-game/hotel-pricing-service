import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';

@Entity('occupancy_data')
export class OccupancyData {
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

  @Column({ type: 'int' })
  totalRooms: number;

  @Column({ type: 'int' })
  occupiedRooms: number;

  @Column({ type: 'decimal', precision: 5, scale: 2 })
  occupancyPercentage: number;

  @Column({ type: 'jsonb', nullable: true })
  bookingDetails: any;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
