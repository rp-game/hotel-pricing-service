import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { Logger } from '@nestjs/common';
import { MicroserviceOptions, Transport } from '@nestjs/microservices';

async function bootstrap() {
  const natsUrl = process.env.NATS_URL || 'nats://nats:4222';

  // Create NATS microservice only (no HTTP server)
  const app = await NestFactory.createMicroservice<MicroserviceOptions>(AppModule, {
    transport: Transport.NATS,
    options: {
      servers: [natsUrl],
    },
  });

  await app.listen();
  Logger.log(`PricingService NATS microservice connected to: ${natsUrl}`, 'Bootstrap');
  Logger.log(`Service is running in microservice-only mode (no HTTP server)`, 'Bootstrap');
}
bootstrap();
