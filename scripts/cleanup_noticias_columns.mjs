import 'dotenv/config';
import { ensurePool } from '../db.js';

const colsToDrop = ['title','content','fecha','estado','image','updated_at'];

const run = async () => {
  const p = ensurePool();
  if (!p) {
    console.error('No DB pool available');
    process.exit(1);
  }
  try {
    for (const c of colsToDrop) {
      try {
        await p.query(`ALTER TABLE noticias DROP COLUMN IF EXISTS ${c}`);
        console.log('Dropped column', c);
      } catch (e) {
        console.log('Could not drop', c, '-', e && e.message);
      }
    }
    console.log('Cleanup completed');
  } catch (e) {
    console.error('Error', e && e.message);
  } finally {
    await p.end();
  }
};

run();
