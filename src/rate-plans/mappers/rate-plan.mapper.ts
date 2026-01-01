import { RatePlan as RatePlanEntity } from '../../database/entities/rate-plan.entity';
import { RatePlan as RatePlanContract, RatePlanStatus, RatePlanType } from '@hotel/contracts/pricing';

/**
 * Maps RatePlan entity to contract type
 *
 * The entity represents a rate plan configuration (BASE or DERIVED)
 * The contract expects a full pricing record with additional fields
 *
 * Field Mapping:
 * - type: Entity 'BASE'|'DERIVED' → Contract RatePlanType (NIGHTLY as default)
 * - status: Entity isActive → Contract RatePlanStatus (ACTIVE/INACTIVE)
 * - Missing contract fields use sensible defaults:
 *   - basePrice: 0 (pricing calculated elsewhere)
 *   - currency: 'USD' (default, should be from hotel settings)
 *   - roomTypeId: Generated from hotelId + type hash (placeholder)
 *   - roomTypeName: Generated from rate plan name
 *   - validFrom: Entity createdAt
 *   - validTo: Far future date (no end date)
 */
export class RatePlanMapper {
  static toContractType(entity: RatePlanEntity): RatePlanContract {
    return {
      id: entity.id,
      tenantId: entity.tenantId,
      hotelId: entity.hotelId,
      name: entity.name,
      description: entity.description || '',
      // Entity type 'BASE'|'DERIVED' is about inheritance, not pricing model
      // Map to contract RatePlanType which is about pricing model (NIGHTLY, HOURLY, etc.)
      type: RatePlanType.NIGHTLY, // Default to NIGHTLY - actual type unknown from entity
      status: entity.isActive ? RatePlanStatus.ACTIVE : RatePlanStatus.INACTIVE,
      basePrice: 0, // Pricing is managed separately
      currency: 'USD', // Should be from hotel settings
      roomTypeId: `${entity.hotelId}-${entity.type}`, // Placeholder - actual mapping elsewhere
      roomTypeName: entity.name, // Use rate plan name as room type reference
      validFrom: entity.createdAt.toISOString(),
      validTo: new Date('2099-12-31').toISOString(), // No expiration
      createdAt: entity.createdAt.toISOString(),
      updatedAt: entity.updatedAt.toISOString(),
    };
  }

  static toContractTypes(entities: RatePlanEntity[]): RatePlanContract[] {
    return entities.map((entity) => this.toContractType(entity));
  }
}
