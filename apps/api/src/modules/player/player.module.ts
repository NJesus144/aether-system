import { Module } from '@nestjs/common';
import { PlayerController } from './player.controller.js';
import { PlayerRepository } from './player.repository.js';
import { PlayerService } from './player.service.js';

@Module({
  controllers: [PlayerController],
  providers: [PlayerService, PlayerRepository],
  exports: [PlayerService],
})
export class PlayerModule {}
