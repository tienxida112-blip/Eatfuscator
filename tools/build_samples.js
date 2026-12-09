"use strict";
// Builds one compressed VM sample per supplied test file, retaining its category.
// info.json records the actual input path, source macros and public build settings.
const fs=require('fs'),path=require('path'),crypto=require('crypto');
const root=path.resolve(__dirname,'..');
const {obfuscate}=require('../src/Core/obfuscate');
const {tokenize}=require('../src/Steps/Minify');
const luau=require('../src/Toolchain/luaucli');
const dirs=['Macro','NoMacro'];
const pending=[];
for(const category of dirs){
 const srcDir=path.join(root,'Tests',category);
 const names=fs.readdirSync(srcDir).filter(n=>/^[a-zA-Z0-9_-]+\.lua$/.test(n)).sort();
 if(!names.length)throw new Error(`No test sources in ${srcDir}`);
 for(const name of names){
  const input=`Tests/${category}/${name}`;
  const source=fs.readFileSync(path.join(root,input),'utf8');
  const macroUsed=[...new Set(tokenize(source).filter(t=>t.t==='name' && /^EAT_[A-Z_]+$/.test(t.v)).map(t=>t.v))].sort();
  if(category==='NoMacro' && macroUsed.length)throw new Error(`${input}: unexpected macro(s) ${macroUsed}`);
  if(category==='Macro' && !macroUsed.length)throw new Error(`${input}: no macros found`);
  const seed=crypto.randomBytes(4).readUInt32LE();
  const config={seed,compression:true};
  console.log(`building ${input} seed ${seed}`,Date.now());
  const artifact=obfuscate(source,config);
  const compile=luau.fullCompile(artifact,{timeout:120000});
  if(compile.skipped || !compile.ok)throw new Error(`${input}: output not verified by Luau compiler: ${compile.error||'compiler unavailable'}`);
  pending.push({category,name,artifact,record:{file:name,input,output:`Samples/${category}/${name}`,seed,macroUsed,config,bytes:Buffer.byteLength(artifact),sourceSha256:crypto.createHash('sha256').update(source).digest('hex'),outputSha256:crypto.createHash('sha256').update(artifact).digest('hex'),validation:'Luau compile; runtime not checked by sample generator'}});
  console.log(`built ${input} ${Buffer.byteLength(artifact)} bytes`);
 }
}
// Do not modify existing samples until every requested build succeeds.
for(const category of dirs){
 const dir=path.join(root,'Samples',category);fs.mkdirSync(dir,{recursive:true});
 const rows=pending.filter(v=>v.category===category);
 const infoPath=path.join(dir,'info.json');
 if(fs.existsSync(infoPath)) for(const old of JSON.parse(fs.readFileSync(infoPath,'utf8'))) {
  if(typeof old.file==='string' && /^[a-zA-Z0-9_-]+\.lua$/.test(old.file) && !rows.some(x=>x.name===old.file)) fs.rmSync(path.join(dir,old.file),{force:true});
 }
 for(const x of rows)fs.writeFileSync(path.join(dir,x.name),x.artifact);
 fs.writeFileSync(path.join(dir,'info.json'),JSON.stringify(rows.map(x=>x.record),null,2)+'\n');
}
const manifest=path.join(root,'Samples','manifest.json');
if(fs.existsSync(manifest)){
 for(const row of JSON.parse(fs.readFileSync(manifest,'utf8'))){
  for(const p of [row.output,...(row.outputs||[]).map(x=>x.path)].filter(Boolean)){
   if(/^Samples\/(?:Virtualized\/|No-Virtualized\/|Compressed\/|Uncompressed\/)?sample_[a-zA-Z0-9_-]+\.lua$/.test(p))fs.rmSync(path.join(root,p),{force:true});
  }
 }
 fs.rmSync(manifest);
 for(const d of ['Compressed','Uncompressed','Virtualized','No-Virtualized'])try{fs.rmdirSync(path.join(root,'Samples',d))}catch(e){if(e.code!=='ENOENT'&&e.code!=='ENOTEMPTY')throw e;}
}
console.log(`${pending.length} obfuscated samples built; metadata written separately for Macro and NoMacro`);
