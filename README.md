# Pricing Service

This service is responsible for managing all aspects of room pricing, including base rates, dynamic pricing, promotions, and yield management for SaziHotel. The service is built as a microservice using NestJS framework with a modular architecture.

## Implemented Modules

### Base Rates Module
- Base rate management for different room types
- Seasonal rate adjustments
- Channel-specific rate management
- Day-of-week pricing
- Occupancy-based pricing rules
- Length-of-stay discount rules

### Yield Management Module
- Dynamic pricing rules management
- Demand forecasting
- Occupancy data management
- Price recommendations
- Yield management analytics

### Analytics Module
- Revenue analytics
- Average Daily Rate (ADR) analytics
- Revenue Per Available Room (RevPAR) analytics
- Competitive pricing analysis
- Price elasticity analysis
- Channel performance analytics
- Promotion performance analytics

### Events Module
- Event-driven architecture integration
- Handling booking events (created, cancelled)
- Handling inventory updates
- Handling occupancy changes
- Publishing rate change events
- Publishing promotion events

### Cache Module
- Caching strategies for frequently accessed data
- TTL-based cache management
- Cache invalidation mechanisms

### Database Module
- PostgreSQL integration with TypeORM
- Repository pattern for data access
- Transaction support
- Entity models for all pricing data
- Environment-based configuration

## Running the app

```bash
# development
$ npm run start:dev

# watch mode
$ npm run start:dev

# production mode
$ npm run start:prod
```

## Test

```bash
# unit tests
$ npm run test

# e2e tests
$ npm run test:e2e

# test coverage
$ npm run test:cov
```
