import { ApiProperty } from '@nestjs/swagger';

export class BackupStatusResponse {
  /** Data da última exportação em JSON; nula se nunca houve. */
  lastBackupAt: Date | null;
  /** Cópias do estado anterior às restaurações guardadas (no máximo 3). */
  snapshots: number;
}

/** Resumo de um arquivo de backup (antes de restaurar) ou do perfil restaurado. */
export class BackupSummaryResponse {
  /** Nome do jogador. */
  name: string;
  /** Quests (sem as excluídas). */
  quests: number;
  /** Sessões e registros de tempo. */
  sessions: number;
  /** Conquistas obtidas. */
  achievements: number;
  xp: number;
  level: number;
  /** Rank (E a SSS). */
  rank: string;
  /** Quando o arquivo foi gerado. */
  exportedAt: Date;
}

/**
 * Arquivo de backup (versão 1). `data` traz todas as tabelas do jogador; o formato completo e a
 * validação ficam em `backup-format.ts`.
 */
export class BackupFileResponse {
  /** Sempre "Aether System". */
  app: string;
  /** Versão do formato (1). */
  version: number;
  exportedAt: Date;
  @ApiProperty({ type: 'object', additionalProperties: true })
  data: Record<string, unknown>;
}
