import { describe, expect, it } from 'vitest';
import {
  BACKUP_FILE_ERRORS,
  BACKUP_MAX_BYTES,
  checkBackupSize,
  exportFileName,
  parseBackupText,
} from './backup-file';

describe('exportFileName (D1)', () => {
  it('names the three exports with Aether System and the day', () => {
    expect(exportFileName('2026-12-19', 'json')).toBe('aether-system-2026-12-19-backup.json');
    expect(exportFileName('2026-12-19', 'csv')).toBe('aether-system-2026-12-19-registros.csv');
    expect(exportFileName('2026-12-19', 'md')).toBe('aether-system-2026-12-19-reflexoes.md');
  });
});

describe('checkBackupSize', () => {
  it('accepts up to 16 MB and refuses above', () => {
    expect(() => checkBackupSize(BACKUP_MAX_BYTES)).not.toThrow();
    expect(() => checkBackupSize(BACKUP_MAX_BYTES + 1)).toThrow(BACKUP_FILE_ERRORS.tooLarge);
  });
});

describe('parseBackupText', () => {
  it('reads a JSON object', () => {
    expect(parseBackupText('{"version":1}')).toEqual({ version: 1 });
  });

  it.each([
    ['', BACKUP_FILE_ERRORS.empty],
    ['   \n', BACKUP_FILE_ERRORS.empty],
    ['{"version":', BACKUP_FILE_ERRORS.notJson],
    ['<html>', BACKUP_FILE_ERRORS.notJson],
    ['[1,2]', BACKUP_FILE_ERRORS.notBackup],
    ['42', BACKUP_FILE_ERRORS.notBackup],
    ['null', BACKUP_FILE_ERRORS.notBackup],
  ])('refuses %j in Portuguese', (text, message) => {
    expect(() => parseBackupText(text)).toThrow(message);
  });
});
