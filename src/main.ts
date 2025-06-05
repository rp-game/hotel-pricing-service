import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { Logger } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const port = process.env.PORT || 3005; // Default port for pricing-service

  // Swagger setup
  const config = new DocumentBuilder()
    .setTitle('SaziHotel Pricing Service')
    .setDescription('API documentation for the SaziHotel Pricing Service')
    .setVersion('1.0')
    .addTag('pricing')
    .build();
  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api-docs', app, document);

  await app.listen(port);
  Logger.log(`PricingService is running on: http://localhost:${port}`, 'Bootstrap');
  Logger.log(`Swagger UI available at http://localhost:${port}/api-docs`, 'Bootstrap');
}
bootstrap();
