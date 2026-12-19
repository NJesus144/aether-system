import { Module } from '@nestjs/common';
import { PlayerModule } from '../player/player.module.js';
import { QuestsModule } from '../quests/quests.module.js';
import { FocusController } from './focus.controller.js';
import { FocusRepository } from './focus.repository.js';
import { FocusSessionsService } from './focus-sessions.service.js';
import { FocusService } from './focus.service.js';

@Module({
  imports: [QuestsModule, PlayerModule],
  controllers: [FocusController],
  providers: [FocusService, FocusSessionsService, FocusRepository],
  exports: [FocusSessionsService],
})
export class FocusModule {}
