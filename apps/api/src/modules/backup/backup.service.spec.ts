import type { Mocked } from 'vitest';
import type { ClockService } from '../../common/clock/clock.service.js';
import type { TransactionService } from '../../database/transaction.service.js';
import type { ProgressService } from '../progress/progress.service.js';
import { parseBackup } from './backup-format.js';
import type { BackupRepository } from './backup.repository.js';
import { BackupService, SNAPSHOTS_KEPT } from './backup.service.js';
import { rawBackup, rawSession } from './backup.testkit-spec.js';

const NOW = new Date('2026-12-11T15:00:00.000Z');

describe('BackupService', () => {
  let service: BackupService;
  let repo: Mocked<BackupRepository>;
  let transactions: { run: ReturnType<typeof vi.fn> };
  let progress: Mocked<ProgressService>;
  const calls: string[] = [];

  beforeEach(() => {
    calls.length = 0;
    const current = parseBackup(rawBackup()).data;
    const track =
      <T>(name: string, value?: T) =>
      () => {
        calls.push(name);
        return Promise.resolve(value);
      };
    repo = {
      lock: vi.fn(track('lock')),
      readAll: vi.fn(track('readAll', current)),
      createSnapshot: vi.fn(track('createSnapshot')),
      pruneSnapshots: vi.fn(track('pruneSnapshots')),
      replaceAll: vi.fn(track('replaceAll')),
      touchLastBackup: vi.fn(track('touchLastBackup')),
      lastBackupAt: vi.fn().mockResolvedValue(null),
      countSnapshots: vi.fn().mockResolvedValue(2),
    } as unknown as Mocked<BackupRepository>;
    transactions = { run: vi.fn((fn: (tx: object) => unknown) => fn({ tx: true })) };
    progress = { sync: vi.fn(track('sync')) } as unknown as Mocked<ProgressService>;
    const clock = {
      now: () => NOW,
      today: () => '2026-12-11',
      timeZone: () => 'America/Sao_Paulo',
    } as unknown as ClockService;
    service = new BackupService(
      repo,
      transactions as unknown as TransactionService,
      progress,
      clock,
    );
  });

  it('reports the last backup and the kept copies', async () => {
    await expect(service.status()).resolves.toEqual({ lastBackupAt: null, snapshots: 2 });
  });

  it('exports every table with app, version and date, recording the backup date', async () => {
    const file = await service.exportJson();
    expect(file).toMatchObject({ app: 'Aether System', version: 1, exportedAt: NOW });
    expect(file.data.quests).toHaveLength(3);
    expect(repo.touchLastBackup).toHaveBeenCalledWith(NOW);
    expect(calls).toEqual(['readAll', 'touchLastBackup']);
    // A data gravada já sai no arquivo.
    expect(file.data.player.lastBackupAt).toEqual(NOW);
    // Um retrato só de todas as tabelas.
    expect(transactions.run).toHaveBeenCalledWith(
      expect.any(Function),
      expect.objectContaining({ isolationLevel: 'RepeatableRead' }),
    );
  });

  it('previews without writing anything', () => {
    const summary = service.preview(rawBackup());
    expect(summary).toMatchObject({ name: 'Caio', quests: 2, sessions: 2 });
    expect(calls).toEqual([]);
    expect(transactions.run).not.toHaveBeenCalled();
  });

  it('an invalid file is refused before any transaction or write', async () => {
    await expect(service.restore({ ...rawBackup(), version: 2 })).rejects.toMatchObject({
      code: 'BACKUP_VERSION_UNSUPPORTED',
      message: 'Arquivo de backup inválido: versão não suportada.',
    });
    const broken = rawBackup();
    broken.data.focusSessions.push(rawSession(9, 99));
    await expect(service.restore(broken)).rejects.toMatchObject({
      code: 'BACKUP_REFERENCE_INVALID',
    });
    expect(transactions.run).not.toHaveBeenCalled();
    expect(calls).toEqual([]);
  });

  it('locks, copies the current state, keeps 3 copies and replaces everything in one transaction', async () => {
    await service.restore(rawBackup());
    expect(transactions.run).toHaveBeenCalledTimes(1);
    expect(calls).toEqual([
      'lock',
      'readAll',
      'createSnapshot',
      'pruneSnapshots',
      'replaceAll',
      'sync',
    ]);
    expect(repo.pruneSnapshots).toHaveBeenCalledWith(SNAPSHOTS_KEPT, { tx: true });
    expect(SNAPSHOTS_KEPT).toBe(3);
    const snapshot = repo.createSnapshot.mock.calls[0][0] as Record<string, unknown>;
    // A cópia tem o formato do arquivo exportado (pode ser restaurada).
    expect(() => parseBackup(snapshot)).not.toThrow();
  });

  it('restored events come in as seen (regra 5)', async () => {
    await service.restore(rawBackup());
    const data = repo.replaceAll.mock.calls[0][0];
    expect(data.progressEvents.every((e) => e.seen)).toBe(true);
  });

  it('a failure in the middle propagates (the transaction rolls back) and skips the sync', async () => {
    repo.replaceAll.mockRejectedValueOnce(new Error('disk full'));
    await expect(service.restore(rawBackup())).rejects.toThrow('disk full');
    expect(progress.sync).not.toHaveBeenCalled();
  });

  it('without a player yet, restores without a copy and refuses to export', async () => {
    repo.readAll.mockResolvedValue(null);
    await service.restore(rawBackup());
    expect(calls).toEqual(['lock', 'replaceAll', 'sync']);
    await expect(service.exportJson()).rejects.toMatchObject({ code: 'BACKUP_PLAYER_NOT_FOUND' });
    expect(repo.touchLastBackup).not.toHaveBeenCalled();
  });

  it('a failing sync after the commit does not undo the restore', async () => {
    progress.sync.mockRejectedValueOnce(new Error('sync'));
    await expect(service.restore(rawBackup())).resolves.toMatchObject({ name: 'Caio' });
  });

  it('exports the CSV and the Markdown', async () => {
    expect((await service.exportCsv()).startsWith('\uFEFF"Tipo";"ID";"Quest"')).toBe(true);
    expect((await service.exportMarkdown()).startsWith('# Aether System')).toBe(true);
  });
});
