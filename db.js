import { Pool } from 'pg';

let pool = null;

const buildConnectionString = () => {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;
  const host = process.env.DB_HOST;
  const port = process.env.DB_PORT || '5432';
  const db = process.env.DB_NAME;
  const user = process.env.DB_USER;
  const pass = process.env.DB_PASSWORD;
  if (host && db && user) {
    // escape values minimally
    return `postgres://${encodeURIComponent(user)}:${encodeURIComponent(pass || '')}@${host}:${port}/${db}`;
  }
  return null;
};

const ensurePool = () => {
  const DATABASE_URL = buildConnectionString();
  if (!DATABASE_URL) return null;
  if (pool) return pool;
  const opts = { connectionString: DATABASE_URL };
  if (process.env.PGSSLMODE && process.env.PGSSLMODE !== 'disable') {
    opts.ssl = { rejectUnauthorized: process.env.PGSSLMODE !== 'allow' };
  }
  pool = new Pool(opts);
  return pool;
};

const ensureTables = async () => {
  const p = ensurePool();
  if (!p) return;
  // Simple tables storing the whole item as jsonb and an id text primary key.
  await p.query(`
    CREATE TABLE IF NOT EXISTS games (
      id TEXT PRIMARY KEY,
      data JSONB NOT NULL,
      created_at TIMESTAMPTZ DEFAULT now()
    );
  `);
  await p.query(`
    CREATE TABLE IF NOT EXISTS noticias (
      id TEXT PRIMARY KEY,
      data JSONB NOT NULL,
      created_at TIMESTAMPTZ DEFAULT now()
    );
  `);
  await p.query(`
    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY,
      data JSONB NOT NULL,
      created_at TIMESTAMPTZ DEFAULT now()
    );
  `);
  await p.query(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      data JSONB NOT NULL,
      created_at TIMESTAMPTZ DEFAULT now()
    );
  `);
};

const tableName = (name) => {
  if (name === 'games') return 'games';
  if (name === 'noticias') return 'noticias';
  if (name === 'orders') return 'orders';
  if (name === 'users') return 'users';
  throw new Error('Unknown table ' + name);
};

const getAll = async (name) => {
  const p = ensurePool();
  if (!p) return null;
  await ensureTables();
  const tbl = tableName(name);
  const { rows } = await p.query(`SELECT data FROM ${tbl} ORDER BY created_at DESC`);
  return rows.map(r => r.data);
};

const getById = async (name, id) => {
  const p = ensurePool();
  if (!p) return null;
  const tbl = tableName(name);
  const { rows } = await p.query(`SELECT data FROM ${tbl} WHERE id = $1 LIMIT 1`, [String(id)]);
  return rows[0] ? rows[0].data : null;
};

const createItem = async (name, item) => {
  const p = ensurePool();
  if (!p) return null;
  await ensureTables();
  const tbl = tableName(name);
  const id = String(item.id ?? Date.now());
  const { rows } = await p.query(
    `INSERT INTO ${tbl}(id, data) VALUES($1, $2::jsonb) ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data RETURNING data`,
    [id, item]
  );
  return rows[0] ? rows[0].data : null;
};

const updateItem = async (name, id, patch) => {
  const p = ensurePool();
  if (!p) return null;
  const tbl = tableName(name);
  // fetch existing
  const existing = await getById(name, id);
  if (!existing) return null;
  const updated = { ...existing, ...patch };
  const { rows } = await p.query(`UPDATE ${tbl} SET data = $2::jsonb WHERE id = $1 RETURNING data`, [String(id), updated]);
  return rows[0] ? rows[0].data : null;
};

const deleteItem = async (name, id) => {
  const p = ensurePool();
  if (!p) return false;
  const tbl = tableName(name);
  const { rowCount } = await p.query(`DELETE FROM ${tbl} WHERE id = $1`, [String(id)]);
  return rowCount > 0;
};

export { ensurePool, ensureTables, getAll, getById, createItem, updateItem, deleteItem };
