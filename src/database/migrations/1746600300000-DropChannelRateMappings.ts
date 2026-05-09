import { MigrationInterface, QueryRunner } from 'typeorm';

export class DropChannelRateMappings1746600300000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_channel_rate_mappings_hotel_channel"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_channel_rate_mappings_ratePlanId_channelProvider_channelName"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "channel_rate_mappings"`);
  }

  public async down(): Promise<void> {
    // No rollback — replaced by channel_distribution in channel-service.
  }
}
