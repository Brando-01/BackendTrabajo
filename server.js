import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import fs from 'fs';
import path from 'path';
import { pathToFileURL, fileURLToPath } from 'url';
import vm from 'vm';
import * as db from './db.js';

const app = express();
const PORT = process.env.PORT || 4000;

app.use(cors());
app.use(express.json());

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.resolve(__dirname, 'data');
// We'll persist runtime changes to JSON so they survive restarts.
const GAMES_JSON = path.join(DATA_DIR, 'games.json');
const NOTICIAS_JSON = path.join(DATA_DIR, 'noticias.json');
const ORDERS_JSON = path.join(DATA_DIR, 'orders.json');
const USERS_JSON = path.join(DATA_DIR, 'users.json');

// Data modules (games.js, noticias.js, orders.js) may be provided to seed the JSON files
const GAMES_MODULE = path.join(DATA_DIR, 'games.js');
const NOTICIAS_MODULE = path.join(DATA_DIR, 'noticias.js');
const ORDERS_MODULE = path.join(DATA_DIR, 'orders.js');
const USERS_MODULE = path.join(DATA_DIR, 'users.js');
// orders module path will be resolved on demand; do not assume orders.js exists

// Ensure data directory
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

// No JSON helpers needed — all data is loaded from JS modules and kept in-memory.

// If the project provides JS data modules (games.js / noticias.js), import them
// and seed the JSON files that the server uses for runtime persistence.
// We'll load data directly from JS modules if present. Writes (POST/PUT/DELETE)
// operate on an in-memory cache. If you want persistence to disk, we can
// enable writing back to JSON files (currently disabled because you removed them).

const CACHE = { games: null, noticias: null, orders: null, users: null };
// Enable DB mode if either a DATABASE_URL or DB_HOST is provided in env
const USE_DB = Boolean(process.env.DATABASE_URL || process.env.DB_HOST);

const importJsArray = async (modulePath) => {
  try {
    const exists = fs.existsSync(modulePath);
    console.log(`ℹ️ importJsArray: checking ${modulePath} (exists=${exists})`);
    if (exists) {
      const mod = await import(pathToFileURL(modulePath).href);
      const vals = Object.values(mod);
      const arr = vals.find(v => Array.isArray(v));
      console.log('ℹ️ importJsArray: module exports keys=', Object.keys(mod));
      if (arr) return arr;
      // also support default export that is an array
      if (Array.isArray(mod.default)) return mod.default;
    }
  } catch (err) {
    console.warn('⚠️ importJsArray failed for', modulePath, err && err.message);
  }
  // Fallback: try to read file content and extract an exported array literal.
  try {
    if (!fs.existsSync(modulePath)) return null;
    const txt = fs.readFileSync(modulePath, 'utf8');
    // Remove JS import lines (we'll inject needed variables into the VM)
    const cleaned = txt.replace(/^\s*import .*$/gm, '');

    // Try to locate "export const <name> = [ ... ];" or "export default [ ... ];"
    const exportConstMatch = cleaned.match(/export\s+const\s+(\w+)\s*=\s*/);
    const exportDefaultMatch = cleaned.match(/export\s+default\s*/);
    let arraySource = null;
    let startIndex = -1;
    if (exportConstMatch) {
      startIndex = cleaned.indexOf(exportConstMatch[0]) + exportConstMatch[0].length;
    } else if (exportDefaultMatch) {
      startIndex = cleaned.indexOf(exportDefaultMatch[0]) + exportDefaultMatch[0].length;
    }
    if (startIndex >= 0) {
      // find first '[' after startIndex and then find matching closing ']'
      const openIdx = cleaned.indexOf('[', startIndex);
      if (openIdx >= 0) {
        let i = openIdx;
        let depth = 0;
        for (; i < cleaned.length; i++) {
          const ch = cleaned[i];
          if (ch === '[') depth++;
          else if (ch === ']') {
            depth--;
            if (depth === 0) {
              // include until i
              arraySource = cleaned.slice(openIdx, i + 1);
              break;
            }
          }
        }
      }
    }
    if (arraySource) {
      // If the module refers to `gameReviews`, try to import reviews.js value to inject
      let injected = {};
      const reviewsPath = path.join(path.dirname(modulePath), 'reviews.js');
      if (fs.existsSync(reviewsPath)) {
        try {
          const revMod = await import(pathToFileURL(reviewsPath).href);
          injected.gameReviews = revMod.gameReviews ?? revMod.default ?? {};
        } catch (e) {
          injected.gameReviews = {};
        }
      }

      // Evaluate the array literal in a small VM context with the injected variables
      const script = `result = ${arraySource};`;
      const context = vm.createContext(Object.assign({}, injected));
      try {
        vm.runInContext(script, context);
        if (Array.isArray(context.result)) return context.result;
      } catch (e) {
        console.warn('⚠️ VM evaluation failed for', modulePath, e && e.message);
      }
    }
  } catch (e) {
    console.warn('⚠️ fallback import read failed for', modulePath, e && e.message);
  }
  return null;
};

