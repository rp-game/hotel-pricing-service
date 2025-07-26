import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { Logger } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { MicroserviceOptions, Transport } from '@nestjs/microservices';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const port = process.env.PORT || 3005; // Default port for pricing-service

  // Configure NATS microservice
  const natsUrl = process.env.NATS_URL || 'nats://nats:4222';
  app.connectMicroservice<MicroserviceOptions>({
    transport: Transport.NATS,
    options: {
      servers: [natsUrl],
    },
  });

  // Swagger setup
  const config = new DocumentBuilder()
    .setTitle('SaziHotel Pricing Service')
    .setDescription('API documentation for the SaziHotel Pricing Service')
    .setVersion('1.0')
    .addTag('pricing')
    .build();
  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api-docs', app, document);

  // Start all microservices
  await app.startAllMicroservices();
  
  await app.listen(port);
  Logger.log(`PricingService HTTP API is running on: http://localhost:${port}`, 'Bootstrap');
  Logger.log(`PricingService NATS microservice connected to: ${natsUrl}`, 'Bootstrap');
  Logger.log(`Swagger UI available at http://localhost:${port}/api-docs`, 'Bootstrap');
}
bootstrap();
