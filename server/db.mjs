import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_DIR = path.join(__dirname, 'data');
const DB_PATH = path.join(DB_DIR, 'mijote.sqlite');

let dbInstance = null;

function getDb() {
  if (dbInstance) return dbInstance;
  fs.mkdirSync(DB_DIR, { recursive: true });
  const db = new DatabaseSync(DB_PATH);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA synchronous = NORMAL;

    CREATE TABLE IF NOT EXISTS kitchen_snapshots (
      user_key TEXT PRIMARY KEY,
      state_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS inventory_events (
      id TEXT PRIMARY KEY,
      user_key TEXT NOT NULL,
      timestamp TEXT NOT NULL,
      type TEXT NOT NULL,
      item_id TEXT NOT NULL,
      item_name TEXT NOT NULL,
      delta REAL,
      unit TEXT,
      from_zone TEXT,
      to_zone TEXT,
      source TEXT NOT NULL,
      note TEXT
    );

    CREATE INDEX IF NOT EXISTS idx_inventory_events_user_ts
      ON inventory_events (user_key, timestamp DESC);
  `);
  dbInstance = db;
  return dbInstance;
}

export function getStorageMode() {
  return 'sqlite';
}

export async function readState(userKey = 'default') {
  const db = getDb();
  const stmt = db.prepare(
    'SELECT state_json FROM kitchen_snapshots WHERE user_key = ?',
  );
  const row = stmt.get(userKey);
  if (!row || typeof row.state_json !== 'string') return null;
  return JSON.parse(row.state_json);
}

export async function writeState(state, userKey = 'default') {
  const db = getDb();
  const now = new Date().toISOString();

  db.exec('BEGIN IMMEDIATE');
  try {
    const upsertSnapshot = db.prepare(`
      INSERT INTO kitchen_snapshots (user_key, state_json, updated_at)
      VALUES (?, ?, ?)
      ON CONFLICT(user_key) DO UPDATE SET
        state_json = excluded.state_json,
        updated_at = excluded.updated_at
    `);
    upsertSnapshot.run(userKey, JSON.stringify(state), now);

    if (Array.isArray(state.events) && state.events.length > 0) {
      const insertEvent = db.prepare(`
        INSERT OR IGNORE INTO inventory_events (
          id, user_key, timestamp, type, item_id, item_name,
          delta, unit, from_zone, to_zone, source, note
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      for (const evt of state.events) {
        insertEvent.run(
          String(evt.id),
          userKey,
          String(evt.timestamp || now),
          String(evt.type || 'corrected'),
          String(evt.itemId || ''),
          String(evt.itemName || ''),
          evt.delta ?? null,
          evt.unit ?? null,
          evt.fromZone ?? null,
          evt.toZone ?? null,
          String(evt.source || 'manual'),
          evt.note ?? null,
        );
      }
    }

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  return { mode: 'sqlite' };
}
