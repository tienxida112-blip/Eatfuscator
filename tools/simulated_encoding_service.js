"use strict";
// TEST-ONLY: the bundled Luau CLI is not Roblox. This shim checks the precise
// Zstandard frame produced by the artifact, then returns the independently
// decoded bytes. It does not execute EncodingService or validate its ABI.
const {extract,extractPacked}=require('./extract_stage');
const long=(text)=>{let eq='';while(text.includes(']'+eq+']'))eq+='=';return '['+eq+'['+text+']'+eq+']'};
const bytes=(b)=>'"'+Array.from(b,x=>'\\'+String(x).padStart(3,'0')).join('')+'"';
function makeHost(shim,artifact){
 const frame=extractPacked(artifact),plain=extract(artifact);
 const fn=`function(self,b,algorithm) assert(algorithm=="ZSTD_TEST") assert(buffer.tostring(b)==${bytes(frame)},"Zstandard frame mismatch") return buffer.fromstring(${bytes(plain)}) end`;
 const anchor='  game = shimGame';
 if(shim.includes(anchor)) return shim.replace(anchor,`  M._services.EncodingService={DecompressBuffer=${fn}}\n  shimEnum.CompressionAlgorithm={Zstd="ZSTD_TEST"}\n${anchor}`);
 const rich='  local ENVT = (getfenv and getfenv(1)) or _ENV';
 if(shim.includes(rich)) return shim.replace(rich,`  services.EncodingService={DecompressBuffer=${fn}}\n  env.Enum.CompressionAlgorithm={Zstd="ZSTD_TEST"}\n${rich}`);
 throw new Error('simulated EncodingService requires a bundled test host');
}
module.exports={makeHost};
