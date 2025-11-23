(async ()=>{
  try{
    const p = new URL('./data/noticias.js', import.meta.url).href;
    const mod = await import(p);
    const out = [];
    out.push('keys:'+JSON.stringify(Object.keys(mod)));
    out.push('has noticiasIniciales:' + JSON.stringify('noticiasIniciales' in mod));
    out.push('type noticias:' + typeof mod.noticiasIniciales);
    out.push('isArray:' + Array.isArray(mod.noticiasIniciales));
    out.push('previewKeys:' + JSON.stringify(Object.keys(mod).slice(0,10)));
    import('fs').then(fs=>fs.writeFileSync(new URL('./debug-noticias-output.txt', import.meta.url), out.join('\n')));
  }catch(e){
    import('fs').then(fs=>fs.writeFileSync(new URL('./debug-noticias-output.txt', import.meta.url), 'error:'+String(e)));
  }
})();
