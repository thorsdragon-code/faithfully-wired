// The small SQLite surface used by migrations and repositories, also exercised by Node's SQLite tests.
export interface LocalDatabase {
  execAsync(sql: string): Promise<void>;
  runAsync(sql: string, ...params: (string | number | null)[]): Promise<{ lastInsertRowId: number; changes: number }>;
  getFirstAsync<T>(sql: string, ...params: (string | number | null)[]): Promise<T | null>;
  getAllAsync<T>(sql: string, ...params: (string | number | null)[]): Promise<T[]>;
  withTransactionAsync(work: () => Promise<void>): Promise<void>;
}

export type DatabaseAccess = <T>(work: (db: LocalDatabase) => Promise<T>) => Promise<T>;

// All reads and writes share this queue so unrelated queries cannot join an async transaction.
export function serializeDatabase(open: () => Promise<LocalDatabase>): DatabaseAccess {
  let tail: Promise<unknown> = Promise.resolve();
  return <T>(work: (db: LocalDatabase) => Promise<T>) => {
    const result = tail.then(async () => work(await open()));
    tail = result.catch(() => undefined);
    return result;
  };
}
