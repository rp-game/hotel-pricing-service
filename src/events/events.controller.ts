import { Body, Controller, Post } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { EventsService } from './events.service';
import { BookingCreatedEventDto } from './dto/booking-created-event.dto';
import { BookingCancelledEventDto } from './dto/booking-cancelled-event.dto';
import { InventoryUpdatedEventDto } from './dto/inventory-updated-event.dto';
import { OccupancyChangedEventDto } from './dto/occupancy-changed-event.dto';

@ApiTags('events')
@Controller('events')
export class EventsController {
  constructor(private readonly eventsService: EventsService) {}

  @Post('booking-created')
  @ApiOperation({ summary: 'Handle booking created event' })
  @ApiResponse({ status: 200, description: 'Event processed successfully' })
  async handleBookingCreatedEvent(@Body() eventData: BookingCreatedEventDto) {
    return this.eventsService.handleBookingCreatedEvent(eventData);
  }

  @Post('booking-cancelled')
  @ApiOperation({ summary: 'Handle booking cancelled event' })
  @ApiResponse({ status: 200, description: 'Event processed successfully' })
  async handleBookingCancelledEvent(@Body() eventData: BookingCancelledEventDto) {
    return this.eventsService.handleBookingCancelledEvent(eventData);
  }

  @Post('inventory-updated')
  @ApiOperation({ summary: 'Handle inventory updated event' })
  @ApiResponse({ status: 200, description: 'Event processed successfully' })
  async handleInventoryUpdatedEvent(@Body() eventData: InventoryUpdatedEventDto) {
    return this.eventsService.handleInventoryUpdatedEvent(eventData);
  }

  @Post('occupancy-changed')
  @ApiOperation({ summary: 'Handle occupancy changed event' })
  @ApiResponse({ status: 200, description: 'Event processed successfully' })
  async handleOccupancyChangedEvent(@Body() eventData: OccupancyChangedEventDto) {
    return this.eventsService.handleOccupancyChangedEvent(eventData);
  }
}
