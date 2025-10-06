import { MigrationInterface, QueryRunner, Table, TableIndex } from 'typeorm';

export class CreateLosDiscounts1759626100000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.createTable(
      new Table({
        name: 'los_discounts',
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
            isNullable: true,
            comment: 'Null means applies to all room types',
          },
          {
            name: 'min_nights',
            type: 'int',
            isNullable: false,
            comment: 'Minimum number of nights to qualify for discount',
          },
          {
            name: 'max_nights',
            type: 'int',
            isNullable: true,
            comment: 'Maximum number of nights (optional)',
          },
          {
            name: 'discount_type',
            type: 'varchar',
            length: '20',
            isNullable: false,
            comment: 'Discount type: PERCENTAGE or FIXED',
          },
          {
            name: 'discount_value',
            type: 'decimal',
            precision: 10,
            scale: 2,
            isNullable: false,
            comment: 'Discount value (percentage or fixed amount)',
          },
          {
            name: 'description',
            type: 'varchar',
            length: '200',
            isNullable: true,
          },
          {
            name: 'currency',
            type: 'varchar',
            length: '3',
            default: "'VND'",
          },
          {
            name: 'valid_from',
            type: 'date',
            isNullable: true,
            comment: 'Start date (optional)',
          },
          {
            name: 'valid_to',
            type: 'date',
            isNullable: true,
            comment: 'End date (optional)',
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
      'los_discounts',
      new TableIndex({
        name: 'IDX_los_discounts_tenant_hotel',
        columnNames: ['tenant_id', 'hotel_id'],
      }),
    );

    await queryRunner.createIndex(
      'los_discounts',
      new TableIndex({
        name: 'IDX_los_discounts_room_type',
        columnNames: ['room_type_id'],
      }),
    );

    // Add unique constraint
    await queryRunner.createIndex(
      'los_discounts',
      new TableIndex({
        name: 'UQ_los_discounts_tenant_hotel_room_type_min_nights',
        columnNames: ['tenant_id', 'hotel_id', 'room_type_id', 'min_nights'],
        isUnique: true,
      }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable('los_discounts');
  }
}
