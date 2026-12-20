import 'reflect-metadata';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { buildOpenApiDocument, createApp } from './bootstrap.js';

/**
 * Пишет OpenAPI-схему в packages/api-client/openapi.json — из неё генерируются типы фронтендов.
 * База данных не нужна: Prisma подключается только при первом запросе.
 */
process.env.DATABASE_URL ??= 'postgresql://unused:unused@localhost:5432/unused';

const target = fileURLToPath(new URL('../../../packages/api-client/openapi.json', import.meta.url));

const app = await createApp({ quiet: true });
writeFileSync(target, `${JSON.stringify(buildOpenApiDocument(app), null, 2)}\n`);
await app.close();

console.log(`OpenAPI-схема записана: ${target}`);
