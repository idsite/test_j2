import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { SwaggerModule } from '@nestjs/swagger';
import { buildOpenApiDocument, createApp } from './bootstrap.js';
import { env } from './config/env.js';

const app = await createApp();

SwaggerModule.setup('api/docs', app, () => buildOpenApiDocument(app));
app.enableShutdownHooks();

await app.listen(env.port, '0.0.0.0');
new Logger('Bootstrap').log(`API: http://localhost:${env.port}/api · Swagger: http://localhost:${env.port}/api/docs`);
