import { createHash } from 'node:crypto';
import pg from 'pg';

const { Pool } = pg;
const MAX_BACKUP_BYTES = 512 * 1024;
const MAX_PROFILES = 100;
const MAX_ENTRIES = 20000;
const MAX_ACCOUNTS = 1000;
const MAX_QUOTES = 500;

export class FinanceBackupError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function selectFields(value, fields) {
  if (!isRecord(value)) throw new FinanceBackupError(400, 'Format data backup tidak valid.');
  return Object.fromEntries(fields.filter((field) => Object.hasOwn(value, field)).map((field) => [field, value[field]]));
}

function selectRecords(value, name, maximum, fields) {
  if (!Array.isArray(value) || value.length > maximum) {
    throw new FinanceBackupError(400, `Data ${name} tidak valid atau terlalu banyak.`);
  }
  return value.map((item) => selectFields(item, fields));
}

export function hashFinanceDeviceToken(token) {
  if (typeof token !== 'string' || !/^[a-f0-9]{64}$/i.test(token)) {
    throw new FinanceBackupError(401, 'Token perangkat tidak valid.');
  }
  return createHash('sha256').update(token.toLowerCase()).digest('hex');
}

export function sanitizeFinanceBackupSnapshot(value) {
  if (!isRecord(value)) throw new FinanceBackupError(400, 'Format data backup tidak valid.');
  if (value.quotes !== undefined && !isRecord(value.quotes)) {
    throw new FinanceBackupError(400, 'Format nilai investasi tidak valid.');
  }
  const quotes = Object.entries(value.quotes ?? {});
  if (quotes.length > MAX_QUOTES) throw new FinanceBackupError(400, 'Data nilai investasi terlalu banyak.');
  const snapshot = {
    version: 1,
    profiles: selectRecords(value.profiles, 'profil', MAX_PROFILES, ['id', 'name', 'businessName']),
    entries: selectRecords(value.entries, 'transaksi', MAX_ENTRIES, [
      'id', 'profileId', 'book', 'date', 'kind', 'description', 'category', 'amount',
      'principalAmount', 'account', 'accountId', 'destinationAccountId', 'assetType',
      'symbol', 'quantity', 'unitPrice',
    ]),
    accounts: selectRecords(value.accounts ?? [], 'rekening', MAX_ACCOUNTS, [
      'id', 'profileId', 'book', 'name', 'openingBalance', 'accountType', 'dueDay', 'monthlyInstallment',
    ]),
    quotes: Object.fromEntries(quotes.map(([key, quote]) => [key, selectFields(quote, ['price', 'currency', 'asOf', 'source'])])),
  };
  if (Buffer.byteLength(JSON.stringify(snapshot), 'utf8') > MAX_BACKUP_BYTES) {
    throw new FinanceBackupError(413, 'Backup terlalu besar. Hapus data yang tidak diperlukan lalu coba lagi.');
  }
  return snapshot;
}

let pool;
let schemaPromise;

function getPool() {
  if (!process.env.DATABASE_URL) {
    throw new FinanceBackupError(503, 'Backup cloud belum dikonfigurasi. Atur DATABASE_URL di Render.');
  }
  if (!pool) pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 2, connectionTimeoutMillis: 5000 });
  return pool;
}

async function ensureSchema(database) {
  if (!schemaPromise) {
    schemaPromise = database.query(`
      CREATE TABLE IF NOT EXISTS finance_pc_backups (
        device_hash CHAR(64) PRIMARY KEY,
        snapshot JSONB NOT NULL,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `).catch((error) => {
      schemaPromise = undefined;
      throw error;
    });
  }
  await schemaPromise;
}

export async function readFinanceBackup(token) {
  const deviceHash = hashFinanceDeviceToken(token);
  const database = getPool();
  await ensureSchema(database);
  const result = await database.query(
    'SELECT snapshot, updated_at FROM finance_pc_backups WHERE device_hash = $1',
    [deviceHash],
  );
  const row = result.rows[0];
  if (!row) return null;
  return {
    snapshot: sanitizeFinanceBackupSnapshot(row.snapshot),
    updatedAt: new Date(row.updated_at).toISOString(),
  };
}

export async function writeFinanceBackup(token, value) {
  const deviceHash = hashFinanceDeviceToken(token);
  const snapshot = sanitizeFinanceBackupSnapshot(value);
  const database = getPool();
  await ensureSchema(database);
  const result = await database.query(
    `INSERT INTO finance_pc_backups (device_hash, snapshot, updated_at)
     VALUES ($1, $2::jsonb, NOW())
     ON CONFLICT (device_hash) DO UPDATE
     SET snapshot = EXCLUDED.snapshot, updated_at = NOW()
     RETURNING updated_at`,
    [deviceHash, JSON.stringify(snapshot)],
  );
  return { snapshot, updatedAt: new Date(result.rows[0].updated_at).toISOString() };
}
