import { Injectable } from '@nestjs/common';
import { CatalogRepository, type CatalogStatus } from './catalog.repository.js';
import type { CatalogResponse } from './dto/catalog.response.js';

@Injectable()
export class CatalogService {
  constructor(private readonly catalog: CatalogRepository) {}

  /** Categorias, tipos e motivos, ativos e arquivados, na ordem de exibição. */
  async get(): Promise<CatalogResponse> {
    const [categories, types, reasons] = await Promise.all([
      this.catalog.categories(),
      this.catalog.types(),
      this.catalog.reasons(),
    ]);
    return { categories, types, reasons };
  }

  /** `missing`, `archived` (existe mas não aceita novos usos) ou `active`. */
  categoryStatus(id: number): Promise<CatalogStatus> {
    return this.catalog.categoryStatus(id);
  }

  typeStatus(id: number): Promise<CatalogStatus> {
    return this.catalog.typeStatus(id);
  }

  reasonStatus(id: number): Promise<CatalogStatus> {
    return this.catalog.reasonStatus(id);
  }
}
