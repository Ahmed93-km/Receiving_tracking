const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const refs=[...html.matchAll(/<script\s+src="([^"]+)"/g)].map(m=>m[1]);
const pos=(f)=>{const i=refs.indexOf(f);assert(i>=0,'missing script tag: '+f);return i;};
/* بعد التقسيم الملفات بقت في js/core/ — والفحص بيتأكد إنها موجودة ومترتبة قبل 05 */
assert(pos('js/core/preflight.js')<pos('vendor/xlsx.full.min.js'));
assert(pos('js/core/diagnostics.js')<pos('js/core/05-main-app.js'));
assert(pos('js/core/state-store.js')<pos('js/core/05-main-app.js'));
let checked=0;const walkJs=(d)=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walkJs(path.join(d,e.name)):(e.name.endsWith('.js')?[path.join(d,e.name)]:[]));
for(const p of walkJs(path.join(root,'js'))){
 const file=path.basename(p);const x=cp.spawnSync(process.execPath,['--check',p],{encoding:'utf8'});assert.equal(x.status,0,file+': '+x.stderr);checked++;
}
for(const f of refs.filter(x=>x.startsWith('js/')))assert(fs.existsSync(path.join(root,f)),f);
console.log('PASS',checked,'local JavaScript files; script ordering; referenced JS files');
console.log('NOT CHECKED: browser behavior, vendor libs, config.js, CSS, templates, database transactions');
