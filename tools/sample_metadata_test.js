"use strict";
const assert=require('assert').strict,fs=require('fs'),path=require('path'),crypto=require('crypto');
const {tokenize}=require('../src/Steps/Minify');
const {obfuscate}=require('../src/Core/obfuscate');
const L=require('../src/Toolchain/luaucli');
const root=path.resolve(__dirname,'..'),sha=x=>crypto.createHash('sha256').update(x).digest('hex');
let total=0;
for(const group of ['Macro','NoMacro']){
 const testDir=path.join(root,'Tests',group),outDir=path.join(root,'Samples',group);
 const tests=fs.readdirSync(testDir).filter(x=>x.endsWith('.lua')).sort();
 const outputs=fs.readdirSync(outDir).filter(x=>x.endsWith('.lua')).sort();
 const rows=JSON.parse(fs.readFileSync(path.join(outDir,'info.json'),'utf8'));
 assert.deepEqual(outputs,tests);assert.deepEqual(rows.map(x=>x.file).sort(),tests);
 for(const row of rows){
  const source=fs.readFileSync(path.join(root,row.input),'utf8');
  const artifact=fs.readFileSync(path.join(root,row.output),'utf8');
  assert.equal(row.input,`Tests/${group}/${row.file}`);assert.equal(row.output,`Samples/${group}/${row.file}`);
  assert.equal(row.seed,row.config.seed);assert.equal(row.config.compression,true);
  assert.equal(row.sourceSha256,sha(source));assert.equal(row.outputSha256,sha(artifact));assert.equal(row.bytes,Buffer.byteLength(artifact));
  const macros=[...new Set(tokenize(source).filter(t=>t.t==='name'&&/^EAT_[A-Z_]+$/.test(t.v)).map(t=>t.v))].sort();
  assert.deepEqual(row.macroUsed,macros);assert.equal(macros.length>0,group==='Macro');
  assert.equal(obfuscate(source,row.config),artifact,`${row.input}: seed/config not reproducible`);
  const r=L.fullCompile(artifact);assert(!r.skipped&&r.ok,`${row.output}: ${r.error}`);total++;
  console.log(`${row.input}: metadata, exact rebuild, Luau compile passed`);
 }
}
console.log(`${total} samples matched source, macro list, seed, config, hashes and reproducible builds`);
