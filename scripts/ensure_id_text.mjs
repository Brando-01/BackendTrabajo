import 'dotenv/config';
import { ensurePool } from '../db.js';

const run = async () => {
  const p = ensurePool();
  if (!p) {
    console.error('No DB pool available (check env)');
    process.exit(1);
  }
  const tables = ['games', 'noticias', 'orders'];
  try {
    for (const t of tables) {
      console.log('Checking', t);
      try {
        await p.query(`ALTER TABLE ${t} ALTER COLUMN id TYPE text USING id::text`);
        console.log('Altered', t, 'id to text');
      } catch (e) {
        console.log('Skipped altering', t, '-', e && e.message);
      }
    }
    console.log('Done');
  } catch (e) {
    console.error('Error:', e && e.message);
  } finally {
    await p.end();
  }
};

run();
