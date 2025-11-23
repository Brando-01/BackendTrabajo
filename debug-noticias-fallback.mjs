import fs from 'fs';
import path from 'path';
import vm from 'vm';
(async ()=>{
  const modulePath = path.resolve('./Backend/data/noticias.js');
  try {
    const txt = fs.readFileSync(modulePath, 'utf8');
    const cleaned = txt.replace(/^\s*import .*$/gm, '');
    const exportConstMatch = cleaned.match(/export\s+const\s+(\w+)\s*=/);
    const exportDefaultMatch = cleaned.match(/export\s+default\s*/);
    let arraySource=null; let startIndex=-1;
    if (exportConstMatch) startIndex = cleaned.indexOf(exportConstMatch[0]) + exportConstMatch[0].length;
    else if (exportDefaultMatch) startIndex = cleaned.indexOf(exportDefaultMatch[0]) + exportDefaultMatch[0].length;
    if (startIndex>=0){
      const openIdx = cleaned.indexOf('[', startIndex);
      if (openIdx>=0){
        let i=openIdx; let depth=0;
        for(;i<cleaned.length;i++){
          const ch = cleaned[i];
          if (ch==='[') depth++;
          else if (ch===']'){ depth--; if (depth===0){ arraySource = cleaned.slice(openIdx,i+1); break; }}
        }
      }
    }
    const out=[];
    out.push('modulePath:' + modulePath);
    out.push('raw length:' + String(txt.length));
    out.push('cleaned preview:' + cleaned.slice(0,200).replace(/\n/g,'\\n'));
    out.push('exportConstMatch='+String(Boolean(exportConstMatch)));
    out.push('startIndex='+startIndex);
    out.push('arraySourcePresent='+String(Boolean(arraySource)));
    if (arraySource){
      const script = `result = ${arraySource}`;
      const context = vm.createContext({});
      vm.runInContext(script, context);
      out.push('resultIsArray='+String(Array.isArray(context.result)));
      out.push('len='+String(Array.isArray(context.result)?context.result.length:0));
    }
    fs.writeFileSync(new URL('./debug-noticias-fallback-output.txt', import.meta.url), out.join('\n'));
  }catch(e){ fs.writeFileSync(new URL('./debug-noticias-fallback-output.txt', import.meta.url), 'error:'+String(e)); }
})();
