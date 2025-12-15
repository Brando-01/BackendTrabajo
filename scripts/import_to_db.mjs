import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import * as db from '../db.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.resolve(__dirname, '..', 'data');

const readJson = (p) => {
  if (!fs.existsSync(p)) return null;
  try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch (e) { return null; }
};

const upsert = async (name, arr) => {
  if (!Array.isArray(arr)) return;
  for (const item of arr) {
    // ensure id exists as string
    if (!item.id) item.id = String(Date.now()) + '-' + Math.floor(Math.random() * 1000);
    try {
      await db.createItem(name, item);
      console.log(`Inserted ${name} ${item.id}`);
    } catch (e) {
      console.error(`Failed to insert ${name} ${item.id}:`, e && e.message);
    }
  }
};

(async () => {
  try {
    console.log('Connecting to DB...');
    // simple probe to ensure pool is available
    const pool = db.ensurePool && db.ensurePool();
    if (!pool) {
      console.error('No DB connection. Make sure DATABASE_URL or DB_HOST/DB_* env vars are set.');
      process.exit(1);
    }

    // Ensure tables exist
    if (db.ensureTables) await db.ensureTables();

    const users = readJson(path.join(DATA_DIR, 'users.json')) || readJson(path.join(DATA_DIR, 'users.js')) || null;
    const orders = readJson(path.join(DATA_DIR, 'orders.json')) || readJson(path.join(DATA_DIR, 'orders.js')) || null;
    const games = readJson(path.join(DATA_DIR, 'games.json')) || readJson(path.join(DATA_DIR, 'games.js')) || null;
    const noticias = readJson(path.join(DATA_DIR, 'noticias.json')) || readJson(path.join(DATA_DIR, 'noticias.js')) || null;

    await upsert('users', users);
    await upsert('orders', orders);
    await upsert('games', games);
    await upsert('noticias', noticias);

    console.log('Import finished.');
    process.exit(0);
  } catch (e) {
    console.error('Import failed:', e && e.message);
    process.exit(1);
  }
})();
