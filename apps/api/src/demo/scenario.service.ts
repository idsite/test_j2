import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { applyScenario } from './apply-scenario.js';
import type { DemoStateDto } from './demo.dto.js';
import { loadMaterials, type Materials } from './materials.js';
import { SCENARIO_KEYS, SCENARIOS, type ScenarioKey } from './scenarios.js';

@Injectable()
export class ScenarioService {
  private materials: Materials | null = null;

  constructor(private readonly prisma: PrismaService) {}

  async state(): Promise<DemoStateDto> {
    const materials = this.getMaterials();
    const order = await this.prisma.order.findUnique({
      where: { number: materials.number },
      select: { demoScenarioKey: true },
    });
    const activeKey = SCENARIO_KEYS.find((key) => key === order?.demoScenarioKey) ?? null;

    return { orderNumber: materials.number, activeKey, scenarios: [...SCENARIOS] };
  }

  async apply(key: ScenarioKey): Promise<DemoStateDto> {
    await applyScenario(this.prisma, this.getMaterials(), key);
    return this.state();
  }

  /** Учебные данные читаем с диска один раз, при первом обращении. */
  private getMaterials(): Materials {
    this.materials ??= loadMaterials();
    return this.materials;
  }
}
