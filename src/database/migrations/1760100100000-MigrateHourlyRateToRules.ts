import { MigrationInterface, QueryRunner } from 'typeorm';

export class MigrateHourlyRateToRules1760100100000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    // Find all room types with hourlyRate set and create FLAT pricing rules
    // This ensures backward compatibility while migrating to the new system
    const roomTypes = await queryRunner.query(`
      SELECT "tenantId", "hotelId", "roomTypeId", "hourlyRate"
      FROM "room_type_base_rates"
      WHERE "hourlyRate" IS NOT NULL
    `);

    for (const rt of roomTypes) {
      try {
        await queryRunner.query(
          `
          INSERT INTO "hourly_pricing_rules" (
            "tenantId",
            "hotelId",
            "roomTypeId",
            "hourlyBlocks",
            "pricingStrategy",
            "fallbackHourlyRate",
            "minHours",
            "maxHours",
            "enableDynamicAdjustments",
            "isActive"
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
          ON CONFLICT ("tenantId", "hotelId", "roomTypeId") DO NOTHING
          `,
          [
            rt.tenantId,
            rt.hotelId,
            rt.roomTypeId,
            JSON.stringify([]), // Empty blocks - fallback to simple rate
            'FLAT', // Use simple flat hourly rate
            parseFloat(rt.hourlyRate), // Fallback hourly rate from existing data
            3, // Default minimum 3 hours
            12, // Default maximum 12 hours
            false, // Don't enable dynamic adjustments by default
            true, // Start as active
          ],
        );
      } catch (error) {
        // Log error but continue - this is a best-effort migration
        console.error(
          `Failed to migrate hourly rate for room type ${rt.roomTypeId}:`,
          error,
        );
      }
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Remove all auto-created FLAT rules (those with empty hourlyBlocks)
    // This preserves any manually created rules
    await queryRunner.query(`
      DELETE FROM "hourly_pricing_rules"
      WHERE "hourlyBlocks" = '[]'::jsonb
        AND "pricingStrategy" = 'FLAT'
    `);
  }
}
