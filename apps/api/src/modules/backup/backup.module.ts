import { Module } from '@nestjs/common';
import { ProgressModule } from '../progress/progress.module.js';
import { BackupController } from './backup.controller.js';
import { BackupRepository } from './backup.repository.js';
import { BackupService } from './backup.service.js';

@Module({
  imports: [ProgressModule],
  controllers: [BackupController],
  providers: [BackupService, BackupRepository],
})
export class BackupModule {}
