import { Injectable, Logger, Inject } from '@nestjs/common';
import { ClientProxy } from '@nestjs/microservices';
import { firstValueFrom } from 'rxjs';
import { RateChangedEventPayload, PromotionCreatedEventPayload, DateRangeInput } from '../common/interfaces/event-service.interface';
import { BookingCreatedEventDto } from './dto/booking-created-event.dto';
import { BookingCancelledEventDto } from './dto/booking-cancelled-event.dto';
import { InventoryUpdatedEventDto } from './dto/inventory-updated-event.dto';
import { OccupancyChangedEventDto } from './dto/occupancy-changed-event.dto';
import { OccupancyDataRepository, BaseRateRepository, DynamicPricingRuleRepository } from 'src/database/repositories';
import { YieldManagementService } from '../yield-management/yield-management.service';

@Injectable()
export class EventsService {
  private readonly logger = new Logger(EventsService.name);

  constructor(
    private readonly occupancyDataRepository: OccupancyDataRepository,
    private readonly baseRateRepository: BaseRateRepository,
    private readonly dynamicPricingRuleRepository: DynamicPricingRuleRepository,
    private readonly yieldManagementService: YieldManagementService,
    @Inject('EVENT_BUS') private eventBusClient: ClientProxy,
  ) {}

  /**
   * Handle booking created event
   * This event is triggered when a new booking is created
   * It can be used to update occupancy data and adjust dynamic pricing
   */
  async handleBookingCreatedEvent(eventData: BookingCreatedEventDto) {
    this.logger.log(`Handling booking created event: ${JSON.stringify(eventData)}`);
    
    try {
      const actions = [];
      const { tenantId, hotelId, checkInDate, checkOutDate, numberOfGuests, rooms } = eventData;
      
      // Calculate nights between check-in and check-out
      const checkIn = new Date(checkInDate);
      const checkOut = new Date(checkOutDate);
      const nights = Math.ceil((checkOut.getTime() - checkIn.getTime()) / (1000 * 60 * 60 * 24));
      
      // Update occupancy data for each night and each room type
      for (const room of rooms) {
        for (let i = 0; i < nights; i++) {
          const currentDate = new Date(checkIn);
          currentDate.setDate(checkIn.getDate() + i);
          
          // Find existing occupancy data for this date
          const existingOccupancy = await this.occupancyDataRepository.findByDateAndRoomType(
            hotelId,
            currentDate,
            room.roomTypeId
          );
        
          if (existingOccupancy) {
            // Update existing occupancy data
            const newOccupiedRooms = existingOccupancy.occupiedRooms + room.roomCount;
            const newOccupancyPercentage = existingOccupancy.totalRooms > 0 
              ? (newOccupiedRooms / existingOccupancy.totalRooms) * 100 
              : 0;
            
            await this.occupancyDataRepository.update(existingOccupancy.id, {
              occupiedRooms: newOccupiedRooms,
              occupancyPercentage: newOccupancyPercentage,
              updatedAt: new Date(),
            });
            
            actions.push(`Updated occupancy for ${currentDate.toISOString().split('T')[0]} (${room.roomTypeId}): ${newOccupancyPercentage.toFixed(1)}%`);
          } else {
            // Create new occupancy record if none exists
            await this.occupancyDataRepository.create({
              tenantId,
              hotelId,
              roomTypeId: room.roomTypeId,
              date: currentDate,
              totalRooms: 10, // Default total rooms - should be fetched from room inventory
              occupiedRooms: room.roomCount,
              occupancyPercentage: (room.roomCount / 10) * 100,
            });
            
            actions.push(`Created occupancy record for ${currentDate.toISOString().split('T')[0]} (${room.roomTypeId}): ${((room.roomCount / 10) * 100).toFixed(1)}%`);
          }
        }
        
        // Check if dynamic pricing adjustments are needed for this room type
        const occupancyData = await this.occupancyDataRepository.findByDateAndRoomType(
          hotelId,
          new Date(checkInDate),
          room.roomTypeId
        );
        
        if (occupancyData && occupancyData.occupancyPercentage > 75) {
          // Trigger dynamic pricing adjustment for high occupancy
          const pricingRules = await this.dynamicPricingRuleRepository.findByRuleType(
            hotelId,
            'occupancy',
            room.roomTypeId
          );
          
          if (pricingRules.length > 0) {
            actions.push(`High occupancy detected (${occupancyData.occupancyPercentage.toFixed(1)}%) - dynamic pricing rules may apply`);
          }
        }
        
        // Publish rate changed event if needed
        if (occupancyData && occupancyData.occupancyPercentage > 80) {
          await this.publishRateChangedEvent(tenantId, hotelId, room.roomTypeId, {
            startDate: checkIn.toISOString(),
            endDate: checkOut.toISOString(),
          });
          actions.push('Published rate changed event due to high occupancy');
        }
      }
      
      return {
        received: true,
        eventType: 'booking-created',
        eventId: eventData.eventId,
        processed: true,
        actions,
        occupancyImpact: {
          affectedDates: nights,
          roomsProcessed: rooms.length,
        },
      };
    } catch (error) {
      this.logger.error('Failed to handle booking created event:', error);
      return {
        received: true,
        eventType: 'booking-created',
        eventId: eventData.eventId,
        processed: false,
        error: error.message,
        actions: [],
      };
    }
  }

