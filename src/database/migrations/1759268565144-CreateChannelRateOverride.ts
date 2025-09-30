import { MigrationInterface, QueryRunner, Table, TableIndex, TableForeignKey } from "typeorm";

export class CreateChannelRateOverride1759268565144 implements MigrationInterface {

    public async up(queryRunner: QueryRunner): Promise<void> {
        // Create channel_rate_overrides table
        await queryRunner.createTable(
            new Table({
                name: 'channel_rate_overrides',
                columns: [
                    {
                        name: 'id',
                        type: 'uuid',
                        isPrimary: true,
                        generationStrategy: 'uuid',
                        default: 'uuid_generate_v4()',
                    },
                    {
                        name: 'base_rate_id',
                        type: 'uuid',
                    },
                    {
                        name: 'channel_provider',
                        type: 'varchar',
                        length: '50',
                    },
                    {
                        name: 'channel_name',
                        type: 'varchar',
                        length: '100',
                    },
                    {
                        name: 'override_price',
                        type: 'decimal',
                        precision: 10,
                        scale: 2,
                    },
                    {
                        name: 'currency',
                        type: 'varchar',
                        length: '3',
                    },
                    {
                        name: 'is_active',
                        type: 'boolean',
                        default: true,
                    },
                    {
                        name: 'created_at',
                        type: 'timestamp',
                        default: 'now()',
                    },
                    {
                        name: 'updated_at',
                        type: 'timestamp',
                        default: 'now()',
                    },
                ],
            }),
            true,
        );

        // Create unique index on (base_rate_id, channel_name)
        await queryRunner.createIndex(
            'channel_rate_overrides',
            new TableIndex({
                name: 'IDX_channel_rate_override_base_channel',
                columnNames: ['base_rate_id', 'channel_name'],
                isUnique: true,
            }),
        );

        // Create foreign key to base_rates table
        await queryRunner.createForeignKey(
            'channel_rate_overrides',
            new TableForeignKey({
                name: 'FK_channel_rate_override_base_rate',
                columnNames: ['base_rate_id'],
                referencedTableName: 'base_rate',
                referencedColumnNames: ['id'],
                onDelete: 'CASCADE',
            }),
        );
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        // Drop foreign key
        await queryRunner.dropForeignKey('channel_rate_overrides', 'FK_channel_rate_override_base_rate');

        // Drop table
        await queryRunner.dropTable('channel_rate_overrides');
    }

}
