import { Module } from '@nestjs/common';
import { GoalsRealignService } from './goals-realign.service.js';
import { GoalsRepository } from './goals.repository.js';

/** Persistência das metas e o realinhamento; sem dependências, para o jogador poder usá-lo. */
@Module({
  providers: [GoalsRepository, GoalsRealignService],
  exports: [GoalsRepository, GoalsRealignService],
})
export class GoalsCoreModule {}
