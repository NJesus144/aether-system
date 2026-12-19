import {
  deferrals,
  effectiveAttribute,
  xpQuest,
  type AttributeChoice,
  type AttributeKey,
  type QuestFact,
} from '@aether/domain';
import type {
  QuestDetailResponse,
  QuestMoveResponse,
  QuestResponse,
} from './dto/quest.response.js';
import type { QuestRow } from './quests.repository.js';

/** Fatos de uma quest para o `ledger` do `@aether/domain`. */
export function toFact(row: QuestRow): QuestFact {
  return {
    id: row.id,
    day: row.date,
    doneOn: row.doneOn,
    cancelled: row.cancelled,
    removed: false,
    priority: row.priority,
    delivery: row.delivery,
    base: row.xpBase,
    estimateMin: row.estimateMin,
    category: row.categoryId,
    typeIndex: row.type?.position ?? null,
    moves: row.moves.map((m) => ({ from: m.from, to: m.to, kind: m.kind })),
  };
}

function statusOf(row: QuestRow): string {
  if (row.cancelled) return 'cancelled';
  if (row.doneOn) return 'done';
  return row.xpBase !== null ? 'in_progress' : 'pending';
}

/** Atributo que a quest rende hoje (manual, "sem atributo" ou o automático/congelado). */
export function attributeOf(row: QuestRow): AttributeKey | null {
  return effectiveAttribute({
    title: row.title,
    categoryName: row.category?.name ?? null,
    typeIndex: row.type?.position ?? null,
    attribute: row.attribute as AttributeChoice,
    done: !!row.doneOn,
    earned: row.earnedAttribute as AttributeKey | 'none' | null,
  });
}

export function toResponse(row: QuestRow, priorityDropped = false): QuestResponse {
  const fact = toFact(row);
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    reference: row.reference,
    date: row.date,
    estimateMin: row.estimateMin,
    categoryId: row.categoryId,
    categoryName: row.category?.name ?? null,
    categoryColor: row.category?.color ?? null,
    typeId: row.typeId,
    typeName: row.type?.name ?? null,
    priority: row.priority,
    delivery: row.delivery,
    attribute: row.attribute,
    attributeKey: attributeOf(row),
    doneOn: row.doneOn,
    doneAt: row.doneAt,
    cancelled: row.cancelled,
    status: statusOf(row),
    xp: xpQuest({
      base: row.xpBase,
      estimateMin: row.estimateMin,
      priority: row.priority,
      delivery: row.delivery,
    }),
    xpBase: row.xpBase,
    position: row.position,
    createdOn: row.createdOn,
    recurring: row.seriesId !== null,
    seriesId: row.seriesId,
    occasion: row.occasion,
    recurrence: row.series
      ? { frequency: row.series.frequency, weekdays: row.series.weekdays }
      : null,
    deferrals: deferrals(fact).length,
    focusSeconds: row.sessions.reduce((n, s) => n + s.effectiveSec, 0),
    priorityDropped,
  };
}

export function toDetail(row: QuestRow, moves: QuestMoveResponse[]): QuestDetailResponse {
  const quest = toResponse(row);
  return Object.assign(quest, { moves, hasHistory: moves.length > 0 || row.moves.length > 0 });
}
