/* Load before vendor libraries: capture missing assets and boot dependencies. */
(function(root){
  /* v216 — حارس الأخطاء: أي فشل في مدخل تنفيذ بيتسجل بالملف والدالة والسطر */
  const guard = window.AlfaBoundary.scope('preflight.js', '', function () {
    var a = document.activeElement;
    return { focus: a ? (a.id || a.tagName || '') : '' };
  });
 'use strict';
 const pending=[];
 function flag(type,stage){
   if(pending.includes(stage))return;
   pending.push(stage);
   if(root.AlfaDiagnostics)root.AlfaDiagnostics.report({type:type,stage:stage,screen:'startup'});
   else console.warn('[ALFA-STARTUP]',stage);
 }
 root.addEventListener('error',function(e){
   const el=e.target;
   if(!el||el===root||!el.tagName)return;
   const tag=String(el.tagName).toLowerCase();
   if(tag==='script'||tag==='link'||tag==='img'){
     const raw=el.getAttribute('src')||el.getAttribute('href')||'';
     // Avoid URLs, query strings, tenant domains or credentials in diagnostics.
     const basename=raw.split('?')[0].split('/').pop().replace(/[^a-zA-Z0-9._-]/g,'').slice(0,60);
     flag('network','asset.'+tag+'.'+basename);
   }
 },true);
 function check(){
   if(root.AlfaDiagnostics){pending.filter(x=>x.startsWith('asset.')).forEach(stage=>root.AlfaDiagnostics.report({type:'network',stage:stage,screen:'startup'}));}
   const expected=[['XLSX',()=>!!root.XLSX],['supabase',()=>!!root.supabase],['JsBarcode',()=>!!root.JsBarcode],['ALFA_CONFIG',()=>!!(root.ALFA_CONFIG&&root.ALFA_CONFIG.apiUrl&&root.ALFA_CONFIG.apiKey)],['AlfaCodes',()=>!!root.AlfaCodes],['AlfaReport',()=>!!root.AlfaReport],['AlfaCore',()=>!!root.AlfaCore],['AlfaState',()=>!!root.AlfaState],['AlfaDiagnostics',()=>!!root.AlfaDiagnostics]];
   expected.forEach(([name,test])=>{try{if(!test())flag('runtime','startup.missing.'+name);}catch(_){flag('runtime','startup.failed.'+name);}});
   root.document.querySelectorAll('link[rel="stylesheet"]').forEach(el=>{
     const basename=(el.getAttribute('href')||'').split('?')[0].split('/').pop().replace(/[^a-zA-Z0-9._-]/g,'');
     if(!el.sheet)flag('network','style.unavailable.'+basename);
   });
 }
 root.addEventListener('DOMContentLoaded',guard(()=>setTimeout(check,0)),{once:true});
 root.AlfaPreflight=Object.freeze({check:check,issues:()=>pending.slice()});
})(window);
