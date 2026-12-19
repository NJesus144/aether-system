import { Injectable, Logger } from '@nestjs/common';
import { ClockService } from '../../common/clock/clock.service.js';
import { NotFoundError } from '../../common/errors/app-error.js';
import { TransactionService } from '../../database/transaction.service.js';
import type { Prisma } from '../../generated/prisma/client.js';
import { ProgressService } from '../progress/progress.service.js';
import {
  BACKUP_APP,
  BACKUP_VERSION,
  parseBackup,
  type BackupData,
  type BackupFile,
} from './backup-format.js';
import { statsOf, summarize, type BackupSummary } from './backup-summary.js';
import { exportCsv, exportMarkdown } from './backup-text.js';
import { BackupRepository } from './backup.repository.js';
import type { BackupStatusResponse } from './dto/backup.response.js';

/** B12: cópias do estado anterior guardadas a cada restauração. */
export const SNAPSHOTS_KEPT = 3;
/** Ler, copiar e regravar um perfil grande cabe com folga; o padrão do Prisma é 5 s. */
const RESTORE_TIMEOUT_MS = 120_000;
/** Leituras de todas as tabelas veem um retrato só (nada pela metade com outra gravação ao lado). */
const SNAPSHOT_READ = { isolationLevel: 'RepeatableRead', timeout: 60_000 } as const;

@Injectable()
export class BackupService {
  private readonly logger = new Logger(BackupService.name);

  constructor(
    private readonly backups: BackupRepository,
    private readonly transactions: TransactionService,
    private readonly progress: ProgressService,
    private readonly clock: ClockService,
  ) {}

  async status(): Promise<BackupStatusResponse> {
    const [lastBackupAt, snapshots] = await Promise.all([
      this.backups.lastBackupAt(),
      this.backups.countSnapshots(),
    ]);
    return { lastBackupAt, snapshots };
  }

  /** Regra 1: o arquivo completo, restaurável. Grava a data do último backup (já dentro dele). */
  async exportJson(): Promise<BackupFile> {
    const exportedAt = this.clock.now();
    const data = await this.readAll();
    // Gravada depois da leitura, fora do retrato: não disputa a linha do jogador com outra gravação.
    await this.backups.touchLastBackup(exportedAt);
    return this.fileOf(
      { ...data, player: { ...data.player, lastBackupAt: exportedAt } },
      exportedAt,
    );
  }

  /** Regra 2: quests e registros de tempo. */
  async exportCsv(): Promise<string> {
    return exportCsv(await this.readAll(), this.clock.timeZone());
  }

  /** Regra 3: reflexões e resumos dos dias. */
  async exportMarkdown(): Promise<string> {
    const data = await this.readAll();
    return exportMarkdown(data, statsOf(data, this.clock.today()).stats.xpByDay);
  }

  /** Regra 4: valida o arquivo inteiro e resume, sem gravar nada. */
  preview(raw: unknown): BackupSummary {
    return summarize(parseBackup(raw), this.clock.today());
  }

  /**
   * Regra 4: substitui o perfil inteiro numa transação, depois de validar o arquivo todo. Antes,
   * guarda uma cópia do estado atual (só as 3 mais recentes ficam). Qualquer falha desfaz tudo.
   * Regra 5: os eventos restaurados entram como vistos (não aparecem de novo como novos).
   */
  async restore(raw: unknown): Promise<BackupSummary> {
    const file = parseBackup(raw);
    const data: BackupData = {
      ...file.data,
      progressEvents: file.data.progressEvents.map((e) => ({ ...e, seen: true })),
    };

    await this.transactions.run(
      async (tx) => {
        await this.backups.lock(tx);
        const current = await this.backups.readAll(tx);
        if (current) {
          await this.backups.createSnapshot(toJson(this.fileOf(current, this.clock.now())), tx);
          await this.backups.pruneSnapshots(SNAPSHOTS_KEPT, tx);
        }
        await this.backups.replaceAll(data, tx);
      },
      { timeout: RESTORE_TIMEOUT_MS },
    );
    this.logger.log('Backup restored', {
      exportedAt: file.exportedAt.toISOString(),
      quests: data.quests.length,
      sessions: data.focusSessions.length,
    });

    // Conquistas, nível e Rank do perfil novo (D4, D5). Se falhar aqui, a restauração já valeu e
    // a próxima reconciliação (a web chama logo depois) corrige: o progresso deriva dos fatos.
    try {
      await this.progress.sync();
    } catch (error) {
      this.logger.error(
        'Progress sync after restore failed',
        error instanceof Error ? error.stack : error,
      );
    }
    return summarize(file, this.clock.today());
  }

  private async readAll(): Promise<BackupData> {
    const data = await this.transactions.run((tx) => this.backups.readAll(tx), SNAPSHOT_READ);
    if (!data) throw new NotFoundError('BACKUP_PLAYER_NOT_FOUND');
    return data;
  }

  private fileOf(data: BackupData, exportedAt: Date): BackupFile {
    return { app: BACKUP_APP, version: BACKUP_VERSION, exportedAt, data };
  }
}

/** O arquivo como JSON puro (datas em ISO), o mesmo que a exportação baixa. */
function toJson(file: BackupFile): Prisma.InputJsonObject {
  return JSON.parse(JSON.stringify(file)) as Prisma.InputJsonObject;
}
