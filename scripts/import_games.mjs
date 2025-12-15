import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import vm from 'vm';
import * as db from '../db.js';

const extractArrayFromFile = (filePath) => {
  const txt = fs.readFileSync(filePath, 'utf8');
  const cleaned = txt.replace(/^\s*import .*$/gm, '');
  // find export const games = [ ... ] or export default [ ... ]
  const exportConstMatch = cleaned.match(/export\s+const\s+\w+\s*=\s*/);
  const exportDefaultMatch = cleaned.match(/export\s+default\s*/);
  let startIndex = -1;
  if (exportConstMatch) startIndex = cleaned.indexOf(exportConstMatch[0]) + exportConstMatch[0].length;
  else if (exportDefaultMatch) startIndex = cleaned.indexOf(exportDefaultMatch[0]) + exportDefaultMatch[0].length;
  if (startIndex < 0) return null;
  const openIdx = cleaned.indexOf('[', startIndex);
  if (openIdx < 0) return null;
  let i = openIdx;
  let depth = 0;
  for (; i < cleaned.length; i++) {
    const ch = cleaned[i];
    if (ch === '[') depth++;
    else if (ch === ']') {
      depth--;
      if (depth === 0) {
        return cleaned.slice(openIdx, i + 1);
      }
    }
  }
  return null;
};

const run = async () => {
  try {
    const gamesPath = path.join(process.cwd(), 'data', 'games.js');
    console.log('Reading', gamesPath);
    const arraySource = extractArrayFromFile(gamesPath);
    if (!arraySource) {
      console.error('Could not extract games array from', gamesPath);
      process.exitCode = 1;
      return;
    }

    // Inject reviews if available
    let injected = {};
    const reviewsPath = path.join(process.cwd(), 'data', 'reviews.js');
    if (fs.existsSync(reviewsPath)) {
      try {
        const revTxt = fs.readFileSync(reviewsPath, 'utf8');
        // crude extraction: look for export const gameReviews = { ... }
        const match = revTxt.match(/export\s+const\s+gameReviews\s*=\s*/);
        if (match) {
          const start = revTxt.indexOf('{', match.index);
          // find matching closing brace
          let j = start;
          let d = 0;
          for (; j < revTxt.length; j++) {
            const ch = revTxt[j];
            if (ch === '{') d++;
            else if (ch === '}') {
              d--;
              if (d === 0) break;
            }
          }
          if (start >= 0 && j < revTxt.length) {
            const objSrc = revTxt.slice(start, j + 1);
            const ctx = {};
            vm.createContext(ctx);
            vm.runInContext('result = ' + objSrc, ctx);
            if (ctx.result) injected.gameReviews = ctx.result;
          }
        }
      } catch (e) {
        // ignore
      }
    }

    // Evaluate the array in a VM with injected variables
    const context = vm.createContext(Object.assign({}, injected));
    vm.runInContext('result = ' + arraySource, context);
    const games = context.result;
    if (!Array.isArray(games) || games.length === 0) {
      console.log('No games found to import');
      return;
    }
    console.log(`Found ${games.length} games. Inserting/updating...`);
    let processed = 0;
    for (const g of games) {
      const item = { ...g };
      item.id = String(g.id ?? Date.now());
      const created = await db.createItem('games', item);
      if (created) processed++;
    }
    console.log(`Done. Processed ${games.length}, inserted/updated ${processed}.`);
  } catch (e) {
    console.error('Import failed:', e && (e.message || e));
    process.exitCode = 1;
  }
};

run();
