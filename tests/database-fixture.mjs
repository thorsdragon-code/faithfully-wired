import { mkdtempSync, readFileSync, rmSync, rmdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

import { serializeDatabase } from '../src/lib/database/database.types.ts';
import { migrateDatabase } from '../src/lib/database/schema.ts';
import { createPracticeRepository } from '../src/lib/database/practice-repository.ts';
import { createJournalRepository } from '../src/lib/database/journal-repository.ts';
import { createChurchRepository } from '../src/lib/database/church-repository.ts';
import { migrateChurch } from '../src/lib/database/church-migration.ts';
import { createRecordingRepository } from '../src/lib/database/recording-repository.ts';
import { migrateRecordings } from '../src/lib/database/recording-migration.ts';
import { createTranscriptionRepository } from '../src/lib/database/transcription-repository.ts';

// Real file-backed SQLite, with the same small async surface used by Expo.
export async function fixture(t, { legacy = false, schemaVersion } = {}) {
  const directory = mkdtempSync(join(tmpdir(), 'faithfully-wired-test-'));
  const path = join(directory, 'practice.db');
  let connection;
  let adapter;
  function open() {
    connection = new DatabaseSync(path);
    adapter = {
      async execAsync(sql) { connection.exec(sql); },
      async runAsync(sql, ...params) {
        const result = connection.prepare(sql).run(...params);
        return { lastInsertRowId: Number(result.lastInsertRowid), changes: Number(result.changes) };
      },
      async getFirstAsync(sql, ...params) { return connection.prepare(sql).get(...params) ?? null; },
      async getAllAsync(sql, ...params) { return connection.prepare(sql).all(...params); },
      async withTransactionAsync(work) {
        connection.exec('BEGIN');
        try { await work(); connection.exec('COMMIT'); }
        catch (error) { connection.exec('ROLLBACK'); throw error; }
      },
    };
    return adapter;
  }
  open();
  t.after(() => {
    connection.close();
    for (const suffix of ['', '-wal', '-shm']) rmSync(path + suffix, { force: true });
    rmdirSync(directory);
  });
  if (legacy) await adapter.execAsync(readFileSync(new URL('./fixtures/milestone-3.sql', import.meta.url), 'utf8'));
  else if ([2, 3, 4, 5].includes(schemaVersion)) {
    await adapter.execAsync(readFileSync(new URL('./fixtures/milestone-4.sql', import.meta.url), 'utf8'));
    if (schemaVersion >= 3) await migrateChurch(adapter);
    if (schemaVersion >= 4) await adapter.execAsync('ALTER TABLE church_sessions ADD COLUMN title TEXT; PRAGMA user_version = 4;');
    if (schemaVersion >= 5) await migrateRecordings(adapter);
  }
  else await migrateDatabase(adapter);
  const access = serializeDatabase(async () => adapter);
  return {
    repository: createPracticeRepository(access), journal: createJournalRepository(access), church: createChurchRepository(access),
    recordings: createRecordingRepository(access), transcripts: createTranscriptionRepository(access), access,
    async reopen() { connection.close(); await migrateDatabase(open()); },
  };
}
