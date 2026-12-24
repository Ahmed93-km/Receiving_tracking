const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const refs=[...html.matchAll(/<script\s+src="([^"]+)"/g)].map(m=>m[1]);
assert(refs.indexOf('js/preflight.js')<refs.indexOf('vendor/xlsx.full.min.js'));
assert(refs.indexOf('js/diagnostics.js')<refs.indexOf('js/05-main-app.js'));
assert(refs.indexOf('js/state-store.js')<refs.indexOf('js/05-main-app.js'));
let checked=0;for(const file of fs.readdirSync(path.join(root,'js')).filter(x=>x.endsWith('.js'))){
 const p=path.join(root,'js',file);const x=cp.spawnSync(process.execPath,['--check',p],{encoding:'utf8'});assert.equal(x.status,0,file+': '+x.stderr);checked++;
}
for(const f of refs.filter(x=>x.startsWith('js/')))assert(fs.existsSync(path.join(root,f)),f);
console.log('PASS',checked,'local JavaScript files; script ordering; referenced JS files');
console.log('NOT CHECKED: browser behavior, vendor libs, config.js, CSS, templates, database transactions');
