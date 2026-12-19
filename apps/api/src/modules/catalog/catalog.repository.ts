import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service.js';

const orderBy = [{ position: 'asc' }, { id: 'asc' }] as const;

@Injectable()
export class CatalogRepository {
  constructor(private readonly prisma: PrismaService) {}

  categories() {
    return this.prisma.category.findMany({
      select: { id: true, name: true, color: true, icon: true, archived: true, position: true },
      orderBy: [...orderBy],
    });
  }

  types() {
    return this.prisma.activityType.findMany({
      select: { id: true, name: true, archived: true, position: true },
      orderBy: [...orderBy],
    });
  }

  reasons() {
    return this.prisma.impedimentReason.findMany({
      select: { id: true, name: true, archived: true, position: true },
      orderBy: [...orderBy],
    });
  }

  async categoryExists(id: number): Promise<boolean> {
    return (await this.prisma.category.count({ where: { id } })) > 0;
  }

  async typeExists(id: number): Promise<boolean> {
    return (await this.prisma.activityType.count({ where: { id } })) > 0;
  }

  async reasonExists(id: number): Promise<boolean> {
    return (await this.prisma.impedimentReason.count({ where: { id } })) > 0;
  }
}
