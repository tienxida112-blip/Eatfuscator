"use strict";
// The Zstandard codec is real WASM. Luau CLI has no Roblox EncodingService, so
// this test explicitly simulates its API with a byte-for-byte verified frame and
// independently decoded result. It is not an executor/Roblox integration test.
const assert=require('assert');
const {obfuscate}=require('../src/Core/obfuscate');
const {extract,extractPacked}=require('./extract_stage');
const zstd=require('../src/Codec/zstd');
const luau=require('../src/Toolchain/luaucli');
const long=(text)=>{let eq='';while(text.includes(']'+eq+']'))eq+='=';return '['+eq+'['+text+']'+eq+']'};
const bytes=(b)=>'"'+Array.from(b,x=>'\\'+String(x).padStart(3,'0')).join('')+'"';
for(const n of [0,1,2,255,4096]){
 const input=Buffer.alloc(n);for(let i=0;i<n;i++)input[i]=(i*157+n)%256;
 const frame=zstd.compress(input);assert.deepStrictEqual(zstd.decompress(frame),input);
 assert.deepStrictEqual(zstd.compress(input),frame);
}
for(const seed of [0,5,17,91]){
 const artifact=obfuscate('print("ZSTD_NATIVE_OK") return 17,nil,29',{seed,compression:true});
 const frame=extractPacked(artifact), source=extract(artifact);
 assert.deepStrictEqual(zstd.decompress(frame),source);
 for(const mode of ['loadstring','load','missing-service','missing-buffer']){
  const service=mode==='missing-service'?'':`M._services.EncodingService={DecompressBuffer=function(self,b,algorithm) assert(algorithm=="ZSTD_TEST") assert(buffer.tostring(b)==${bytes(frame)},"frame mismatch") return buffer.fromstring(${bytes(source)}) end}`;
  let shim=luau.robloxShim().replace('  game = shimGame',`  ${service}\n  shimEnum.CompressionAlgorithm={Zstd="ZSTD_TEST"}\n  game = shimGame`);
  const setup=mode==='load'?'load=loadstring loadstring=nil':mode==='missing-buffer'?'buffer={}':'';
  const code=shim+'\n'+setup+'\nlocal function run(...)\n'+artifact+'\nend\nlocal a,b,c=run() assert(a==17 and b==nil and c==29) print("RESULT_OK")';
  const r=luau.runFile(code,{timeout:30000});
  if(mode==='missing-service'||mode==='missing-buffer')assert.notStrictEqual(r.status,0,`${seed} ${mode}: unexpected fallback`);
  else {assert.strictEqual(r.status,0,`${seed} ${mode}: ${r.stderr}`);assert(r.stdout.includes('ZSTD_NATIVE_OK')&&r.stdout.includes('RESULT_OK'));}
 }
 // Corrupt one encoded frame symbol. A visible service marker proves the
 // checksum rejects this isolated mutation before decompression is invoked.
 const mark=artifact.indexOf('EAT-')+4;
 const alt=artifact.slice(mark+1).split('').find(c=>c!==artifact[mark] && artifact.slice(mark,mark+100).includes(c));
 const corrupt=artifact.slice(0,mark)+alt+artifact.slice(mark+1);
 const testService='M._services.EncodingService={DecompressBuffer=function() print("SERVICE_CALLED") error("service called") end}\n  shimEnum.CompressionAlgorithm={Zstd="ZSTD_TEST"}';
 const testHost=luau.robloxShim().replace('  game = shimGame',`  ${testService}\n  game = shimGame`);
 const bad=luau.runFile(testHost+'\n'+corrupt,{timeout:30000});
 assert.notStrictEqual(bad.status,0,`seed ${seed}: corrupted frame accepted`);
 assert(!bad.stdout.includes('SERVICE_CALLED'),`seed ${seed}: corruption reached service`);
}
console.log('Zstd: real codec round trips; simulated EncodingService verifies exact frame, load/loadstring missing-service/buffer failure and frame corruption before service across four seeds');
