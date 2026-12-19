import { Injectable } from '@nestjs/common';
import { ConflictError, NotFoundError, ValidationError } from '../../common/errors/index.js';
import { CatalogRepository } from './catalog.repository.js';
import type { CategoryResponse } from './dto/catalog.response.js';
import type { CreateCategoryDto, UpdateCategoryDto } from './dto/category.dto.js';

/** Categorias de quests: nunca são excluídas, só arquivadas (o histórico e o tempo ficam). */
@Injectable()
export class CategoriesService {
  constructor(private readonly catalog: CatalogRepository) {}

  async create(dto: CreateCategoryDto): Promise<CategoryResponse> {
    const name = this.cleanName(dto.name);
    await this.ensureNameIsFree(name);
    return this.catalog.createCategory({ name, color: dto.color, icon: dto.icon });
  }

  async update(id: number, dto: UpdateCategoryDto): Promise<CategoryResponse> {
    const category = await this.findExisting(id);
    const name = this.cleanName(dto.name);
    if (!category.archived) await this.ensureNameIsFree(name, id);
    return this.catalog.updateCategory(id, { name, color: dto.color, icon: dto.icon });
  }

  async archive(id: number): Promise<CategoryResponse> {
    await this.findExisting(id);
    return this.catalog.updateCategory(id, { archived: true });
  }

  /** Reativar também exige nome livre entre as ativas. */
  async unarchive(id: number): Promise<CategoryResponse> {
    const category = await this.findExisting(id);
    await this.ensureNameIsFree(category.name, id);
    return this.catalog.updateCategory(id, { archived: false });
  }

  private cleanName(raw: string): string {
    const name = raw.trim();
    if (!name) throw new ValidationError('CATEGORY_NAME_REQUIRED');
    return name;
  }

  private async findExisting(id: number) {
    const category = await this.catalog.findCategory(id);
    if (!category) throw new NotFoundError('CATEGORY_NOT_FOUND');
    return category;
  }

  private async ensureNameIsFree(name: string, exceptId?: number): Promise<void> {
    if (await this.catalog.categoryNameTaken(name, exceptId)) {
      throw new ConflictError('CATEGORY_NAME_TAKEN');
    }
  }
}
