import { MigrationInterface, QueryRunner, TableColumn } from 'typeorm';

export class AddWeekdayWeekendToRoomTypeBaseRates1759625800000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    // Add weekday_rate column
    await queryRunner.addColumn(
      'room_type_base_rates',
      new TableColumn({
        name: 'weekday_rate',
        type: 'decimal',
        precision: 10,
        scale: 2,
        isNullable: true,
        comment: 'Rate for weekdays (Monday-Thursday)',
      }),
    );

    // Add weekend_rate column
    await queryRunner.addColumn(
      'room_type_base_rates',
      new TableColumn({
        name: 'weekend_rate',
        type: 'decimal',
        precision: 10,
        scale: 2,
        isNullable: true,
        comment: 'Rate for weekends (Friday-Sunday)',
      }),
    );

    // Add use_weekday_weekend column
    await queryRunner.addColumn(
      'room_type_base_rates',
      new TableColumn({
        name: 'use_weekday_weekend',
        type: 'boolean',
        default: false,
        comment: 'Enable weekday/weekend pricing instead of base rate',
      }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropColumn('room_type_base_rates', 'use_weekday_weekend');
    await queryRunner.dropColumn('room_type_base_rates', 'weekend_rate');
    await queryRunner.dropColumn('room_type_base_rates', 'weekday_rate');
  }
}