// Simple JSON read/write helpers for persistence
const readJson = (filePath) => {
  try {
    if (!fs.existsSync(filePath)) return null;
    const txt = fs.readFileSync(filePath, 'utf8');
    if (!txt) return null;
    return JSON.parse(txt);
  } catch (e) {
    console.warn('⚠️ readJson failed for', filePath, e && e.message);
    return null;
  }
};

const writeJson = (filePath, data) => {
  try {
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
    return true;
  } catch (e) {
    console.warn('⚠️ writeJson failed for', filePath, e && e.message);
    return false;
  }
};

const loadData = async (name) => {
  if (name === 'games') {
    if (CACHE.games) return CACHE.games;
    if (USE_DB) {
      const rows = await db.getAll('games');
      CACHE.games = Array.isArray(rows) ? rows.slice() : [];
      console.log('✅ Loaded games from DB');
      return CACHE.games;
    }
    if (fs.existsSync(GAMES_JSON)) {
      const fromJson = readJson(GAMES_JSON);
      if (Array.isArray(fromJson)) {
        CACHE.games = fromJson.slice();
        console.log('✅ Loaded games from JSON');
        return CACHE.games;
      }
    }
    const fromJs = await importJsArray(GAMES_MODULE);
    if (Array.isArray(fromJs)) {
      CACHE.games = fromJs.slice(); // copy
      try { writeJson(GAMES_JSON, CACHE.games); console.log('ℹ️ Seeded games.json from games.js'); } catch (e) {}
      console.log('✅ Loaded games from JS module');
      return CACHE.games;
    }
    CACHE.games = [];
    return CACHE.games;
  }

  if (name === 'noticias') {
    if (CACHE.noticias) return CACHE.noticias;
    if (USE_DB) {
      const rows = await db.getAll('noticias');
      CACHE.noticias = Array.isArray(rows) ? rows.slice() : [];
      console.log('✅ Loaded noticias from DB');
      return CACHE.noticias;
    }
    if (fs.existsSync(NOTICIAS_JSON)) {
      const fromJson = readJson(NOTICIAS_JSON);
      if (Array.isArray(fromJson)) {
        CACHE.noticias = fromJson.slice();
        console.log('✅ Loaded noticias from JSON');
        return CACHE.noticias;
      }
    }
    const fromJs = await importJsArray(NOTICIAS_MODULE);
    if (Array.isArray(fromJs)) {
      CACHE.noticias = fromJs.slice();
      try { writeJson(NOTICIAS_JSON, CACHE.noticias); console.log('ℹ️ Seeded noticias.json from noticias.js'); } catch (e) {}
      console.log('✅ Loaded noticias from JS module');
      return CACHE.noticias;
    }
    CACHE.noticias = [];
    return CACHE.noticias;
  }

  if (name === 'orders') {
    if (CACHE.orders) return CACHE.orders;
    if (USE_DB) {
      const rows = await db.getAll('orders');
      CACHE.orders = Array.isArray(rows) ? rows.slice() : [];
      console.log('✅ Loaded orders from DB');
      return CACHE.orders;
    }
    const ordersModulePath = path.join(DATA_DIR, 'orders.js');
    if (fs.existsSync(ORDERS_JSON)) {
      const fromJson = readJson(ORDERS_JSON);
      if (Array.isArray(fromJson)) {
        CACHE.orders = fromJson.slice();
        console.log('✅ Loaded orders from JSON');
        return CACHE.orders;
      }
    }
    const fromJs = await importJsArray(ordersModulePath);
    if (Array.isArray(fromJs)) {
      CACHE.orders = fromJs.slice();
      try { writeJson(ORDERS_JSON, CACHE.orders); console.log('ℹ️ Seeded orders.json from orders.js'); } catch (e) {}
      console.log('✅ Loaded orders from JS module');
      return CACHE.orders;
    }
    CACHE.orders = [];
    return CACHE.orders;
  }

  if (name === 'users') {
    if (CACHE.users) return CACHE.users;
    if (USE_DB) {
      try {
        const rows = await db.getAll('users');
        CACHE.users = Array.isArray(rows) ? rows.slice() : [];
        console.log('✅ Loaded users from DB');
        return CACHE.users;
      } catch (e) {
        console.warn('⚠️ Failed to load users from DB:', e && e.message);
        // continue to try JSON/JS fallbacks
      }
    }
    if (fs.existsSync(USERS_JSON)) {
      const fromJson = readJson(USERS_JSON);
      if (Array.isArray(fromJson)) {
        CACHE.users = fromJson.slice();
        console.log('✅ Loaded users from JSON');
        return CACHE.users;
      }
    }
    const fromJs = await importJsArray(USERS_MODULE);
    if (Array.isArray(fromJs)) {
      CACHE.users = fromJs.slice();
      try { writeJson(USERS_JSON, CACHE.users); console.log('ℹ️ Seeded users.json from users.js'); } catch (e) {}
      console.log('✅ Loaded users from JS module');
      return CACHE.users;
    }
    CACHE.users = [];
    return CACHE.users;
  }

  return [];
};

