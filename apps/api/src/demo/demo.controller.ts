import {
  type CanActivate,
  Controller,
  Get,
  HttpCode,
  Injectable,
  NotFoundException,
  Param,
  ParseEnumPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiNotFoundResponse, ApiOkResponse, ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';
import { env } from '../config/env.js';
import { DemoStateDto } from './demo.dto.js';
import { ScenarioService } from './scenario.service.js';
import { SCENARIO_KEYS, type ScenarioKey } from './scenarios.js';

/** Без DEMO_MODE=true демо-эндпоинтов как будто нет: кабинет по 404 прячет демо-панель. */
@Injectable()
class DemoModeGuard implements CanActivate {
  canActivate(): boolean {
    if (!env.demoMode) throw new NotFoundException();
    return true;
  }
}

// eslint-disable-next-line no-useless-assignment -- используется в декораторе параметра ниже, правило этого не видит
const ScenarioKeyEnum = Object.fromEntries(SCENARIO_KEYS.map((key) => [key, key])) as Record<ScenarioKey, ScenarioKey>;

@ApiTags('Демо-сценарии')
@Controller('demo/scenarios')
@UseGuards(DemoModeGuard)
@ApiNotFoundResponse({ description: 'Демо-режим выключен (DEMO_MODE) или сценарий не существует' })
export class DemoController {
  constructor(private readonly scenarios: ScenarioService) {}

  @Get()
  @ApiOperation({ summary: 'Список готовых состояний учебной заявки' })
  @ApiOkResponse({ type: DemoStateDto })
  state(): Promise<DemoStateDto> {
    return this.scenarios.state();
  }

  @Post(':key/apply')
  @HttpCode(200)
  @ApiOperation({ summary: 'Привести учебную заявку к выбранному состоянию' })
  @ApiParam({ name: 'key', enum: SCENARIO_KEYS, enumName: 'ScenarioKey' })
  @ApiOkResponse({ type: DemoStateDto })
  apply(
    @Param('key', new ParseEnumPipe(ScenarioKeyEnum, { exceptionFactory: () => new NotFoundException('Нет такого сценария.') }))
    key: ScenarioKey,
  ): Promise<DemoStateDto> {
    return this.scenarios.apply(key);
  }
}
