import http from 'http';
http.get('http://localhost:4000/api/games', res => {
  let data='';
  res.on('data', chunk => data += chunk);
  res.on('end', () => {
    console.log('status', res.statusCode);
    console.log('len', data.length);
    // write to file
    import('fs').then(fs => fs.writeFileSync(new URL('./fetch-games-output.json', import.meta.url), data));
  });
}).on('error', e => console.error('err', e));
