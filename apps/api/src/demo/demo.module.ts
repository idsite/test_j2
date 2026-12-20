import { Module } from '@nestjs/common';
import { DemoController } from './demo.controller.js';
import { ScenarioService } from './scenario.service.js';

@Module({
  controllers: [DemoController],
  providers: [ScenarioService],
})
export class DemoModule {}
