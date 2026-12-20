import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

// Корневой .env монорепозитория (локальная разработка). В Docker переменные приходят из compose
// и не перезаписываются: loadEnvFile не трогает уже заданные значения.
for (const file of [resolve(process.cwd(), '.env'), resolve(process.cwd(), '../../.env')]) {
  if (existsSync(file)) process.loadEnvFile(file);
}

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Не задана переменная окружения ${name}`);
  return value;
}

export const env = {
  get databaseUrl(): string {
    return required('DATABASE_URL');
  },
  get port(): number {
    return Number(process.env.PORT ?? 3000);
  },
  /** Включает /api/demo/* — готовые сценарии состояния заявки. */
  get demoMode(): boolean {
    return (process.env.DEMO_MODE ?? 'false') === 'true';
  },
  get materialsDir(): string | undefined {
    return process.env.MATERIALS_DIR || undefined;
  },
};