  /**
   * Handle booking cancelled event
   * This event is triggered when a booking is cancelled
   * It can be used to update occupancy data and adjust dynamic pricing
   */
  async handleBookingCancelledEvent(eventData: BookingCancelledEventDto) {
    this.logger.log(`Handling booking cancelled event: ${JSON.stringify(eventData)}`);
    
    try {
      const actions = [];
      const { tenantId, hotelId, checkInDate, checkOutDate, bookingId, roomTypeIds } = eventData;
      
      // Calculate nights between check-in and check-out
      const checkIn = new Date(checkInDate);
      const checkOut = new Date(checkOutDate);
      const nights = Math.ceil((checkOut.getTime() - checkIn.getTime()) / (1000 * 60 * 60 * 24));
      
      // Update occupancy data for each night and each room type (decrease occupancy)
      for (const roomTypeId of roomTypeIds) {
        for (let i = 0; i < nights; i++) {
          const currentDate = new Date(checkIn);
          currentDate.setDate(checkIn.getDate() + i);
          
          // Find existing occupancy data for this date
          const existingOccupancy = await this.occupancyDataRepository.findByDateAndRoomType(
            hotelId,
            currentDate,
            roomTypeId
          );
        
          if (existingOccupancy && existingOccupancy.occupiedRooms > 0) {
            // Update existing occupancy data (decrease occupied rooms)
            const newOccupiedRooms = Math.max(0, existingOccupancy.occupiedRooms - 1);
            const newOccupancyPercentage = existingOccupancy.totalRooms > 0 
              ? (newOccupiedRooms / existingOccupancy.totalRooms) * 100 
              : 0;
            
            await this.occupancyDataRepository.update(existingOccupancy.id, {
              occupiedRooms: newOccupiedRooms,
              occupancyPercentage: newOccupancyPercentage,
              updatedAt: new Date(),
            });
            
            actions.push(`Updated occupancy for ${currentDate.toISOString().split('T')[0]} (${roomTypeId}): ${newOccupancyPercentage.toFixed(1)}%`);
          } else {
            actions.push(`No occupancy data found for ${currentDate.toISOString().split('T')[0]} (${roomTypeId}) or already at zero occupancy`);
          }
        }
        
        // Check if dynamic pricing adjustments are needed based on new (lower) occupancy levels
        const occupancyData = await this.occupancyDataRepository.findByDateAndRoomType(
          hotelId,
          checkIn,
          roomTypeId
        );
        
        if (occupancyData && occupancyData.occupancyPercentage < 50) {
          // Trigger dynamic pricing adjustment for low occupancy
          const pricingRules = await this.dynamicPricingRuleRepository.findByRuleType(
            hotelId,
            'occupancy',
            roomTypeId
          );
        
          if (pricingRules.length > 0) {
            actions.push(`Low occupancy detected (${occupancyData.occupancyPercentage.toFixed(1)}%) for ${roomTypeId} - dynamic pricing rules may apply`);
          }
        }
        
        // Publish rate changed event if occupancy dropped significantly
        if (occupancyData && occupancyData.occupancyPercentage < 40) {
          await this.publishRateChangedEvent(tenantId, hotelId, roomTypeId, {
            startDate: checkIn.toISOString(),
            endDate: checkOut.toISOString(),
          });
          actions.push(`Published rate changed event due to low occupancy for ${roomTypeId}`);
        }
      }
      
      return {
        received: true,
        eventType: 'booking-cancelled',
        eventId: eventData.eventId,
        processed: true,
        actions,
        occupancyImpact: {
          affectedDates: nights,
          roomTypeIds,
          bookingId,
        },
      };
    } catch (error) {
      this.logger.error('Failed to handle booking cancelled event:', error);
      return {
        received: true,
        eventType: 'booking-cancelled',
        eventId: eventData.eventId,
        processed: false,
        error: error.message,
        actions: [],
      };
    }
  }

