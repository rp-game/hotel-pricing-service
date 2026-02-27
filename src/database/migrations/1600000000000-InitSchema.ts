import { MigrationInterface, QueryRunner } from 'typeorm';

export class InitSchema1600000000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    // Drop leftover enum types that block synchronize
    await queryRunner.query(`DROP TYPE IF EXISTS "rate_adjustment_type_enum_old" CASCADE`);
    await queryRunner.connection.synchronize();
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // No down migration for initial schema
  }
}
