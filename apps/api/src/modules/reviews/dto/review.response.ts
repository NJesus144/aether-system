export class ReviewItemResponse {
  questId: number;
  questTitle: string;
  /** keep | tomorrow | date | undated | cancel */
  action: string;
  targetDay: string | null;
  reasonId: number | null;
  reasonName: string | null;
  note: string;
}

export class ReviewResponse {
  day: string;
  /** Nulo = sem avaliação. */
  rating: number | null;
  wentWell: string;
  hindered: string;
  changeTomorrow: string;
  closedAt: Date;
  items: ReviewItemResponse[];
}
