import { Module } from '@nestjs/common';
import { DaysModule } from '../days/days.module.js';
import { FocusModule } from '../focus/focus.module.js';
import { PlayerModule } from '../player/player.module.js';
import { QuestsModule } from '../quests/quests.module.js';
import { ProgressController } from './progress.controller.js';
import { ProgressService } from './progress.service.js';

@Module({
  imports: [QuestsModule, DaysModule, PlayerModule, FocusModule],
  controllers: [ProgressController],
  providers: [ProgressService],
})
export class ProgressModule {}