// Preload caches at startup for easier debugging
(async () => {
  try {
    const g = await loadData('games');
    console.log(`✅ Preloaded games: ${Array.isArray(g) ? g.length : '??'}`);
    const n = await loadData('noticias');
    console.log(`✅ Preloaded noticias: ${Array.isArray(n) ? n.length : '??'}`);
    const o = await loadData('orders');
    console.log(`✅ Preloaded orders: ${Array.isArray(o) ? o.length : '??'}`);
  } catch (e) {
    console.warn('⚠️ Preload failed', e && e.message);
  }
})();

// readJson/writeJson are defined above

// Routes
app.get('/', (req, res) => {
  res.send({ ok: true, message: 'PowerStore Backend is running' });
});

// Games
app.get('/api/games', (req, res) => {
  (async () => {
    const games = await loadData('games');
    res.json(games);
  })();
});

app.get('/api/games/:id', (req, res) => {
  (async () => {
    if (USE_DB) {
      const game = await db.getById('games', req.params.id);
      if (!game) return res.status(404).json({ error: 'Not found' });
      return res.json(game);
    }
    const games = await loadData('games');
    const game = games.find(g => String(g.id) === String(req.params.id));
    if (!game) return res.status(404).json({ error: 'Not found' });
    res.json(game);
  })();
});

app.post('/api/games', (req, res) => {
  (async () => {
    const games = await loadData('games');
    // Compute next sequential numeric id based on existing ids
    let maxId = 0;
    for (const g of games) {
      const n = Number(g.id);
      if (!Number.isNaN(n) && n > maxId) maxId = n;
    }
    const nextId = maxId + 1 || 1;
    const newGame = { id: nextId, ...req.body };
    if (USE_DB) {
      const created = await db.createItem('games', newGame);
      // refresh cache
      CACHE.games = await db.getAll('games');
      return res.status(201).json(created);
    }
    games.unshift(newGame);
    CACHE.games = games;
    // persist
    try { writeJson(GAMES_JSON, CACHE.games); } catch (e) {}
    res.status(201).json(newGame);
  })();
});

