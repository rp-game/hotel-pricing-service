import { MigrationInterface, QueryRunner, Table, TableIndex } from 'typeorm';

export class CreateExtraPersonCharges1759625900000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.createTable(
      new Table({
        name: 'extra_person_charges',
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
            name: 'standard_occupancy',
            type: 'int',
            isNullable: false,
            comment: 'Standard occupancy (base price includes this many people)',
          },
          {
            name: 'max_occupancy',
            type: 'int',
            isNullable: false,
            comment: 'Maximum allowed occupancy',
          },
          {
            name: 'extra_adult_charge',
            type: 'decimal',
            precision: 10,
            scale: 2,
            isNullable: false,
            comment: 'Extra charge per adult beyond standard occupancy',
          },
          {
            name: 'extra_child_charge',
            type: 'decimal',
            precision: 10,
            scale: 2,
            isNullable: true,
            comment: 'Extra charge per child beyond standard occupancy',
          },
          {
            name: 'child_max_age',
            type: 'int',
            default: 12,
            comment: 'Children are defined as under this age',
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

    // Create indexes
    await queryRunner.createIndex(
      'extra_person_charges',
      new TableIndex({
        name: 'extra_person_charges_tenant_hotel_idx',
        columnNames: ['tenant_id', 'hotel_id'],
      }),
    );

    await queryRunner.createIndex(
      'extra_person_charges',
      new TableIndex({
        name: 'extra_person_charges_room_type_idx',
        columnNames: ['room_type_id'],
      }),
    );

    // Create unique constraint
    await queryRunner.createIndex(
      'extra_person_charges',
      new TableIndex({
        name: 'extra_person_charges_unique_room',
        columnNames: ['tenant_id', 'hotel_id', 'room_type_id'],
        isUnique: true,
      }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable('extra_person_charges');
  }
}
