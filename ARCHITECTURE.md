# Pricing Service Architecture

## Overview

The Pricing Service is designed as a microservice within the SaziHotel system, responsible for all aspects of room pricing, including base rates, dynamic pricing, promotions, and yield management. The service follows a modular architecture using NestJS framework.

## Architectural Components

### Modules

1. **Base Rates Module**
   - Manages fundamental pricing data
   - Handles seasonal and channel-specific rate adjustments
   - Implements occupancy and length-of-stay pricing rules

2. **Yield Management Module**
   - Implements dynamic pricing algorithms
   - Provides demand forecasting
   - Manages occupancy data for pricing decisions
   - Generates price recommendations

3. **Analytics Module**
   - Provides various pricing and revenue analytics
   - Analyzes competitive pricing
   - Evaluates price elasticity
   - Monitors channel and promotion performance

4. **Events Module**
   - Implements event-driven architecture
   - Handles incoming events (bookings, inventory changes)
   - Publishes outgoing events (rate changes, promotions)

5. **Cache Module**
   - Implements caching strategies for performance optimization
   - Manages cache invalidation

6. **Promotions Module**
   - Manages promotional rates and discounts
   - Handles promotion validation and application

7. **Rates Module**
   - Core module for rate calculations
   - Integrates with other modules for final rate determination

### Data Flow

1. **Rate Calculation Flow**
   - Base rates are retrieved from Base Rates Module
   - Dynamic pricing rules are applied from Yield Management Module
   - Applicable promotions are applied from Promotions Module
   - Final rates are returned through the API

2. **Event Processing Flow**
   - External events are received through Events Module
   - Relevant modules are notified of changes
   - Pricing data is updated accordingly
   - Analytics are updated based on events

3. **Analytics Flow**
   - Data is collected from various modules
   - Analytics calculations are performed
   - Results are cached for performance
   - Analytics are exposed through the API

## API Structure

The API is organized around the following resource groups:

1. **Base Rates API**
   - GET /base-rates - Retrieve base rates
   - POST /base-rates - Create base rates
   - PUT /base-rates/:id - Update base rates
   - POST /base-rates/seasonal - Set seasonal rates
   - POST /base-rates/channel - Set channel-specific rates

2. **Yield Management API**
   - GET /yield-management/dynamic-pricing-rules - Get dynamic pricing rules
   - POST /yield-management/dynamic-pricing-rules - Set dynamic pricing rules
   - GET /yield-management/demand-forecast - Get demand forecast
   - POST /yield-management/occupancy - Update occupancy data
   - GET /yield-management/recommendations - Get price recommendations
   - GET /yield-management/analytics - Get yield management analytics

3. **Analytics API**
   - GET /analytics/revenue - Get revenue analytics
   - GET /analytics/adr - Get Average Daily Rate analytics
   - GET /analytics/revpar - Get Revenue Per Available Room analytics
   - GET /analytics/competitive-pricing - Get competitive pricing analysis
   - GET /analytics/price-elasticity - Get price elasticity analysis
   - GET /analytics/channel-performance - Get channel performance analytics
   - GET /analytics/promotion-performance - Get promotion performance analytics

4. **Events API**
   - POST /events/booking-created - Handle booking created event
   - POST /events/booking-cancelled - Handle booking cancelled event
   - POST /events/inventory-updated - Handle inventory updated event
   - POST /events/occupancy-changed - Handle occupancy changed event

5. **Promotions API**
   - GET /promotions - Get promotions
   - POST /promotions - Create promotion
   - PUT /promotions/:id - Update promotion
   - DELETE /promotions/:id - Delete promotion
   - GET /promotions/applicable - Get applicable promotions

6. **Rates API**
   - GET /rates - Get calculated rates
   - POST /rates/sync - Sync rates with external systems

## Integration Points

1. **API Gateway Integration**
   - All endpoints are exposed through the API Gateway
   - Authentication and authorization are handled at the Gateway level

2. **Service-to-Service Communication**
   - Inventory Service - For room availability data
   - Booking Service - For booking information
   - Channel Manager Service - For distribution channel integration

3. **Event-Driven Integration**
   - Events are used for asynchronous communication between services
   - Message broker (e.g., RabbitMQ) will be used for event distribution

## Future Enhancements

1. **Database Integration**
   - Implement persistence layer for all pricing data
   - Use repository pattern for data access

2. **Advanced Analytics**
   - Implement machine learning models for price optimization
   - Add predictive analytics for demand forecasting

3. **External System Integration**
   - Integrate with competitive pricing data sources
   - Connect to market demand indicators

4. **Performance Optimization**
   - Implement more sophisticated caching strategies
   - Add database indexing for query optimization
