import { Module } from '@nestjs/common';
import { CatalogModule } from '../catalog/catalog.module.js';
import { FocusModule } from '../focus/focus.module.js';
import { PlayerModule } from '../player/player.module.js';
import { GoalsController } from './goals.controller.js';
import { GoalsCoreModule } from './goals-core.module.js';
import { GoalsService } from './goals.service.js';

@Module({
  imports: [GoalsCoreModule, CatalogModule, FocusModule, PlayerModule],
  controllers: [GoalsController],
  providers: [GoalsService],
  exports: [GoalsService],
})
export class GoalsModule {}
