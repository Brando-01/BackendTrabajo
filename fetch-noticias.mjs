import http from 'http';
http.get('http://localhost:4000/api/noticias', res => {
  let data='';
  res.on('data', chunk => data += chunk);
  res.on('end', () => {
    console.log('status', res.statusCode);
    console.log('len', data.length);
    import('fs').then(fs => fs.writeFileSync(new URL('./fetch-noticias-output.json', import.meta.url), data));
  });
}).on('error', e => console.error('err', e));
