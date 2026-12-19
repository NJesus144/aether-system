import { IsIn } from 'class-validator';

export const REORDER_DIRECTIONS = ['up', 'down'] as const;
export type ReorderDirection = (typeof REORDER_DIRECTIONS)[number];

export class ReorderQuestDto {
  @IsIn(REORDER_DIRECTIONS)
  direction: ReorderDirection;
}
