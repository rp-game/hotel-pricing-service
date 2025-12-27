import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DatabaseService } from './database.service';
import * as entities from './entities';
import * as repositories from './repositories';
import { SnakeNamingStrategy } from './snake-naming.strategy';

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        type: 'postgres',
        host: configService.get('DB_HOST', 'localhost'),
        port: configService.get<number>('DB_PORT', 5432),
        username: configService.get('DB_USERNAME', 'postgres'),
        password: configService.get('DB_PASSWORD', 'postgres'),
        database: configService.get('DB_DATABASE', 'sz_pricing'),
        entities: Object.values(entities),
        migrations: ['dist/database/migrations/*.js'],
        migrationsRun: configService.get('NODE_ENV', 'development') === 'development',
        synchronize: configService.get('NODE_ENV', 'development') !== 'production',
        logging: configService.get('NODE_ENV', 'development') !== 'production',
        namingStrategy: new SnakeNamingStrategy(),
      }),
    }),
    TypeOrmModule.forFeature(Object.values(entities)),
  ],
  providers: [
    DatabaseService,
    ...Object.values(repositories),
  ],
  exports: [
    DatabaseService,
    ...Object.values(repositories),
  ],
})
export class DatabaseModule {}
