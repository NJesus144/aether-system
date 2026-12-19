import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { todayIn } from '@aether/domain';
import type { Env } from '../../config/env.js';

/** Relógio da aplicação: o "hoje" do jogador é sempre calculado no fuso `APP_TIMEZONE`. */
@Injectable()
export class ClockService {
  constructor(private readonly config: ConfigService<Env, true>) {}

  now(): Date {
    return new Date();
  }

  /** Dia atual (`YYYY-MM-DD`) no fuso do jogador. */
  today(): string {
    return todayIn(this.config.get('APP_TIMEZONE', { infer: true }), this.now());
  }
}
