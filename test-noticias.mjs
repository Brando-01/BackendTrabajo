import http from 'http';
import { URL } from 'url';

const base = 'http://localhost:4000';

const doRequest = (method, path, body) => new Promise((resolve, reject) => {
  const data = body ? JSON.stringify(body) : null;
  const u = new URL(base + path);
  const opts = { method, hostname: u.hostname, port: u.port, path: u.pathname, headers: {} };
  if (data) { opts.headers['Content-Type'] = 'application/json'; opts.headers['Content-Length'] = Buffer.byteLength(data); }
  const req = http.request(opts, res => {
    let buf = '';
    res.on('data', c => buf += c);
    res.on('end', () => resolve({ status: res.statusCode, body: buf }));
  });
  req.on('error', reject);
  if (data) req.write(data);
  req.end();
});

(async ()=>{
  try{
    const create = await doRequest('POST','/api/noticias',{title:'Prueba','content':'contenido prueba','fecha':'22/11/2025','estado':'Activa','image':'/img/test.jpg'});
    console.log('create',create.status, create.body.slice(0,200));
    const created = JSON.parse(create.body);
    const id = created.id;
    const upd = await doRequest('PUT',`/api/noticias/${id}`,{title:'Prueba mod', content:'modificado', image:'/img/test2.jpg'});
    console.log('put',upd.status, upd.body.slice(0,200));
    const del = await doRequest('DELETE',`/api/noticias/${id}`);
    console.log('del',del.status, del.body.slice(0,200));
  }catch(e){console.error(e)}
})();
