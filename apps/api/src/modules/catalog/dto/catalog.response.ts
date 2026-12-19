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

/** Categoria da listagem, com o tempo de foco já registrado nela (em segundos). */
export class CatalogCategoryResponse extends CategoryResponse {
  focusSeconds: number;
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
  categories: CatalogCategoryResponse[];
  types: ActivityTypeResponse[];
  reasons: ImpedimentReasonResponse[];
}
