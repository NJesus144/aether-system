import { Module } from '@nestjs/common';
import { PlayerModule } from '../player/player.module.js';
import { ProgressModule } from '../progress/progress.module.js';
import { QuestsModule } from '../quests/quests.module.js';
import { ProfileController } from './profile.controller.js';
import { ProfileService } from './profile.service.js';

@Module({
  imports: [PlayerModule, ProgressModule, QuestsModule],
  controllers: [ProfileController],
  providers: [ProfileService],
})
export class ProfileModule {}
