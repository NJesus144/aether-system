import { Module } from '@nestjs/common';
import { DaysModule } from '../days/days.module.js';
import { FocusModule } from '../focus/focus.module.js';
import { GoalsModule } from '../goals/goals.module.js';
import { PlayerModule } from '../player/player.module.js';
import { QuestsModule } from '../quests/quests.module.js';
import { ReviewsModule } from '../reviews/reviews.module.js';
import { DayReviewController } from './day-review.controller.js';
import { ProgressController } from './progress.controller.js';
import { ProgressFactsService } from './progress-facts.service.js';
import { ProgressRepository } from './progress.repository.js';
import { ProgressService } from './progress.service.js';
import { SyncProgressUseCase } from './use-cases/sync-progress.use-case.js';

@Module({
  imports: [QuestsModule, DaysModule, PlayerModule, FocusModule, ReviewsModule, GoalsModule],
  controllers: [ProgressController, DayReviewController],
  exports: [ProgressService],
  providers: [ProgressService, ProgressFactsService, ProgressRepository, SyncProgressUseCase],
})
export class ProgressModule {}
