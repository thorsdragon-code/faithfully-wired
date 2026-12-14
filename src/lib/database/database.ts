import type { SQLiteDatabase } from 'expo-sqlite';

import { serializeDatabase } from './database.types';
import { migrateDatabase } from './schema';

let connection: Promise<SQLiteDatabase> | undefined;

function openDatabase() {
  if (!connection) {
    connection = (async () => {
      // Load the native/web implementation only when storage is first used.
      const { openDatabaseAsync } = await import('expo-sqlite');
      const db = await openDatabaseAsync('faithfully-wired-speech-test-58.db');
      try {
        await migrateDatabase(db);
        return db;
      } catch (error) {
        await db.closeAsync();
        throw error;
      }
    })().catch((error: unknown) => {
      connection = undefined;
      throw error;
    });
  }
  return connection;
}

export const withDatabase = serializeDatabase(openDatabase);
