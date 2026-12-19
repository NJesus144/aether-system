import { Module } from '@nestjs/common';
import { PlayerModule } from '../player/player.module.js';
import { DayPlansRepository } from './day-plans.repository.js';
import { DayPlansService } from './day-plans.service.js';

@Module({
  imports: [PlayerModule],
  providers: [DayPlansService, DayPlansRepository],
  exports: [DayPlansService],
})
export class DaysModule {}
