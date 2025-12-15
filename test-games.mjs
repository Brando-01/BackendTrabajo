import http from 'http';
import { URL } from 'url';
const base='http://localhost:4000';
const doRequest = (method,path,body)=>new Promise((res,rej)=>{
  const data = body?JSON.stringify(body):null;
  const u=new URL(base+path);
  const opts={method,hostname:u.hostname,port:u.port,path:u.pathname,headers:{}};
  if(data){opts.headers['Content-Type']='application/json';opts.headers['Content-Length']=Buffer.byteLength(data)}
  const rq=http.request(opts, r=>{let buf=''; r.on('data',c=>buf+=c); r.on('end',()=>res({status:r.statusCode,body:buf}))}); rq.on('error',rej); if(data) rq.write(data); rq.end();
});
(async()=>{
  try{
    const create = await doRequest('POST','/api/games',{title:'TestGame',price:1.23,images:['/img/test.jpg'],stock:5});
    console.log('create',create.status);
    const created=JSON.parse(create.body);
    const id=created.id;
    const put = await doRequest('PUT',`/api/games/${id}`,{price:9.99,stock:10});
    console.log('put',put.status, put.body.slice(0,200));
    const del = await doRequest('DELETE',`/api/games/${id}`);
    console.log('del',del.status, del.body);
  }catch(e){console.error(e)}
})();