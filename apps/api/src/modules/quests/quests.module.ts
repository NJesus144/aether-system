import { Module } from '@nestjs/common';
import { CatalogModule } from '../catalog/catalog.module.js';
import { DaysModule } from '../days/days.module.js';
import { SeriesModule } from '../series/series.module.js';
import { QuestsController } from './quests.controller.js';
import { QuestsRepository } from './quests.repository.js';
import { QuestsService } from './quests.service.js';

@Module({
  imports: [CatalogModule, DaysModule, SeriesModule],
  controllers: [QuestsController],
  providers: [QuestsService, QuestsRepository],
  exports: [QuestsService],
})
export class QuestsModule {}
