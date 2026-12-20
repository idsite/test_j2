import { ApiProperty } from '@nestjs/swagger';
import { SCENARIO_KEYS, type ScenarioKey } from './scenarios.js';

export class ScenarioDto {
  @ApiProperty({ enum: SCENARIO_KEYS, enumName: 'ScenarioKey' }) key: ScenarioKey;
  @ApiProperty() title: string;
  @ApiProperty() description: string;
}

export class DemoStateDto {
  @ApiProperty({ description: 'Номер учебной заявки, к которой применяются сценарии.' }) orderNumber: string;
  @ApiProperty({
    enum: SCENARIO_KEYS,
    enumName: 'ScenarioKey',
    nullable: true,
    description: 'Последний применённый сценарий; null, если заявку после этого меняли вручную в админке.',
  })
  activeKey: ScenarioKey | null;
  @ApiProperty({ type: [ScenarioDto] }) scenarios: ScenarioDto[];
}
