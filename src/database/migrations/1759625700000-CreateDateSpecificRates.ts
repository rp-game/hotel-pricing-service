import { MigrationInterface, QueryRunner, Table, TableIndex } from 'typeorm';

export class CreateDateSpecificRates1759625700000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.createTable(
      new Table({
        name: 'date_specific_rates',
        columns: [
          {
            name: 'id',
            type: 'uuid',
            isPrimary: true,
            generationStrategy: 'uuid',
            default: 'uuid_generate_v4()',
          },
          {
            name: 'tenantId',
            type: 'uuid',
            isNullable: false,
          },
          {
            name: 'hotelId',
            type: 'uuid',
            isNullable: false,
          },
          {
            name: 'roomTypeId',
            type: 'uuid',
            isNullable: false,
          },
          {
            name: 'date',
            type: 'date',
            isNullable: false,
          },
          {
            name: 'rate',
            type: 'decimal',
            precision: 10,
            scale: 2,
            isNullable: false,
          },
          {
            name: 'currency',
            type: 'varchar',
            length: '10',
            default: "'USD'",
          },
          {
            name: 'notes',
            type: 'text',
            isNullable: true,
          },
          {
            name: 'isActive',
            type: 'boolean',
            default: true,
          },
          {
            name: 'createdAt',
            type: 'timestamp',
            default: 'now()',
          },
          {
            name: 'updatedAt',
            type: 'timestamp',
            default: 'now()',
          },
        ],
      }),
      true,
    );

    // Create indexes
    await queryRunner.createIndex(
      'date_specific_rates',
      new TableIndex({
        name: 'date_specific_rates_tenantid_hotelid_idx',
        columnNames: ['tenantId', 'hotelId'],
      }),
    );

    await queryRunner.createIndex(
      'date_specific_rates',
      new TableIndex({
        name: 'date_specific_rates_roomtypeid_idx',
        columnNames: ['roomTypeId'],
      }),
    );

    await queryRunner.createIndex(
      'date_specific_rates',
      new TableIndex({
        name: 'date_specific_rates_date_idx',
        columnNames: ['date'],
      }),
    );

    // Unique constraint to prevent duplicate rates for same date/room type
    await queryRunner.createIndex(
      'date_specific_rates',
      new TableIndex({
        name: 'date_specific_rates_unique_date',
        columnNames: ['tenantId', 'hotelId', 'roomTypeId', 'date'],
        isUnique: true,
      }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable('date_specific_rates');
  }
}
