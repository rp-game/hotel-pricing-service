import { MigrationInterface, QueryRunner, Table, TableIndex } from 'typeorm';

export class CreateSeasonalAdjustments1759625600000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.createTable(
      new Table({
        name: 'seasonal_rate',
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
            name: 'seasonName',
            type: 'varchar',
            length: '100',
            isNullable: false,
          },
          {
            name: 'startDate',
            type: 'date',
            isNullable: false,
          },
          {
            name: 'endDate',
            type: 'date',
            isNullable: false,
          },
          {
            name: 'adjustmentType',
            type: 'varchar',
            length: '20',
            isNullable: true,
          },
          {
            name: 'adjustmentValue',
            type: 'decimal',
            precision: 10,
            scale: 2,
            isNullable: false,
          },
          {
            name: 'description',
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
      'seasonal_rate',
      new TableIndex({
        name: 'seasonal_rates_tenantid_hotelid_idx',
        columnNames: ['tenantId', 'hotelId'],
      }),
    );

    await queryRunner.createIndex(
      'seasonal_rate',
      new TableIndex({
        name: 'seasonal_rates_roomtypeid_idx',
        columnNames: ['roomTypeId'],
      }),
    );

    await queryRunner.createIndex(
      'seasonal_rate',
      new TableIndex({
        name: 'seasonal_rates_startdate_enddate_idx',
        columnNames: ['startDate', 'endDate'],
      }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable('seasonal_rate');
  }
}
