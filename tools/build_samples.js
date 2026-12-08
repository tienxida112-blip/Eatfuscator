"use strict";
const fs=require('fs'),path=require('path'),crypto=require('crypto');
const root=path.join(__dirname,'..');
const {obfuscate}=require('../src/Core/obfuscate');
const luau=require('../src/Toolchain/luaucli');
const fixtureDir=path.join(root,'tools','fixtures','cases');
const candidates=fs.readdirSync(fixtureDir).filter(n=>/^[a-zA-Z0-9_-]+\.lua$/.test(n));
for(let i=candidates.length-1;i>0;i--){const j=crypto.randomInt(i+1);[candidates[i],candidates[j]]=[candidates[j],candidates[i]];}
const rows=[],outputs=[];
for(const name of candidates){
 if(rows.length===10) break;
 const source=fs.readFileSync(path.join(fixtureDir,name),'utf8');
 const ref=luau.run(source,{timeout:30000});
 if(ref.status!==0||ref.timedOut){console.log(`skip ${name}: source failed`);continue;}
 const seed=crypto.randomBytes(4).readUInt32LE();
 const stem='sample_'+name.replace(/\.lua$/, '');
 const builds=[];
 try{
  for(const compression of [true,false]){
   const artifact=obfuscate(source,{seed,compression});
   const result=luau.run(artifact,{timeout:90000});
   if(result.status!==0||result.timedOut||result.stdout!==ref.stdout||/loadstring|load\(/.test(artifact)) throw new Error('runtime mismatch or forbidden loader literal');
   const file=`Samples/${compression?'Compressed':'Uncompressed'}/${stem}.lua`;
   builds.push({path:file,artifact,compression,bytes:Buffer.byteLength(artifact)});
  }
  outputs.push(...builds);
  rows.push({input:`tools/fixtures/cases/${name}`,seed,outputs:builds.map(({path,compression,bytes})=>({path,compression,bytes}))});
  console.log(`${rows.length}/10 ${name} seed ${seed}`);
 }catch(err){console.log(`skip ${name}: ${err.message}`);}
}
if(rows.length!==10) throw new Error(`only ${rows.length} distinct samples passed`);
const out=path.join(root,'Samples'),manifest=path.join(out,'manifest.json');
// Only remove paths explicitly listed in the previous generated manifest.
if(fs.existsSync(manifest)){
 const old=JSON.parse(fs.readFileSync(manifest,'utf8'));
 for(const row of old){
  const paths=[row.output,...(row.outputs||[]).map(v=>v.path)].filter(Boolean);
  for(const name of paths) if(/^Samples\/(?:Virtualized\/|No-Virtualized\/|Compressed\/|Uncompressed\/)?sample_[a-zA-Z0-9_-]+\.lua$/.test(name)){
   const file=path.join(root,name);if(fs.existsSync(file))fs.unlinkSync(file);
  }
 }
}
for(const build of outputs){const file=path.join(root,build.path);fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,build.artifact);}
fs.writeFileSync(manifest,JSON.stringify(rows,null,2)+'\n');
console.log(`${outputs.length} virtualized sample files, ${rows.length} distinct inputs, both compression modes`);
