import 'dotenv/config';
import { Pool } from 'pg';

const pool = new Pool({
  connectionString: process.env.DATABASE_URL || undefined,
  host: process.env.DB_HOST,
  port: process.env.DB_PORT ? Number(process.env.DB_PORT) : undefined,
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  ssl: process.env.PGSSLMODE && process.env.PGSSLMODE !== 'disable' ? { rejectUnauthorized: process.env.PGSSLMODE !== 'allow' } : false,
});

const tables = ['games', 'noticias', 'orders'];

const run = async () => {
  try {
    for (const tbl of tables) {
      console.log(`\n-- Checking table: ${tbl}`);
      const { rows: cols } = await pool.query(
        `SELECT column_name FROM information_schema.columns WHERE table_name = $1`,
        [tbl]
      );
      const colNames = cols.map(r => r.column_name);
      console.log('Columns:', colNames.join(', ') || '(none)');

      const hasData = colNames.includes('data');
      const hasCreatedAt = colNames.includes('created_at');

      if (!hasData) {
        console.log(`Adding column 'data' to ${tbl}`);
        // Add column nullable first
        await pool.query(`ALTER TABLE ${tbl} ADD COLUMN IF NOT EXISTS data JSONB`);

        // If there are other columns besides id and created_at, try to migrate them into data
        const otherCols = colNames.filter(c => c !== 'id' && c !== 'created_at');
        if (otherCols.length > 0) {
          console.log(`Migrating existing columns into 'data': ${otherCols.join(', ')}`);
          // Build jsonb_build_object list
          const parts = [];
          otherCols.forEach(c => {
            parts.push(`'${c}', ${c}`);
          });
          const expr = `jsonb_build_object(${parts.join(', ')})`;
          await pool.query(`UPDATE ${tbl} SET data = ${expr} WHERE data IS NULL`);
          console.log('Migration update executed');
        } else {
          console.log('No other columns to migrate; leaving data NULL for existing rows');
        }
      } else {
        console.log(`Column 'data' already exists in ${tbl}`);
      }

      if (!hasCreatedAt) {
        console.log(`Adding column 'created_at' to ${tbl}`);
        await pool.query(`ALTER TABLE ${tbl} ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT now()`);
      }

      // Make sure id exists
      if (!colNames.includes('id')) {
        console.log(`Table ${tbl} has no 'id' column — skipping automatic id creation. Please check schema manually.`);
      }

      // Optionally set NOT NULL for data (only if safe) — we'll not force NOT NULL to avoid issues
    }
    console.log('\n✅ Schema fix completed');
  } catch (e) {
    console.error('Error while fixing schema:', e && e.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
};

run();
