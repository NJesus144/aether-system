import { Module } from '@nestjs/common';
import { CatalogModule } from '../catalog/catalog.module.js';
import { FocusModule } from '../focus/focus.module.js';
import { PlayerModule } from '../player/player.module.js';
import { ProgressModule } from '../progress/progress.module.js';
import { DashboardController } from './dashboard.controller.js';
import { DashboardRepository } from './dashboard.repository.js';
import { DashboardService } from './dashboard.service.js';

@Module({
  imports: [CatalogModule, FocusModule, PlayerModule, ProgressModule],
  controllers: [DashboardController],
  providers: [DashboardService, DashboardRepository],
})
export class DashboardModule {}
