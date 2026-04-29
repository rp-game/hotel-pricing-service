import { Module } from '@nestjs/common';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { DbOperationsService } from './db-operations.service';
import { DbOperationsController } from './db-operations.controller';
import { SeedingModule } from './seeders/seeding.module';
import { HotelDeleteService } from './hotel-delete.service';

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
  providers: [DbOperationsService, HotelDeleteService],
  exports: [DbOperationsService],
})
export class DbOperationsModule {}
