const p = new URL('./data/games.js', import.meta.url).href;
(async () => {
  try {
    const mod = await import(p);
    const test = await import(new URL('./test-mod.mjs', import.meta.url).href);
    const rev = await import(new URL('./data/reviews.js', import.meta.url).href);
    const noti = await import(new URL('./data/noticias.js', import.meta.url).href);
    const out = [];
    out.push('keys: ' + JSON.stringify(Object.keys(mod)));
    out.push('has games? ' + JSON.stringify('games' in mod));
    out.push('mod.games length: ' + (Array.isArray(mod.games) ? mod.games.length : typeof mod.games));
    out.push('typeof mod: ' + typeof mod);
    out.push('mod preview: ' + JSON.stringify(Object.keys(mod).slice(0,20)));
    out.push('--- test-mod keys: ' + JSON.stringify(Object.keys(test)));
    out.push('test-mod a:' + String(test.a));
    out.push('--- reviews keys: ' + JSON.stringify(Object.keys(rev)));
    out.push('reviews.gameReviews length: ' + (Array.isArray(rev.gameReviews) ? rev.gameReviews.length : typeof rev.gameReviews));
    out.push('--- noticias keys: ' + JSON.stringify(Object.keys(noti)));
    out.push('noticias.noticiasIniciales length: ' + (Array.isArray(noti.noticiasIniciales) ? noti.noticiasIniciales.length : typeof noti.noticiasIniciales));
    
    import('fs').then(fs => {
      fs.writeFileSync(new URL('./debug-import-output.txt', import.meta.url), out.join('\n'));
    }).catch(e => {
      console.error('fs write failed', e);
    });
  } catch (e) {
    import('fs').then(fs => {
      fs.writeFileSync(new URL('./debug-import-output.txt', import.meta.url), 'import failed: ' + String(e));
    });
  }
})();