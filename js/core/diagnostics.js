/* Alfa v215: bounded, in-memory, privacy-conscious operational diagnostics. */
(function(root){
 'use strict';
 const records=[];const MAX=100;let serial=0;
 const kinds=Object.freeze({partial:'حفظ جزئي أو غير مؤكد',db:'فشل عملية قاعدة بيانات',runtime:'خطأ أثناء التشغيل',network:'تعذر الاتصال'});
 function report(opts){
   opts=opts||{};
   const type=Object.prototype.hasOwnProperty.call(kinds,opts.type)?opts.type:'runtime';
   const id='ALFA-'+new Date().toISOString().replace(/[-:.TZ]/g,'').slice(0,14)+'-'+String(++serial).padStart(4,'0');
   const code=(/^[A-Za-z0-9_-]{1,16}$/.test(String(opts.code||''))?String(opts.code):'');
   /* v216 — حقول مكان الخطأ (اختيارية): الملف والدالة والسطر والرسالة وملخص المدخلات.
      أي نداء قديم من غيرها بيفضل زي ما هو بالحرف. */
   const where=Object.freeze({file:String(opts.file||'').slice(0,60),fn:String(opts.fn||'').slice(0,60),line:Number(opts.line)||0,message:String(opts.message||'').slice(0,200),inputs:(opts.inputs&&typeof opts.inputs==='object')?opts.inputs:null});
   const entry=Object.freeze({id:id,time:new Date().toISOString(),type:type,category:kinds[type],stage:String(opts.stage||'unspecified').slice(0,90).replace(/[^a-zA-Z0-9._-]/g,''),code:code,screen:String(opts.screen||'').slice(0,40).replace(/[^a-zA-Z0-9_-]/g,''),action:type==='partial'?'راجع السجلين على قاعدة البيانات قبل إعادة المحاولة':'سجل الرقم المرجعي وراجع اتصال الخدمة والصلاحيات',file:where.file,fn:where.fn,line:where.line,message:where.message,inputs:where.inputs});
   records.push(entry);if(records.length>MAX)records.shift();
   console.warn('[ALFA-DIAG]',entry.id,entry.category,entry.stage,entry.code);
   /* v216 — رسم التنبيه جوه try: لو الصفحة نفسها باظت (getElementById واقع)
      السجل يفضل محفوظ والخطأ مايتوهش */
   try{
   if(root.document&&root.document.body){
     let box=root.document.getElementById('alfa-diagnostic-notice');
     if(!box){box=root.document.createElement('div');box.id='alfa-diagnostic-notice';box.setAttribute('role','alert');box.style.cssText='position:sticky;top:0;z-index:99999;background:#fff1d5;color:#5b2c00;border:2px solid #bd7600;padding:12px;font:14px Arial,sans-serif;direction:rtl';root.document.body.prepend(box);}
     box.replaceChildren();const msg=root.document.createElement('span');
     /* v216 — لو معانا مكان الخطأ نقوله بالاسم: الملف · الدالة (سطر) */
     msg.textContent=entry.file
       ? entry.category+' | '+entry.file+(entry.fn?' · '+entry.fn:'')+(entry.line?' (سطر '+entry.line+')':'')+(entry.message?' — '+entry.message:'')+' | المرجع: '+entry.id
       : entry.category+' | المرجع: '+entry.id+' | المرحلة: '+entry.stage+' | '+entry.action;
     box.append(msg);
     const button=root.document.createElement('button');button.type='button';button.textContent='تنزيل تقرير الأعطال';button.style.margin='0 12px';button.addEventListener('click',download);box.append(button);
     const close=root.document.createElement('button');close.type='button';close.textContent='إغلاق التنبيه';close.addEventListener('click',()=>box.remove());box.append(close);
   }
   }catch(_e){}
   return entry.id;
 }
 function list(){return records.map(x=>({...x}));}
 function download(){
   const meta=root.document&&root.document.querySelector?root.document.querySelector('meta[name="alfa-ui-build"]'):null;const ver=(meta&&meta.getAttribute('content'))||'v215';
   const blob=new Blob([JSON.stringify({version:ver,generatedAt:new Date().toISOString(),events:list()},null,2)],{type:'application/json'});
   const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='alfa-diagnostics.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 }
 /* v264 — التقاط تفاصيل خطأ المتصفح نفسه: الرسالة والملف والسطر والدالة.
    قبل كده كان بيتسجل النوع بس، فالتقرير يطلع فاضي من غير سبب. */
 function fileNameOf(path){try{const s=String(path||'').split('?')[0].split('#')[0];const b=s.split('/').pop();return b.slice(0,60);}catch(_e){return '';}}
 function frameOf(err){
   try{
     const stack=err&&err.stack?String(err.stack):'';
     if(!stack)return {};
     const line=stack.split('\n').map(x=>x.trim()).find(x=>/^at\s/.test(x)&&x.indexOf('diagnostics.js')<0);
     if(!line)return {};
     const at=line.replace(/^at\s+/,'');
     const fn=at.split(' (')[0].trim();
     const loc=(at.match(/\(([^)]+)\)$/)||[])[1]||'';
     const bits=loc.split(':');
     const ln=Number(bits[bits.length-2])||0;
     const file=fileNameOf(bits.slice(0,bits.length-2).join(':'));
     return {fn:(fn||'').slice(0,60),file:file,line:ln};
   }catch(_e){return {};}
 }
 function fromEvent(ev,stage){
   const out={type:'runtime',stage:stage};
   try{
     const raw=(ev&&(ev.error||ev.reason))||null;
     let msg='';
     if(raw&&typeof raw==='object'){msg=String(raw.message||'');}
     else if(raw!==undefined&&raw!==null){msg=String(raw);}
     if(!msg&&ev&&ev.message){msg=String(ev.message);}
     let file=fileNameOf((ev&&ev.filename)||(raw&&(raw.fileName||raw.sourceURL))||'');
     let line=Number((ev&&ev.lineno)||(raw&&raw.lineNumber)||0)||0;
     const f=frameOf(raw);
     if(!file&&f.file){file=f.file;line=f.line;}
     out.message=msg.slice(0,200);
     out.file=file;
     out.line=line;
     if(f.fn){out.fn=f.fn;}
   }catch(_e){}
   return out;
 }
 root.AlfaDiagnostics=Object.freeze({report:report,list:list,download:download});
 if(root.addEventListener){
   root.addEventListener('error',function(ev){
     try{report(fromEvent(ev,'window.error'));}
     catch(_e){try{report({type:'runtime',stage:'window.error'});}catch(__e){}}
   });
   root.addEventListener('unhandledrejection',function(ev){
     try{report(fromEvent(ev,'unhandled.promise'));}
     catch(_e){try{report({type:'runtime',stage:'unhandled.promise'});}catch(__e){}}
   });
 }
})(typeof window!=='undefined'?window:globalThis);
