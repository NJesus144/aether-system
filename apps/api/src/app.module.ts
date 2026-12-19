import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { validateEnv } from './config/env.js';
import { ClockModule } from './common/clock/clock.module.js';
import { TestClockModule } from './common/clock/test-clock.module.js';
import { DatabaseModule } from './database/database.module.js';
import { HealthModule } from './health/health.module.js';
import { BackupModule } from './modules/backup/backup.module.js';
import { CatalogModule } from './modules/catalog/catalog.module.js';
import { DashboardModule } from './modules/dashboard/dashboard.module.js';
import { DaysModule } from './modules/days/days.module.js';
import { FocusModule } from './modules/focus/focus.module.js';
import { GoalsModule } from './modules/goals/goals.module.js';
import { PlayerModule } from './modules/player/player.module.js';
import { ReviewsModule } from './modules/reviews/reviews.module.js';
import { ProfileModule } from './modules/profile/profile.module.js';
import { ProgressModule } from './modules/progress/progress.module.js';
import { SeriesModule } from './modules/series/series.module.js';
import { QuestsModule } from './modules/quests/quests.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnv }),
    DatabaseModule,
    ClockModule,
    HealthModule,
    PlayerModule,
    CatalogModule,
    DaysModule,
    SeriesModule,
    QuestsModule,
    FocusModule,
    ReviewsModule,
    GoalsModule,
    ProgressModule,
    ProfileModule,
    DashboardModule,
    BackupModule,
    // Relógio controlado dos testes de tela: nunca fora de NODE_ENV=test.
    ...(process.env.NODE_ENV === 'test' ? [TestClockModule] : []),
    // features: cada nova feature entra aqui (a skill nb:new-feature faz isso)
  ],
})
export class AppModule {}
