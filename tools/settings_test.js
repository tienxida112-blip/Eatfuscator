"use strict";
const assert=require('assert');
const {obfuscate}=require('../src/Core/obfuscate');
const luau=require('../src/Toolchain/luaucli');
const {spawnSync}=require('child_process');
const path=require('path');
const source='if not EAT_OBFUSCATED then function EAT_NUMBER(x) return x end end\nlocal x=EAT_NUMBER(12) print("SETTINGS_OK",x) return x,nil,29';
for(const seed of [0,5,99]) for(const compression of [true,false]) {
 const options={seed,compression,bulk:false};
 const artifact=obfuscate(source,options);
 assert.strictEqual(artifact,obfuscate(source,options),'deterministic output');
 assert(!/loadstring|load\(/.test(artifact),'unexpected loader literal');
 assert(!artifact.includes('EAT_NUMBER'),'macro should be lowered');
 const test=luau.robloxShim()+'\nlocal function run(...)\n'+artifact+'\nend\nlocal a,b,c=run() assert(a==12 and b==nil and c==29) print("RETURN_OK")';
 const result=luau.runFile(test,{timeout:40000});
 assert.strictEqual(result.status,0,`${seed} compress=${compression}: ${result.stderr}`);
 assert(result.stdout.includes('SETTINGS_OK') && result.stdout.includes('RETURN_OK'),result.stdout);
 const bare=luau.run(artifact,{host:'bare',timeout:30000});
 assert(!bare.stdout.includes('SETTINGS_OK'),'VM host gate was bypassed');
}
assert.throws(()=>obfuscate('EAT_NO_VIRTUALIZATION()', {seed:1}),/unknown|reserved/i);
for(const options of [{virtualization:false},{simple:true},{fallback:true}]) assert.throws(()=>obfuscate('print(1)',options),/removed|virtualization/i);
const output=path.join(require('os').tmpdir(),`eat-setting-${process.pid}.lua`);
const ok=spawnSync(process.execPath,[path.join(__dirname,'..','cli.js'),'-c','print(1)',output,'--no-compress','--setting','seed:5'],{encoding:'utf8',timeout:60000});
assert.strictEqual(ok.status,0,ok.stderr);
for (const flag of ['--virt','--no-virt','--compress']) {
 const r=spawnSync(process.execPath,[path.join(__dirname,'..','cli.js'),'-c','print(1)',flag],{encoding:'utf8',timeout:10000});
 assert.strictEqual(r.status,2,`${flag} should be rejected`);
}
require('fs').unlinkSync(output);
console.log('settings: six seed/compression combinations, VM host checks, old options rejected');
