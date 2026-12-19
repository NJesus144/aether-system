import { ReviewResponse } from '../../reviews/dto/review.response.js';
import { DaySummaryResponse } from './day-summary.response.js';

export class ReviewPendingResponse {
  id: number;
  title: string;
  estimateMin: number | null;
  priority: boolean;
}

export class DayQuestStatusResponse {
  id: number;
  title: string;
  /** done | pending | cancelled | deferred (adiada) | moved (transferida) */
  status: string;
}

/** Resumo automático do dia, pendências e a revisão registrada (se houver). */
export class DayReviewResponse {
  day: string;
  summary: DaySummaryResponse;
  /** Pendências ainda abertas no dia. */
  pending: ReviewPendingResponse[];
  /** Quests concluídas do dia com Entrega. */
  deliveries: number;
  /** Quests adiadas para depois deste dia. */
  deferred: number;
  /** Situação de cada quest do dia, inclusive as que saíram dele. */
  quests: DayQuestStatusResponse[];
  /** Nulo = o dia ainda não foi encerrado. */
  review: ReviewResponse | null;
}
