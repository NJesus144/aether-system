import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { todayIn } from '@aether/domain';
import type { Env } from '../../config/env.js';

/** Relógio da aplicação: o "hoje" do jogador é sempre calculado no fuso `APP_TIMEZONE`. */
@Injectable()
export class ClockService {
  /** Relógio parado num instante, usado só pelos testes de tela (`/api/test/clock`, NODE_ENV=test). */
  private fixedAt: number | null = null;

  constructor(private readonly config: ConfigService<Env, true>) {}

  now(): Date {
    return new Date(this.fixedAt ?? Date.now());
  }

  /** Fuso do jogador (calendário IANA). */
  timeZone(): string {
    return this.config.get('APP_TIMEZONE', { infer: true });
  }

  /** Dia atual (`YYYY-MM-DD`) no fuso do jogador. */
  today(): string {
    return todayIn(this.timeZone(), this.now());
  }

  /** Para o relógio em `at` até o próximo ajuste (testes: o tempo só anda quando o teste manda). */
  set(at: Date): void {
    this.fixedAt = at.getTime();
  }

  /** Volta ao relógio real (testes). */
  reset(): void {
    this.fixedAt = null;
  }
}
