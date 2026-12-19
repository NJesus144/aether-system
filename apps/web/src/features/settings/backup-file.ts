/**
 * Leitura do arquivo escolhido para restaurar e nomes dos arquivos exportados (D1). Puro: a
 * validação de verdade (estrutura, vínculos, versão) é da API, em `POST /backup/preview`.
 */

/** Maior arquivo aceito (o mesmo limite do corpo JSON da API). */
export const BACKUP_MAX_BYTES = 16 * 1024 * 1024;

export const BACKUP_FILE_ERRORS = {
  tooLarge: 'O arquivo passa de 16 MB.',
  empty: 'O arquivo está vazio.',
  notJson: 'O arquivo não contém JSON válido.',
  notBackup: 'Arquivo de backup inválido: não é um backup do Aether System.',
} as const;

export class BackupFileError extends Error {}

export type ExportKind = 'json' | 'csv' | 'md';

const SUFFIX: Record<ExportKind, string> = {
  json: 'backup.json',
  csv: 'registros.csv',
  md: 'reflexoes.md',
};

/** `aether-system-<hoje>-backup.json`, `-registros.csv` e `-reflexoes.md`. */
export function exportFileName(today: string, kind: ExportKind): string {
  return `aether-system-${today}-${SUFFIX[kind]}`;
}

/** Confere o tamanho antes de ler o arquivo. */
export function checkBackupSize(bytes: number): void {
  if (bytes > BACKUP_MAX_BYTES) throw new BackupFileError(BACKUP_FILE_ERRORS.tooLarge);
}

/** Texto do arquivo → objeto JSON a mandar para a prévia. */
export function parseBackupText(text: string): Record<string, unknown> {
  if (!text.trim()) throw new BackupFileError(BACKUP_FILE_ERRORS.empty);
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    throw new BackupFileError(BACKUP_FILE_ERRORS.notJson);
  }
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new BackupFileError(BACKUP_FILE_ERRORS.notBackup);
  }
  return value as Record<string, unknown>;
}
