import 'dotenv/config';
import * as db from '../db.js';

const run = async () => {
  try {
    const item = { title: 'InsercionDirecta', content: 'Contenido insertado directo', createdAt: new Date().toISOString() };
    const created = await db.createItem('noticias', item);
    console.log('Created noticia:', created);
  } catch (e) {
    console.error('Insert failed:', e && e.message);
    process.exitCode = 1;
  }
};

run();