// Update a game (in-memory)
app.put('/api/games/:id', (req, res) => {
  (async () => {
    const id = req.params.id;
    if (USE_DB) {
      const updated = await db.updateItem('games', id, req.body);
      if (!updated) return res.status(404).json({ error: 'Not found' });
      CACHE.games = await db.getAll('games');
      return res.json(updated);
    }
    const games = await loadData('games');
    let found = false;
    for (let i = 0; i < games.length; i++) {
      if (String(games[i].id) === String(id)) {
        games[i] = { ...games[i], ...req.body };
        found = true;
        CACHE.games = games;
        try { writeJson(GAMES_JSON, CACHE.games); } catch (e) {}
        res.json(games[i]);
        break;
      }
    }
    if (!found) return res.status(404).json({ error: 'Not found' });
  })();
});

// Delete a game (in-memory)
app.delete('/api/games/:id', (req, res) => {
  (async () => {
    const id = req.params.id;
    if (USE_DB) {
      const ok = await db.deleteItem('games', id);
      if (!ok) return res.status(404).json({ error: 'Not found' });
      CACHE.games = await db.getAll('games');
      return res.json({ success: true });
    }
    const games = await loadData('games');
    const before = games.length;
    const filtered = games.filter(g => String(g.id) !== String(req.params.id));
    if (filtered.length === before) return res.status(404).json({ error: 'Not found' });
    CACHE.games = filtered;
    try { writeJson(GAMES_JSON, CACHE.games); } catch (e) {}
    res.json({ success: true });
  })();
});

// Orders (loaded from `orders.js` module if present, else in-memory)
app.get('/api/orders', (req, res) => {
  (async () => {
    const orders = await loadData('orders');
    const userId = req.query.userId;
    if (userId) {
      const filtered = orders.filter(o => String(o.userId) === String(userId));
      return res.json(filtered);
    }
    res.json(orders);
  })();
});

app.post('/api/orders', (req, res) => {
  (async () => {
    const orders = await loadData('orders');
    const newOrder = { id: 'ORD-' + Date.now(), createdAt: new Date().toISOString(), ...req.body };
    if (USE_DB) {
      const created = await db.createItem('orders', newOrder);
      CACHE.orders = await db.getAll('orders');
      return res.status(201).json(created);
    }
    orders.unshift(newOrder);
    CACHE.orders = orders;
    try { writeJson(ORDERS_JSON, CACHE.orders); } catch (e) {}
    res.status(201).json(newOrder);
  })();
});

// Users CRUD
app.get('/api/users', (req, res) => {
  (async () => {
    const users = await loadData('users');
    res.json(users);
  })();
});

app.get('/api/users/:id', (req, res) => {
  (async () => {
    const users = await loadData('users');
    const user = users.find(u => String(u.id) === String(req.params.id));
    if (!user) return res.status(404).json({ error: 'Not found' });
    res.json(user);
  })();
});

app.post('/api/users', (req, res) => {
  (async () => {
    const users = await loadData('users');
    const newUser = { id: String(Date.now()), registrationDate: new Date().toISOString(), isActive: true, totalOrders: 0, totalSpent: 0, ...req.body };
    if (USE_DB) {
      const created = await db.createItem('users', newUser);
      CACHE.users = await db.getAll('users');
      return res.status(201).json(created);
    }
    users.unshift(newUser);
    CACHE.users = users;
    try { writeJson(USERS_JSON, CACHE.users); } catch (e) {}
    res.status(201).json(newUser);
  })();
});

app.put('/api/users/:id', (req, res) => {
  (async () => {
    const id = String(req.params.id);
    if (USE_DB) {
      const updated = await db.updateItem('users', id, req.body);
      if (!updated) return res.status(404).json({ error: 'Not found' });
      CACHE.users = await db.getAll('users');
      return res.json(updated);
    }
    const users = await loadData('users');
    let found = false;
    for (let i = 0; i < users.length; i++) {
      if (String(users[i].id) === id) {
        users[i] = { ...users[i], ...req.body };
        found = true;
        CACHE.users = users;
        try { writeJson(USERS_JSON, CACHE.users); } catch (e) {}
        res.json(users[i]);
        break;
      }
    }
    if (!found) return res.status(404).json({ error: 'Not found' });
  })();
});

