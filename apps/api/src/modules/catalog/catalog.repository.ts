import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service.js';

const orderBy = [{ position: 'asc' }, { id: 'asc' }] as const;
const categorySelect = {
  id: true,
  name: true,
  color: true,
  icon: true,
  archived: true,
  position: true,
} as const;
const itemSelect = { id: true, name: true, archived: true, position: true } as const;

export type CatalogStatus = 'missing' | 'archived' | 'active';

export interface CategoryData {
  name: string;
  color: string;
  icon: string;
}

const statusOf = (row: { archived: boolean } | null): CatalogStatus =>
  row ? (row.archived ? 'archived' : 'active') : 'missing';

@Injectable()
export class CatalogRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Categorias com o tempo de foco registrado em cada uma (segundos). */
  async categories() {
    const [rows, sums] = await Promise.all([
      this.prisma.category.findMany({ select: categorySelect, orderBy: [...orderBy] }),
      this.prisma.focusSession.groupBy({
        by: ['categoryId'],
        where: { categoryId: { not: null } },
        _sum: { effectiveSec: true },
      }),
    ]);
    const seconds = new Map(sums.map((s) => [s.categoryId, s._sum.effectiveSec ?? 0]));
    return rows.map((row) => ({ ...row, focusSeconds: seconds.get(row.id) ?? 0 }));
  }

  types() {
    return this.prisma.activityType.findMany({ select: itemSelect, orderBy: [...orderBy] });
  }

  reasons() {
    return this.prisma.impedimentReason.findMany({ select: itemSelect, orderBy: [...orderBy] });
  }

  async categoryStatus(id: number): Promise<CatalogStatus> {
    return statusOf(
      await this.prisma.category.findUnique({ where: { id }, select: { archived: true } }),
    );
  }

  async typeStatus(id: number): Promise<CatalogStatus> {
    return statusOf(
      await this.prisma.activityType.findUnique({ where: { id }, select: { archived: true } }),
    );
  }

  async reasonStatus(id: number): Promise<CatalogStatus> {
    return statusOf(
      await this.prisma.impedimentReason.findUnique({ where: { id }, select: { archived: true } }),
    );
  }

  // --- categorias ---

  findCategory(id: number) {
    return this.prisma.category.findUnique({ where: { id }, select: categorySelect });
  }

  /** Nome já usado por outra categoria ativa (sem diferenciar maiúsculas). */
  async categoryNameTaken(name: string, exceptId?: number): Promise<boolean> {
    return (
      (await this.prisma.category.count({
        where: {
          archived: false,
          name: { equals: name, mode: 'insensitive' },
          ...(exceptId !== undefined && { id: { not: exceptId } }),
        },
      })) > 0
    );
  }

  async createCategory(data: CategoryData) {
    const last = await this.prisma.category.aggregate({ _max: { position: true } });
    return this.prisma.category.create({
      data: { ...data, position: (last._max.position ?? -1) + 1 },
      select: categorySelect,
    });
  }

  updateCategory(id: number, data: Partial<CategoryData> & { archived?: boolean }) {
    return this.prisma.category.update({ where: { id }, data, select: categorySelect });
  }

  // --- tipos de atividade ---

  findType(id: number) {
    return this.prisma.activityType.findUnique({ where: { id }, select: itemSelect });
  }

  async typeNameTaken(name: string, exceptId?: number): Promise<boolean> {
    return (
      (await this.prisma.activityType.count({
        where: {
          archived: false,
          name: { equals: name, mode: 'insensitive' },
          ...(exceptId !== undefined && { id: { not: exceptId } }),
        },
      })) > 0
    );
  }

  async createType(name: string) {
    const last = await this.prisma.activityType.aggregate({ _max: { position: true } });
    return this.prisma.activityType.create({
      data: { name, position: (last._max.position ?? -1) + 1 },
      select: itemSelect,
    });
  }

  updateType(id: number, data: { name?: string; archived?: boolean }) {
    return this.prisma.activityType.update({ where: { id }, data, select: itemSelect });
  }

  // --- motivos de impedimento ---

  findReason(id: number) {
    return this.prisma.impedimentReason.findUnique({ where: { id }, select: itemSelect });
  }

  async reasonNameTaken(name: string, exceptId?: number): Promise<boolean> {
    return (
      (await this.prisma.impedimentReason.count({
        where: {
          archived: false,
          name: { equals: name, mode: 'insensitive' },
          ...(exceptId !== undefined && { id: { not: exceptId } }),
        },
      })) > 0
    );
  }

  async createReason(name: string) {
    const last = await this.prisma.impedimentReason.aggregate({ _max: { position: true } });
    return this.prisma.impedimentReason.create({
      data: { name, position: (last._max.position ?? -1) + 1 },
      select: itemSelect,
    });
  }

  updateReason(id: number, data: { name?: string; archived?: boolean }) {
    return this.prisma.impedimentReason.update({ where: { id }, data, select: itemSelect });
  }
}
