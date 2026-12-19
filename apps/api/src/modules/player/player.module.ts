import { Module } from '@nestjs/common';
import { GoalsCoreModule } from '../goals/goals-core.module.js';
import { SeriesModule } from '../series/series.module.js';
import { PlayerController } from './player.controller.js';
import { PlayerRepository } from './player.repository.js';
import { PlayerService } from './player.service.js';

@Module({
  imports: [SeriesModule, GoalsCoreModule],
  controllers: [PlayerController],
  providers: [PlayerService, PlayerRepository],
  exports: [PlayerService],
})
export class PlayerModule {}
