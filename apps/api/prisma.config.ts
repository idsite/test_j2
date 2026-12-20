import { existsSync } from 'node:fs';
import { defineConfig } from 'prisma/config';

// Prisma 7 сам .env не читает. Берём корневой .env монорепозитория,
// уже заданные переменные окружения (например, в Docker) не перезаписываются.
for (const file of ['.env', '../../.env']) {
  if (existsSync(file)) process.loadEnvFile(file);
}

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx src/seed/run.ts',
  },
  datasource: {
    // `prisma generate` работает и без БД (сборка образа), поэтому значение необязательное.
    url: process.env.DATABASE_URL ?? '',
  },
});
