import { MigrationInterface, QueryRunner, Table, TableIndex, TableForeignKey, TableColumn } from "typeorm";

export class CreateRatePlanSystem1759273034201 implements MigrationInterface {

    public async up(queryRunner: QueryRunner): Promise<void> {
        // Step 1: Create rate_plans table
        await queryRunner.createTable(
            new Table({
                name: 'rate_plans',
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
                    },
                    {
                        name: 'hotel_id',
                        type: 'uuid',
                    },
                    {
                        name: 'name',
                        type: 'varchar',
                        length: '100',
                    },
                    {
                        name: 'type',
                        type: 'enum',
                        enum: ['BASE', 'DERIVED'],
                    },
                    {
                        name: 'parent_rate_plan_id',
                        type: 'uuid',
                        isNullable: true,
                    },
                    {
                        name: 'derivation_type',
                        type: 'enum',
                        enum: ['PERCENTAGE', 'AMOUNT'],
                        isNullable: true,
                    },
                    {
                        name: 'derivation_value',
                        type: 'decimal',
                        precision: 10,
                        scale: 2,
                        isNullable: true,
                    },
                    {
                        name: 'description',
                        type: 'text',
                        isNullable: true,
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

        // Step 2: Create indexes for rate_plans
        await queryRunner.createIndex(
            'rate_plans',
            new TableIndex({
                name: 'IDX_rate_plans_tenant_hotel',
                columnNames: ['tenant_id', 'hotel_id'],
            }),
        );

        await queryRunner.createIndex(
            'rate_plans',
            new TableIndex({
                name: 'IDX_rate_plans_parent',
                columnNames: ['parent_rate_plan_id'],
            }),
        );

        // Step 3: Create self-referencing foreign key
        await queryRunner.createForeignKey(
            'rate_plans',
            new TableForeignKey({
                name: 'FK_rate_plans_parent',
                columnNames: ['parent_rate_plan_id'],
                referencedTableName: 'rate_plans',
                referencedColumnNames: ['id'],
                onDelete: 'SET NULL',
            }),
        );

        // Step 4: Create channel_rate_mappings table
        await queryRunner.createTable(
            new Table({
                name: 'channel_rate_mappings',
                columns: [
                    {
                        name: 'id',
                        type: 'uuid',
                        isPrimary: true,
                        generationStrategy: 'uuid',
                        default: 'uuid_generate_v4()',
                    },
                    {
                        name: 'rate_plan_id',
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
                        name: 'external_rate_id',
                        type: 'varchar',
                        length: '100',
                        isNullable: true,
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

        // Step 5: Create unique index & foreign key for channel_rate_mappings
        await queryRunner.createIndex(
            'channel_rate_mappings',
            new TableIndex({
                name: 'IDX_channel_rate_mappings_unique',
                columnNames: ['rate_plan_id', 'channel_provider', 'channel_name'],
                isUnique: true,
            }),
        );

        await queryRunner.createIndex(
            'channel_rate_mappings',
            new TableIndex({
                name: 'IDX_channel_rate_mappings_channel',
                columnNames: ['channel_provider', 'channel_name'],
            }),
        );

        await queryRunner.createForeignKey(
            'channel_rate_mappings',
            new TableForeignKey({
                name: 'FK_channel_rate_mappings_rate_plan',
                columnNames: ['rate_plan_id'],
                referencedTableName: 'rate_plans',
                referencedColumnNames: ['id'],
                onDelete: 'CASCADE',
            }),
        );

        // Step 6: Add rate_plan_id column to base_rate table (nullable for migration)
        await queryRunner.addColumn(
            'base_rate',
            new TableColumn({
                name: 'rate_plan_id',
                type: 'uuid',
                isNullable: true,
            }),
        );

        // Step 7: Migrate existing data

        // 7.1: Create default "Best Available Rate" plan for each hotel
        await queryRunner.query(`
            INSERT INTO rate_plans (tenant_id, hotel_id, name, type, is_active)
            SELECT DISTINCT
                tenant_id,
                hotel_id,
                'Best Available Rate',
                'BASE',
                true
            FROM base_rate
            WHERE NOT EXISTS (
                SELECT 1 FROM rate_plans rp
                WHERE rp.hotel_id = base_rate.hotel_id
                AND rp.tenant_id = base_rate.tenant_id
                AND rp.type = 'BASE'
                AND rp.name = 'Best Available Rate'
            );
        `);

        // 7.2: Link existing base_rates to default rate plan
        await queryRunner.query(`
            UPDATE base_rate br
            SET rate_plan_id = (
                SELECT rp.id
                FROM rate_plans rp
                WHERE rp.hotel_id = br.hotel_id
                    AND rp.tenant_id = br.tenant_id
                    AND rp.type = 'BASE'
                    AND rp.name = 'Best Available Rate'
                LIMIT 1
            )
            WHERE rate_plan_id IS NULL;
        `);

        // 7.3: Convert channel_rate_overrides to derived rate plans
        // First, create derived rate plans for each unique channel override
        await queryRunner.query(`
            INSERT INTO rate_plans (tenant_id, hotel_id, name, type, parent_rate_plan_id, derivation_type, derivation_value, is_active)
            SELECT DISTINCT
                br.tenant_id,
                br.hotel_id,
                CONCAT('BAR - ', cro.channel_name),
                'DERIVED',
                br.rate_plan_id,
                'AMOUNT',
                (cro.override_price - br.base_price),
                cro.is_active
            FROM channel_rate_overrides cro
            JOIN base_rate br ON br.id = cro.base_rate_id
            WHERE NOT EXISTS (
                SELECT 1 FROM rate_plans rp
                WHERE rp.name = CONCAT('BAR - ', cro.channel_name)
                AND rp.hotel_id = br.hotel_id
                AND rp.tenant_id = br.tenant_id
            );
        `);

        // 7.4: Create channel mappings for derived rate plans
        await queryRunner.query(`
            INSERT INTO channel_rate_mappings (rate_plan_id, channel_provider, channel_name, is_active)
            SELECT DISTINCT
                rp.id,
                cro.channel_provider,
                cro.channel_name,
                cro.is_active
            FROM channel_rate_overrides cro
            JOIN base_rate br ON br.id = cro.base_rate_id
            JOIN rate_plans rp ON rp.name = CONCAT('BAR - ', cro.channel_name)
                AND rp.hotel_id = br.hotel_id
                AND rp.tenant_id = br.tenant_id
            WHERE NOT EXISTS (
                SELECT 1 FROM channel_rate_mappings crm
                WHERE crm.rate_plan_id = rp.id
                AND crm.channel_provider = cro.channel_provider
                AND crm.channel_name = cro.channel_name
            );
        `);

        // Step 8: Make rate_plan_id NOT NULL
        await queryRunner.changeColumn(
            'base_rate',
            'rate_plan_id',
            new TableColumn({
                name: 'rate_plan_id',
                type: 'uuid',
                isNullable: false,
            }),
        );

        // Step 9: Create index and foreign key for base_rate.rate_plan_id
        await queryRunner.createIndex(
            'base_rate',
            new TableIndex({
                name: 'IDX_base_rate_rate_plan',
                columnNames: ['rate_plan_id'],
            }),
        );

        await queryRunner.createForeignKey(
            'base_rate',
            new TableForeignKey({
                name: 'FK_base_rate_rate_plan',
                columnNames: ['rate_plan_id'],
                referencedTableName: 'rate_plans',
                referencedColumnNames: ['id'],
                onDelete: 'RESTRICT',
            }),
        );
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        // Drop foreign keys
        await queryRunner.dropForeignKey('base_rate', 'FK_base_rate_rate_plan');
        await queryRunner.dropForeignKey('channel_rate_mappings', 'FK_channel_rate_mappings_rate_plan');
        await queryRunner.dropForeignKey('rate_plans', 'FK_rate_plans_parent');

        // Drop indexes
        await queryRunner.dropIndex('base_rate', 'IDX_base_rate_rate_plan');
        await queryRunner.dropIndex('channel_rate_mappings', 'IDX_channel_rate_mappings_channel');
        await queryRunner.dropIndex('channel_rate_mappings', 'IDX_channel_rate_mappings_unique');
        await queryRunner.dropIndex('rate_plans', 'IDX_rate_plans_parent');
        await queryRunner.dropIndex('rate_plans', 'IDX_rate_plans_tenant_hotel');

        // Remove column from base_rate
        await queryRunner.dropColumn('base_rate', 'rate_plan_id');

        // Drop tables
        await queryRunner.dropTable('channel_rate_mappings');
        await queryRunner.dropTable('rate_plans');
    }

}