  /**
   * Handle inventory updated event
   * This event is triggered when room inventory is updated
   * It can be used to update availability and adjust dynamic pricing
   */
  async handleInventoryUpdatedEvent(eventData: InventoryUpdatedEventDto) {
    this.logger.log(`Handling inventory updated event: ${JSON.stringify(eventData)}`);
    
    try {
      const actions = [];
      const { tenantId, hotelId, startDate, endDate, inventory } = eventData;
      
      // Process each date's inventory updates
      for (const dateInventory of inventory) {
        const currentDate = new Date(dateInventory.date);
        
        for (const roomType of dateInventory.roomTypes) {
          // Update occupancy data to reflect new total room count
          const occupancyRecords = await this.occupancyDataRepository.findByDateRange(
            hotelId,
            roomType.roomTypeId,
            currentDate,
            currentDate
          );
          
          for (const record of occupancyRecords) {
            const newOccupancyPercentage = roomType.totalRooms > 0 
              ? (record.occupiedRooms / roomType.totalRooms) * 100 
              : 0;
            
            await this.occupancyDataRepository.update(record.id, {
              totalRooms: roomType.totalRooms,
              occupancyPercentage: newOccupancyPercentage,
              updatedAt: new Date(),
            });
            
            actions.push(`Updated occupancy for ${record.date.toISOString().split('T')[0]} (${roomType.roomTypeName}): ${newOccupancyPercentage.toFixed(1)}%`);
          }
          
          // Check if dynamic pricing adjustments are needed
          if (occupancyRecords.length > 0) {
            const record = occupancyRecords[0];
            if (record.occupancyPercentage > 85 || record.occupancyPercentage < 30) {
              actions.push(`Inventory change may trigger dynamic pricing adjustments for ${roomType.roomTypeName} (occupancy: ${record.occupancyPercentage.toFixed(1)}%)`);
            }
          }
        }
      }
      
      return {
        received: true,
        eventType: 'inventory-updated',
        eventId: eventData.eventId,
        processed: true,
        actions,
        inventoryImpact: {
          dateRange: `${startDate} to ${endDate}`,
          processedInventoryUpdates: actions.filter(a => a.includes('Updated occupancy')).length,
        },
      };
    } catch (error) {
      this.logger.error('Failed to handle inventory updated event:', error);
      return {
        received: true,
        eventType: 'inventory-updated',
        eventId: eventData.eventId,
        processed: false,
        error: error.message,
        actions: [],
      };
    }
  }

