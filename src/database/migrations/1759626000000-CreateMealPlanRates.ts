import { MigrationInterface, QueryRunner, Table, TableIndex } from 'typeorm';

export class CreateMealPlanRates1759626000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.createTable(
      new Table({
        name: 'meal_plan_rates',
        columns: [
          {
            name: 'id',
            type: 'uuid',
            isPrimary: true,
            generationStrategy: 'uuid',
            default: 'uuid_generate_v4()',
          },
          {
            name: 'tenant_id',
            type: 'uuid',
            isNullable: false,
          },
          {
            name: 'hotel_id',
            type: 'uuid',
            isNullable: false,
          },
          {
            name: 'room_type_id',
            type: 'uuid',
            isNullable: false,
            comment: 'Reference to room type in inventory service',
          },
          {
            name: 'meal_plan_type',
            type: 'varchar',
            length: '50',
            isNullable: false,
            comment: 'Meal plan type: RO (Room Only), BB (Bed & Breakfast), HB (Half Board), FB (Full Board), AI (All Inclusive)',
          },
          {
            name: 'description',
            type: 'varchar',
            length: '200',
            isNullable: true,
          },
          {
            name: 'additional_charge',
            type: 'decimal',
            precision: 10,
            scale: 2,
            isNullable: false,
            comment: 'Additional charge for this meal plan',
          },
          {
            name: 'currency',
            type: 'varchar',
            length: '3',
            default: "'VND'",
          },
          {
            name: 'is_active',
            type: 'boolean',
            default: true,
          },
          {
            name: 'created_at',
            type: 'timestamp',
            default: 'CURRENT_TIMESTAMP',
          },
          {
            name: 'updated_at',
            type: 'timestamp',
            default: 'CURRENT_TIMESTAMP',
            onUpdate: 'CURRENT_TIMESTAMP',
          },
        ],
      }),
      true,
    );

    // Add indexes
    await queryRunner.createIndex(
      'meal_plan_rates',
      new TableIndex({
        name: 'IDX_meal_plan_rates_tenant_hotel',
        columnNames: ['tenant_id', 'hotel_id'],
      }),
    );

    await queryRunner.createIndex(
      'meal_plan_rates',
      new TableIndex({
        name: 'IDX_meal_plan_rates_room_type',
        columnNames: ['room_type_id'],
      }),
    );

    // Add unique constraint
    await queryRunner.createIndex(
      'meal_plan_rates',
      new TableIndex({
        name: 'UQ_meal_plan_rates_tenant_hotel_room_type_plan',
        columnNames: ['tenant_id', 'hotel_id', 'room_type_id', 'meal_plan_type'],
        isUnique: true,
      }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable('meal_plan_rates');
  }
}
