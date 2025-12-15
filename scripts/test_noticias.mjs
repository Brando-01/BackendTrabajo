const base = 'http://localhost:3001';

const doReq = async (method, path, body) => {
  const url = base + path;
  const opts = { method, headers: { 'Content-Type': 'application/json' } };
  if (body) opts.body = JSON.stringify(body);
  const res = await fetch(url, opts);
  const text = await res.text();
  let json;
  try { json = JSON.parse(text); } catch (e) { json = text; }
  return { status: res.status, body: json };
};

(async () => {
  try {
    console.log('1) POST /api/noticias');
    const post = await doReq('POST', '/api/noticias', { title: 'Noticia prueba', content: 'Contenido de prueba' });
    console.log('POST status', post.status);
    console.log('POST body', post.body);

    let id = post.body && post.body.id ? String(post.body.id) : null;
    if (!id) {
      // fallback: get list and take first
      console.log('No id returned, fetching list...');
      const list = await doReq('GET', '/api/noticias');
      if (Array.isArray(list.body) && list.body.length > 0) {
        id = String(list.body[0].id);
        console.log('Using id from list:', id);
      }
    }
    if (!id) throw new Error('No id available for created noticia');

    console.log('\n2) GET /api/noticias/' + id);
    const get1 = await doReq('GET', '/api/noticias/' + id);
    console.log('GET status', get1.status);
    console.log('GET body', get1.body);

    console.log('\n3) PUT /api/noticias/' + id);
    const put = await doReq('PUT', '/api/noticias/' + id, { title: 'Noticia actualizada', content: 'Contenido actualizado' });
    console.log('PUT status', put.status);
    console.log('PUT body', put.body);

    console.log('\n4) GET after PUT /api/noticias/' + id);
    const get2 = await doReq('GET', '/api/noticias/' + id);
    console.log('GET status', get2.status);
    console.log('GET body', get2.body);

    console.log('\n5) DELETE /api/noticias/' + id);
    const del = await doReq('DELETE', '/api/noticias/' + id);
    console.log('DELETE status', del.status);
    console.log('DELETE body', del.body);

    console.log('\n6) GET after DELETE (should be 404) /api/noticias/' + id);
    const get3 = await doReq('GET', '/api/noticias/' + id);
    console.log('GET status', get3.status);
    console.log('GET body', get3.body);

  } catch (e) {
    console.error('Test failed:', e && e.message);
    process.exitCode = 1;
  }
})();
