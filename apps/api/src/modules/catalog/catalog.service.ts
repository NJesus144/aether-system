import { Injectable } from '@nestjs/common';
import { CatalogRepository } from './catalog.repository.js';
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

  categoryExists(id: number): Promise<boolean> {
    return this.catalog.categoryExists(id);
  }

  typeExists(id: number): Promise<boolean> {
    return this.catalog.typeExists(id);
  }

  reasonExists(id: number): Promise<boolean> {
    return this.catalog.reasonExists(id);
  }
}
