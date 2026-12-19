import { Module } from '@nestjs/common';
import { SeriesModule } from '../series/series.module.js';
import { PlayerController } from './player.controller.js';
import { PlayerRepository } from './player.repository.js';
import { PlayerService } from './player.service.js';

@Module({
  imports: [SeriesModule],
  controllers: [PlayerController],
  providers: [PlayerService, PlayerRepository],
  exports: [PlayerService],
})
export class PlayerModule {}
