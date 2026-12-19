export class CategoryResponse {
  id: number;
  name: string;
  /** Cor `#rrggbb`. */
  color: string;
  /** Nome de um ícone do Aether. */
  icon: string;
  archived: boolean;
  position: number;
}

export class ActivityTypeResponse {
  id: number;
  name: string;
  archived: boolean;
  position: number;
}

export class ImpedimentReasonResponse {
  id: number;
  name: string;
  archived: boolean;
  position: number;
}

export class CatalogResponse {
  categories: CategoryResponse[];
  types: ActivityTypeResponse[];
  reasons: ImpedimentReasonResponse[];
}
