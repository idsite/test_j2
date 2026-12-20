import { type INestApplication, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, type OpenAPIObject, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module.js';

/** Общая сборка приложения: используется и сервером, и генерацией OpenAPI-схемы. */
export async function createApp(options: { quiet?: boolean } = {}): Promise<INestApplication> {
  const app = await NestFactory.create(AppModule, options.quiet ? { logger: ['error', 'warn'] } : {});

  app.setGlobalPrefix('api');
  app.enableCors();
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
  return app;
}

export function buildOpenApiDocument(app: INestApplication): OpenAPIObject {
  const config = new DocumentBuilder()
    .setTitle('Кабинет клиента — API')
    .setDescription('Заявка покупателя: статусы обработки и оплаты, позиции, счета. Учебный прототип.')
    .setVersion('0.1.0')
    .build();
  return SwaggerModule.createDocument(app, config);
}
