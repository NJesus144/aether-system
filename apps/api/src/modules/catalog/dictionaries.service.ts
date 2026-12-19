import { Injectable } from '@nestjs/common';
import { ConflictError, NotFoundError, ValidationError } from '../../common/errors/index.js';
import { CatalogRepository } from './catalog.repository.js';
import type { ActivityTypeResponse, ImpedimentReasonResponse } from './dto/catalog.response.js';

type Item = ActivityTypeResponse;

/** As duas listas de nomes do jogador, com as mesmas regras: renomear e arquivar, nunca excluir. */
interface Kind {
  find(id: number): Promise<Item | null>;
  taken(name: string, exceptId?: number): Promise<boolean>;
  create(name: string): Promise<Item>;
  update(id: number, data: { name?: string; archived?: boolean }): Promise<Item>;
  notFound: string;
  nameTaken: string;
  nameRequired: string;
}

@Injectable()
export class DictionariesService {
  private readonly types: Kind;
  private readonly reasons: Kind;

  constructor(private readonly catalog: CatalogRepository) {
    this.types = {
      find: (id) => this.catalog.findType(id),
      taken: (name, except) => this.catalog.typeNameTaken(name, except),
      create: (name) => this.catalog.createType(name),
      update: (id, data) => this.catalog.updateType(id, data),
      notFound: 'TYPE_NOT_FOUND',
      nameTaken: 'TYPE_NAME_TAKEN',
      nameRequired: 'TYPE_NAME_REQUIRED',
    };
    this.reasons = {
      find: (id) => this.catalog.findReason(id),
      taken: (name, except) => this.catalog.reasonNameTaken(name, except),
      create: (name) => this.catalog.createReason(name),
      update: (id, data) => this.catalog.updateReason(id, data),
      notFound: 'REASON_NOT_FOUND',
      nameTaken: 'REASON_NAME_TAKEN',
      nameRequired: 'REASON_NAME_REQUIRED',
    };
  }

  createType(name: string): Promise<ActivityTypeResponse> {
    return this.create(this.types, name);
  }
  renameType(id: number, name: string): Promise<ActivityTypeResponse> {
    return this.rename(this.types, id, name);
  }
  archiveType(id: number): Promise<ActivityTypeResponse> {
    return this.setArchived(this.types, id, true);
  }
  unarchiveType(id: number): Promise<ActivityTypeResponse> {
    return this.setArchived(this.types, id, false);
  }

  createReason(name: string): Promise<ImpedimentReasonResponse> {
    return this.create(this.reasons, name);
  }
  renameReason(id: number, name: string): Promise<ImpedimentReasonResponse> {
    return this.rename(this.reasons, id, name);
  }
  archiveReason(id: number): Promise<ImpedimentReasonResponse> {
    return this.setArchived(this.reasons, id, true);
  }
  unarchiveReason(id: number): Promise<ImpedimentReasonResponse> {
    return this.setArchived(this.reasons, id, false);
  }

  private async create(kind: Kind, raw: string): Promise<Item> {
    const name = this.clean(kind, raw);
    await this.ensureNameIsFree(kind, name);
    return kind.create(name);
  }

  private async rename(kind: Kind, id: number, raw: string): Promise<Item> {
    const item = await this.findExisting(kind, id);
    const name = this.clean(kind, raw);
    if (!item.archived) await this.ensureNameIsFree(kind, name, id);
    return kind.update(id, { name });
  }

  private async setArchived(kind: Kind, id: number, archived: boolean): Promise<Item> {
    const item = await this.findExisting(kind, id);
    if (!archived) await this.ensureNameIsFree(kind, item.name, id);
    return kind.update(id, { archived });
  }

  private clean(kind: Kind, raw: string): string {
    const name = raw.trim();
    if (!name) throw new ValidationError(kind.nameRequired);
    return name;
  }

  private async findExisting(kind: Kind, id: number): Promise<Item> {
    const item = await kind.find(id);
    if (!item) throw new NotFoundError(kind.notFound);
    return item;
  }

  private async ensureNameIsFree(kind: Kind, name: string, exceptId?: number): Promise<void> {
    if (await kind.taken(name, exceptId)) throw new ConflictError(kind.nameTaken);
  }
}
