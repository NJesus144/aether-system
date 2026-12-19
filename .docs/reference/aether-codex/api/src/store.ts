import { Injectable, BadRequestException, ConflictException, OnModuleDestroy } from '@nestjs/common';
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { inspect, type State } from './schema.js';
@Injectable()
export class PlayerStore implements OnModuleDestroy {
  private readonly sql: DatabaseSync;
  constructor() {
    const file =
      process.env.AETHER_DB || fileURLToPath(new URL('../../../data/aether.sqlite', import.meta.url));
    mkdirSync(dirname(resolve(file)), { recursive: true });
    this.sql = new DatabaseSync(file);
    this.sql.exec(`PRAGMA journal_mode=WAL;
  PRAGMA synchronous=FULL;
  PRAGMA busy_timeout=4000;
  CREATE TABLE IF NOT EXISTS player(
    id INTEGER PRIMARY KEY CHECK(id=1),
    revision INTEGER NOT NULL,
    state TEXT CHECK(json_valid(state)), updated TEXT);
  INSERT OR IGNORE INTO player VALUES(1,0,NULL,NULL);
  CREATE TABLE IF NOT EXISTS before_restore(revision INTEGER PRIMARY KEY,state TEXT NOT NULL,created TEXT DEFAULT CURRENT_TIMESTAMP);`);
  }
  onModuleDestroy() {
    this.sql.close();
  }
  read() {
    const row = this.sql.prepare('SELECT revision,state,updated FROM player WHERE id=1').get()!;
    return { ...row, state: row.state ? JSON.parse(String(row.state)) : null };
  }
  save(revision: number, state: State, replacing = false) {
    const summary = inspect(state);
    const json = JSON.stringify(state);
    if (Buffer.byteLength(json) > 15 * 1024 * 1024)
      throw new BadRequestException('O perfil excedeu 15 MB.');
    this.sql.exec('BEGIN IMMEDIATE');
    try {
      if (replacing)
        this.sql.exec(
          'INSERT INTO before_restore(revision,state) SELECT revision,state FROM player WHERE state IS NOT NULL',
        );
      const result = this.sql
        .prepare(
          'UPDATE player SET state=?,revision=revision+1,updated=CURRENT_TIMESTAMP WHERE id=1 AND revision=?',
        )
        .run(json, revision);
      if (!result.changes)
        throw new ConflictException(
          'Outra aba salvou alterações. Exporte uma cópia local antes de recarregar.',
        );
      this.sql.exec('COMMIT');
      return { revision: revision + 1, summary };
    } catch (err) {
      this.sql.exec('ROLLBACK');
      throw err;
    }
  }
}