app.delete('/api/users/:id', (req, res) => {
  (async () => {
    const id = String(req.params.id);
    if (USE_DB) {
      const ok = await db.deleteItem('users', id);
      if (!ok) return res.status(404).json({ error: 'Not found' });
      CACHE.users = await db.getAll('users');
      return res.json({ success: true });
    }
    const users = await loadData('users');
    const before = users.length;
    const filtered = users.filter(u => String(u.id) !== id);
    if (filtered.length === before) return res.status(404).json({ error: 'Not found' });
    CACHE.users = filtered;
    try { writeJson(USERS_JSON, CACHE.users); } catch (e) {}
    res.json({ success: true });
  })();
});

// Orders by user
app.get('/api/users/:id/orders', (req, res) => {
  (async () => {
    const orders = await loadData('orders');
    const userOrders = orders.filter(o => String(o.userId) === String(req.params.id));
    res.json(userOrders);
  })();
});

app.get('/api/orders/:id', (req, res) => {
  (async () => {
    if (USE_DB) {
      const order = await db.getById('orders', req.params.id);
      if (!order) return res.status(404).json({ error: 'Not found' });
      return res.json(order);
    }
    const orders = await loadData('orders');
    const order = orders.find(o => String(o.id) === String(req.params.id));
    if (!order) return res.status(404).json({ error: 'Not found' });
    res.json(order);
  })();
});

// Noticias (news)
// Noticias (news) - load from JS module or in-memory cache
app.get('/api/noticias', (req, res) => {
  (async () => {
    const noticias = await loadData('noticias');
    res.json(noticias);
  })();
});

app.post('/api/noticias', (req, res) => {
  (async () => {
    const noticias = await loadData('noticias');
    const newNoticia = { id: String(Date.now()), createdAt: new Date().toISOString(), ...req.body };
    if (USE_DB) {
      const created = await db.createItem('noticias', newNoticia);
      CACHE.noticias = await db.getAll('noticias');
      return res.status(201).json(created);
    }
    noticias.unshift(newNoticia);
    CACHE.noticias = noticias;
    try { writeJson(NOTICIAS_JSON, CACHE.noticias); } catch (e) {}
    res.status(201).json(newNoticia);
  })();
});

// Update a noticia (in-memory)
app.put('/api/noticias/:id', (req, res) => {
  (async () => {
    const id = String(req.params.id);
    if (USE_DB) {
      const updated = await db.updateItem('noticias', id, req.body);
      if (!updated) return res.status(404).json({ error: 'Not found' });
      CACHE.noticias = await db.getAll('noticias');
      return res.json(updated);
    }
    const noticias = await loadData('noticias');
    let found = false;
    for (let i = 0; i < noticias.length; i++) {
      if (String(noticias[i].id) === id) {
        noticias[i] = { ...noticias[i], ...req.body };
        found = true;
        CACHE.noticias = noticias;
        try { writeJson(NOTICIAS_JSON, CACHE.noticias); } catch (e) {}
        res.json(noticias[i]);
        break;
      }
    }
    if (!found) return res.status(404).json({ error: 'Not found' });
  })();
});

// Delete a noticia (in-memory)
app.delete('/api/noticias/:id', (req, res) => {
  (async () => {
    const id = String(req.params.id);
    if (USE_DB) {
      const ok = await db.deleteItem('noticias', id);
      if (!ok) return res.status(404).json({ error: 'Not found' });
      CACHE.noticias = await db.getAll('noticias');
      return res.json({ success: true });
    }
    const noticias = await loadData('noticias');
    const before = noticias.length;
    const filtered = noticias.filter(n => String(n.id) !== String(req.params.id));
    if (filtered.length === before) return res.status(404).json({ error: 'Not found' });
    CACHE.noticias = filtered;
    try { writeJson(NOTICIAS_JSON, CACHE.noticias); } catch (e) {}
    res.json({ success: true });
  })();
});

// Simple health
app.get('/health', (req, res) => res.send({ status: 'ok' }));

app.listen(PORT, () => console.log(`Backend listening on http://localhost:${PORT}`));
