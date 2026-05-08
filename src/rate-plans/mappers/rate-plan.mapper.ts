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
      parentRatePlanId: entity.parentRatePlanId || null,
      derivationType: (entity.derivationType as DerivationTypeEnum) || null,
      derivationValue: entity.derivationValue ?? null,
      description: entity.description || null,
      cancellationPolicy: entity.cancellationPolicy ?? null,
      mealPlan: entity.mealPlan ?? null,
      paymentType: entity.paymentType ?? null,
      depositPercent: entity.depositPercent ?? null,
      accountType: entity.accountType ?? null,
      accountIds: entity.accountIds ?? null,
      accountNames: entity.accountNames ?? null,
      validFrom: entity.validFrom ?? null,
      validTo: entity.validTo ?? null,
      blackoutPeriods: entity.blackoutPeriods ?? null,
      isActive: entity.isActive,
      isAllotmentRate: entity.isAllotmentRate ?? false,
      createdAt: entity.createdAt.toISOString(),
      updatedAt: entity.updatedAt.toISOString(),
    };
  }

  static toContractTypes(entities: RatePlanEntity[]): CreateRatePlanResponse[] {
    return entities.map((entity) => this.toContractType(entity));
  }
}
