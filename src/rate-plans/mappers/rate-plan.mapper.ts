import { RatePlan as RatePlanEntity } from '../../database/entities/rate-plan.entity';
import { CreateRatePlanResponse, RatePlanTypeEnum, DerivationTypeEnum } from '@hotel/contracts/pricing';

/**
 * Maps RatePlan entity to contract response type
 *
 * The entity represents a rate plan configuration (BASE or DERIVED)
 * The contract uses the aligned BASE/DERIVED model
 *
 * @updated 2026-02-12 - Aligned with new contract structure
 */
export class RatePlanMapper {
  static toContractType(entity: RatePlanEntity): CreateRatePlanResponse {
    return {
      id: entity.id,
      tenantId: entity.tenantId,
      hotelId: entity.hotelId,
      name: entity.name,
      type: entity.type as RatePlanTypeEnum, // 'BASE' | 'DERIVED'
      parentRatePlanId: entity.parentRatePlanId || undefined,
      derivationType: entity.derivationType as DerivationTypeEnum || undefined,
      derivationValue: entity.derivationValue ?? undefined,
      description: entity.description || undefined,
      cancellationPolicy: entity.cancellationPolicy ?? undefined,
      mealPlan: entity.mealPlan ?? undefined,
      paymentType: entity.paymentType ?? undefined,
      depositPercent: entity.depositPercent ?? undefined,
      isActive: entity.isActive,
      createdAt: entity.createdAt.toISOString(),
      updatedAt: entity.updatedAt.toISOString(),
    };
  }

  static toContractTypes(entities: RatePlanEntity[]): CreateRatePlanResponse[] {
    return entities.map((entity) => this.toContractType(entity));
  }
}
