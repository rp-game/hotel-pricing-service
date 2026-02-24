import { Module } from '@nestjs/common';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { DbOperationsService } from './db-operations.service';
import { DbOperationsController } from './db-operations.controller';
import { SeedingModule } from './seeders/seeding.module';

@Module({
  imports: [
    SeedingModule,
    ClientsModule.register([
      {
        name: 'NATS_CLIENT',
        transport: Transport.NATS,
        options: {
          servers: [process.env.NATS_URL || 'nats://localhost:4222'],
        },
      },
    ]),
  ],
  controllers: [DbOperationsController],
  providers: [DbOperationsService],
  exports: [DbOperationsService],
})
export class DbOperationsModule {}
