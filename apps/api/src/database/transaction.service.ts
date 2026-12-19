import { Injectable } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from './prisma.service.js';

export interface TransactionOptions {
  /** Padrão do banco (READ COMMITTED); leituras de várias tabelas que precisam de um retrato só usam RepeatableRead. */
  isolationLevel?: Prisma.TransactionIsolationLevel;
  /** Tempo máximo da transação em ms (padrão do Prisma: 5 s). */
  timeout?: number;
}

/**
 * Executa várias escritas numa transação. O service recebe esta classe (nunca o PrismaService)
 * e repassa o `tx` aos métodos dos repositories.
 */
@Injectable()
export class TransactionService {
  constructor(private readonly prisma: PrismaService) {}

  run<T>(
    operation: (tx: Prisma.TransactionClient) => Promise<T>,
    options?: TransactionOptions,
  ): Promise<T> {
    return options
      ? this.prisma.$transaction(operation, options)
      : this.prisma.$transaction(operation);
  }
}
