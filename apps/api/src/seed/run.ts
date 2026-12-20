import { env } from '../config/env.js';
import { applyScenario } from '../demo/apply-scenario.js';
import { loadMaterials } from '../demo/materials.js';
import { BASE_SCENARIO } from '../demo/scenarios.js';
import { createPrismaClient } from '../prisma/create-client.js';

/**
 * Первичное наполнение БД из materials/.
 * Идемпотентно: если учебная заявка уже есть, ничего не меняет (её состояние могли изменить в админке).
 * `--force` возвращает заявку к исходному состоянию из materials/.
 */
const force = process.argv.includes('--force');
const prisma = createPrismaClient(env.databaseUrl);

try {
  const materials = loadMaterials();
  const existing = await prisma.order.findUnique({ where: { number: materials.number }, select: { id: true } });

  if (existing && !force) {
    console.log(`Сид: заявка № ${materials.number} уже есть, пропускаю. Сброс: добавьте --force.`);
  } else {
    await applyScenario(prisma, materials, BASE_SCENARIO);
    console.log(
      `Сид: заявка № ${materials.number} приведена к состоянию «${BASE_SCENARIO}» — ` +
        `${materials.processedCount} из ${materials.totalCount} позиций, счёт ${materials.invoice.number}.`,
    );
  }
} finally {
  await prisma.$disconnect();
}
