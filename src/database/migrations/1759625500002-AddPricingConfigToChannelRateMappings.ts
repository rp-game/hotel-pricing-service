import { MigrationInterface, QueryRunner, TableColumn } from 'typeorm';

export class AddPricingConfigToChannelRateMappings1736000002000
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.addColumn(
      'channel_rate_mappings',
      new TableColumn({
        name: 'pricing_config',
        type: 'jsonb',
        isNullable: true,
        comment: `Channel-specific pricing configuration:
{
  "markupType": "PERCENTAGE" | "FIXED",
  "markupValue": number,
  "minRate": number,
  "maxRate": number,
  "commissionIncluded": boolean
}`,
      }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropColumn('channel_rate_mappings', 'pricing_config');
  }
}
