import { MigrationInterface, QueryRunner, Table, TableIndex } from 'typeorm';

export class CreateRoomTypeBaseRates1736000000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    // Create room_type_base_rates table
    await queryRunner.createTable(
      new Table({
        name: 'room_type_base_rates',
        columns: [
          {
            name: 'id',
            type: 'uuid',
            isPrimary: true,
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
            name: 'base_rate',
            type: 'decimal',
            precision: 10,
            scale: 2,
            isNullable: false,
            comment: 'Simple base rate for this room type',
          },
          {
            name: 'currency',
            type: 'varchar',
            length: '3',
            isNullable: false,
            default: "'VND'",
          },
          {
            name: 'is_active',
            type: 'boolean',
            default: true,
            isNullable: false,
          },
          {
            name: 'created_at',
            type: 'timestamp',
            default: 'now()',
            isNullable: false,
          },
          {
            name: 'updated_at',
            type: 'timestamp',
            default: 'now()',
            isNullable: false,
          },
        ],
      }),
      true,
    );

    // Create indexes
    await queryRunner.createIndex(
      'room_type_base_rates',
      new TableIndex({
        name: 'IDX_room_type_base_rates_tenant_hotel',
        columnNames: ['tenant_id', 'hotel_id'],
      }),
    );

    await queryRunner.createIndex(
      'room_type_base_rates',
      new TableIndex({
        name: 'IDX_room_type_base_rates_room_type',
        columnNames: ['room_type_id'],
      }),
    );

    // Create unique constraint: one base rate per room type per tenant/hotel
    await queryRunner.createIndex(
      'room_type_base_rates',
      new TableIndex({
        name: 'UQ_room_type_base_rates_tenant_hotel_room_type',
        columnNames: ['tenant_id', 'hotel_id', 'room_type_id'],
        isUnique: true,
      }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable('room_type_base_rates');
  }
}
