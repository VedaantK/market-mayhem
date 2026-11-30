/**
 * Local SQLite storage (expo-sqlite). Three tables:
 *  - runs:  one row per run (seed, weeks survived, best cash)
 *  - weeks: one row per finished week, used by the Stats charts
 *  - save:  the in-progress run as JSON, so closing the app doesn't lose it
 */
import * as SQLite from 'expo-sqlite';
import type { RunState, WeekLog } from '../engine/game';

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

function getDb() {
  if (!dbPromise) {
    dbPromise = (async () => {
      const db = await SQLite.openDatabaseAsync('marketmayhem.db');
      await db.execAsync(`
        PRAGMA journal_mode = WAL;
        CREATE TABLE IF NOT EXISTS runs (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          seed INTEGER NOT NULL,
          started_at INTEGER NOT NULL,
          ended_at INTEGER,
          weeks_survived INTEGER NOT NULL DEFAULT 0,
          peak REAL NOT NULL DEFAULT 0
        );
        CREATE TABLE IF NOT EXISTS weeks (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          run_id INTEGER NOT NULL REFERENCES runs(id),
          week INTEGER NOT NULL,
          start_cash REAL NOT NULL,
          end_cash REAL NOT NULL,
          target REAL NOT NULL,
          sports REAL NOT NULL,
          crypto REAL NOT NULL,
          stocks REAL NOT NULL,
          bonus REAL NOT NULL,
          passed INTEGER NOT NULL
        );
        CREATE TABLE IF NOT EXISTS save (
          id INTEGER PRIMARY KEY CHECK (id = 1),
          run_id INTEGER NOT NULL,
          json TEXT NOT NULL
        );
      `);
      return db;
    })();
  }
  return dbPromise;
}

export async function createRun(seed: number): Promise<number> {
  const db = await getDb();
  const r = await db.runAsync('INSERT INTO runs (seed, started_at) VALUES (?, ?)', seed, Date.now());
  return r.lastInsertRowId;
}

export async function recordWeek(runId: number, w: WeekLog, peak: number): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `INSERT INTO weeks (run_id, week, start_cash, end_cash, target, sports, crypto, stocks, bonus, passed)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    runId, w.week, w.startCash, w.endCash, w.target, w.sports, w.crypto, w.stocks, w.bonus, w.passed ? 1 : 0,
  );
  await db.runAsync(
    'UPDATE runs SET weeks_survived = ?, peak = MAX(peak, ?), ended_at = ? WHERE id = ?',
    w.passed ? w.week : w.week - 1, peak, w.passed ? null : Date.now(), runId,
  );
}

export async function saveRun(runId: number, state: RunState): Promise<void> {
  const db = await getDb();
  await db.runAsync('INSERT OR REPLACE INTO save (id, run_id, json) VALUES (1, ?, ?)', runId, JSON.stringify(state));
}

export async function loadSave(): Promise<{ runId: number; state: RunState } | null> {
  const db = await getDb();
  const row = await db.getFirstAsync<{ run_id: number; json: string }>('SELECT run_id, json FROM save WHERE id = 1');
  if (!row) return null;
  try {
    return { runId: row.run_id, state: JSON.parse(row.json) as RunState };
  } catch {
    return null; // corrupted save: just start fresh
  }
}

export async function clearSave(): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM save');
}

export interface RunRow { id: number; seed: number; started_at: number; weeks_survived: number; peak: number }
export interface WeekRow { run_id: number; week: number; start_cash: number; end_cash: number; target: number; sports: number; crypto: number; stocks: number; bonus: number }

export async function getStats(): Promise<{ runs: RunRow[]; bestRunWeeks: WeekRow[]; totals: { sports: number; crypto: number; stocks: number } }> {
  const db = await getDb();
  const runs = await db.getAllAsync<RunRow>('SELECT id, seed, started_at, weeks_survived, peak FROM runs ORDER BY id DESC LIMIT 50');
  const best = await db.getFirstAsync<{ id: number }>('SELECT id FROM runs ORDER BY weeks_survived DESC, peak DESC LIMIT 1');
  const bestRunWeeks = best
    ? await db.getAllAsync<WeekRow>('SELECT * FROM weeks WHERE run_id = ? ORDER BY week', best.id)
    : [];
  const totals =
    (await db.getFirstAsync<{ sports: number; crypto: number; stocks: number }>(
      'SELECT COALESCE(SUM(sports),0) AS sports, COALESCE(SUM(crypto),0) AS crypto, COALESCE(SUM(stocks),0) AS stocks FROM weeks',
    )) ?? { sports: 0, crypto: 0, stocks: 0 };
  return { runs, bestRunWeeks, totals };
}

export async function resetAllData(): Promise<void> {
  const db = await getDb();
  await db.execAsync('DELETE FROM weeks; DELETE FROM runs; DELETE FROM save;');
}