  /**
   * Handle occupancy changed event
   * This event is triggered when occupancy levels change
   * It can be used to adjust dynamic pricing based on occupancy
   */
  async handleOccupancyChangedEvent(eventData: OccupancyChangedEventDto) {
    this.logger.log(`Handling occupancy changed event: ${JSON.stringify(eventData)}`);
    
    try {
      const actions = [];
      const { tenantId, hotelId, startDate, endDate, occupancy } = eventData;
      
      // Process each date's occupancy updates
      for (const dateOccupancy of occupancy) {
        const dateObj = new Date(dateOccupancy.date);
        
        for (const roomType of dateOccupancy.roomTypes) {
          // Update occupancy data for the specific date and room type
          const existingOccupancy = await this.occupancyDataRepository.findByDateAndRoomType(
            hotelId,
            dateObj,
            roomType.roomTypeId
          );
          
          if (existingOccupancy) {
            // Update existing occupancy record
            await this.occupancyDataRepository.update(existingOccupancy.id, {
              occupiedRooms: roomType.occupiedRooms,
              totalRooms: roomType.totalRooms,
              occupancyPercentage: roomType.occupancyPercentage,
              updatedAt: new Date(),
            });
            
            actions.push(`Updated occupancy for ${dateOccupancy.date} (${roomType.roomTypeName}): ${roomType.occupancyPercentage.toFixed(1)}%`);
          } else {
            // Create new occupancy record
            await this.occupancyDataRepository.create({
              tenantId,
              hotelId,
              roomTypeId: roomType.roomTypeId,
              date: dateObj,
              occupiedRooms: roomType.occupiedRooms,
              totalRooms: roomType.totalRooms,
              occupancyPercentage: roomType.occupancyPercentage,
            });
            
            actions.push(`Created occupancy record for ${dateOccupancy.date} (${roomType.roomTypeName}): ${roomType.occupancyPercentage.toFixed(1)}%`);
          }
          
          // Check if dynamic pricing adjustments are needed
          const pricingRules = await this.dynamicPricingRuleRepository.findByRuleType(
            hotelId,
            'occupancy',
            roomType.roomTypeId
          );
      
          for (const rule of pricingRules) {
            const ruleConfig = rule.ruleConfig;
            if (roomType.occupancyPercentage >= ruleConfig.minOccupancy && 
                roomType.occupancyPercentage <= ruleConfig.maxOccupancy) {
              actions.push(`Occupancy-based pricing rule triggered for ${roomType.roomTypeName}: ${rule.adjustmentType} ${rule.adjustmentValue}%`);
            }
          }
          
          // Publish rate changed event if occupancy hits certain thresholds
          if (roomType.occupancyPercentage > 80 || roomType.occupancyPercentage < 30) {
            await this.publishRateChangedEvent(tenantId, hotelId, roomType.roomTypeId, {
              startDate: dateOccupancy.date,
              endDate: dateOccupancy.date,
            });
            actions.push(`Published rate changed event due to ${roomType.occupancyPercentage > 80 ? 'high' : 'low'} occupancy`);
          }
        }
      }
      
      return {
        received: true,
        eventType: 'occupancy-changed',
        eventId: eventData.eventId,
        processed: true,
        actions,
        occupancyImpact: {
          dateRange: `${startDate} to ${endDate}`,
          processedOccupancyRecords: actions.filter(a => a.includes('occupancy')).length,
        },
      };
    } catch (error) {
      this.logger.error('Failed to handle occupancy changed event:', error);
      return {
        received: true,
        eventType: 'occupancy-changed',
        eventId: eventData.eventId,
        processed: false,
        error: error.message,
        actions: [],
      };
    }
  }

  /**
   * Publish rate changed event
   * This method publishes an event when rates are changed
   * It can be used to notify other services about rate changes
   */
  async publishRateChangedEvent(tenantId: string, hotelId: string, roomTypeId: string, dateRange: DateRangeInput) {
    this.logger.log(`Publishing rate changed event for tenant ${tenantId}, hotel ${hotelId}, roomType ${roomTypeId}, dates ${dateRange.startDate} to ${dateRange.endDate}`);
    
    try {
      // Create an event payload
      const eventPayload: RateChangedEventPayload = {
        eventType: 'rate-changed',
        eventId: `rate-changed-${Date.now()}`,
        timestamp: new Date().toISOString(),
        tenantId,
        hotelId,
        roomTypeId,
        dateRange,
        source: 'pricing-service'
      };

      // Publish to NATS message broker
      await firstValueFrom(
        this.eventBusClient.emit<RateChangedEventPayload>('pricing.rate_changed', eventPayload)
      );

      this.logger.log(`Successfully published rate changed event: ${eventPayload.eventId}`);
      return eventPayload;
    } catch (error) {
      this.logger.error(`Failed to publish rate changed event: ${error.message}`, error.stack);
      throw error;
    }
  }

  /**
   * Publish promotion created event
   * This method publishes an event when a new promotion is created
   * It can be used to notify other services about new promotions
   */
  async publishPromotionCreatedEvent(tenantId: string, hotelId: string, promotionId: string, promotionDetails: PromotionCreatedEventPayload['promotionDetails']) {
    this.logger.log(`Publishing promotion created event for tenant ${tenantId}, hotel ${hotelId}, promotion ${promotionId}`);
    
    try {
      // Create an event payload
      const eventPayload: PromotionCreatedEventPayload = {
        eventType: 'promotion-created',
        eventId: `promotion-created-${Date.now()}`,
        timestamp: new Date().toISOString(),
        tenantId,
        hotelId,
        promotionId,
        promotionDetails,
        source: 'pricing-service'
      };

      // Publish to NATS message broker
      await firstValueFrom(
        this.eventBusClient.emit<PromotionCreatedEventPayload>('pricing.promotion_created', eventPayload)
      );

      this.logger.log(`Successfully published promotion created event: ${eventPayload.eventId}`);
      return eventPayload;
    } catch (error) {
      this.logger.error(`Failed to publish promotion created event: ${error.message}`, error.stack);
      throw error;
    }
  }
}
