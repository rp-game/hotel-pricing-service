import { Repository } from 'typeorm';
import { OccupancyData } from '../entities/occupancy-data.entity';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';

@Injectable()
export class OccupancyDataRepository {
  constructor(
    @InjectRepository(OccupancyData)
    private repository: Repository<OccupancyData>,
  ) {}
  /**
   * Find occupancy data by hotel ID and room type ID for a date range
   * @param hotelId Hotel ID
   * @param roomTypeId Room type ID
   * @param startDate Start date
   * @param endDate End date
   * @returns Occupancy data
   */
  async findByDateRange(
    hotelId: string,
    roomTypeId: string,
    startDate: Date,
    endDate: Date,
  ): Promise<OccupancyData[]> {
    return this.repository.createQueryBuilder('occupancyData')
      .where('occupancyData.hotelId = :hotelId', { hotelId })
      .andWhere('occupancyData.roomTypeId = :roomTypeId', { roomTypeId })
      .andWhere('occupancyData.date >= :startDate', { startDate })
      .andWhere('occupancyData.date <= :endDate', { endDate })
      .orderBy('occupancyData.date', 'ASC')
      .getMany();
  }

  /**
   * Find occupancy data for a specific date
   * @param hotelId Hotel ID
   * @param roomTypeId Room type ID
   * @param date Date
   * @returns Occupancy data
   */
  async findByDate(
    hotelId: string,
    roomTypeId: string,
    date: Date,
  ): Promise<OccupancyData> {
    return this.repository.createQueryBuilder('occupancyData')
      .where('occupancyData.hotelId = :hotelId', { hotelId })
      .andWhere('occupancyData.roomTypeId = :roomTypeId', { roomTypeId })
      .andWhere('occupancyData.date = :date', { date })
      .getOne();
  }

  /**
   * Update occupancy data for a specific date
   * @param hotelId Hotel ID
   * @param roomTypeId Room type ID
   * @param date Date
   * @param totalRooms Total rooms
   * @param occupiedRooms Occupied rooms
   * @param bookingDetails Booking details
   * @returns Updated occupancy data
   */
  async updateOccupancyData(
    hotelId: string,
    roomTypeId: string,
    date: Date,
    totalRooms: number,
    occupiedRooms: number,
    bookingDetails?: any,
  ): Promise<OccupancyData> {
    const occupancyData = await this.findByDate(hotelId, roomTypeId, date);
    
    if (occupancyData) {
      // Update existing record
      occupancyData.totalRooms = totalRooms;
      occupancyData.occupiedRooms = occupiedRooms;
      occupancyData.occupancyPercentage = (occupiedRooms / totalRooms) * 100;
      
      if (bookingDetails) {
        occupancyData.bookingDetails = bookingDetails;
      }
      
      return this.repository.save(occupancyData);
    } else {
      // Create new record
      const newOccupancyData = this.repository.create({
        tenantId: 'default', // This should be provided in a real implementation
        hotelId,
        roomTypeId,
        date,
        totalRooms,
        occupiedRooms,
        occupancyPercentage: (occupiedRooms / totalRooms) * 100,
        bookingDetails,
      });
      
      return this.repository.save(newOccupancyData);
    }
  }

  /**
   * Get average occupancy for a date range
   * @param hotelId Hotel ID
   * @param roomTypeId Room type ID
   * @param startDate Start date
   * @param endDate End date
   * @returns Average occupancy percentage
   */
  async getAverageOccupancy(
    hotelId: string,
    roomTypeId: string,
    startDate: Date,
    endDate: Date,
  ): Promise<number> {
    const result = await this.repository.createQueryBuilder('occupancyData')
      .select('AVG(occupancyData.occupancyPercentage)', 'averageOccupancy')
      .where('occupancyData.hotelId = :hotelId', { hotelId })
      .andWhere('occupancyData.roomTypeId = :roomTypeId', { roomTypeId })
      .andWhere('occupancyData.date >= :startDate', { startDate })
      .andWhere('occupancyData.date <= :endDate', { endDate })
      .getRawOne();
    
    return result?.averageOccupancy || 0;
  }

  /**
   * Find occupancy data by date and room type
   * @param hotelId Hotel ID
   * @param date Date
   * @param roomTypeId Room type ID
   * @returns Occupancy data
   */
  async findByDateAndRoomType(hotelId: string, date: Date, roomTypeId?: string): Promise<OccupancyData> {
    const query = this.repository.createQueryBuilder('occupancyData')
      .where('occupancyData.hotelId = :hotelId', { hotelId })
      .andWhere('occupancyData.date = :date', { date });
    
    if (roomTypeId) {
      query.andWhere('occupancyData.roomTypeId = :roomTypeId', { roomTypeId });
    }
    
    return query.getOne();
  }

  /**
   * Update occupancy data by ID
   * @param id Record ID
   * @param updateData Update data
   * @returns Updated occupancy data
   */
  async update(id: string, updateData: Partial<OccupancyData>): Promise<OccupancyData> {
    await this.repository.update(id, updateData);
    return this.repository.findOne({ where: { id } });
  }

  /**
   * Create new occupancy data
   * @param occupancyData Occupancy data
   * @returns Created occupancy data
   */
  async create(occupancyData: Partial<OccupancyData>): Promise<OccupancyData> {
    const record = this.repository.create(occupancyData);
    return this.repository.save(record);
  }
}
