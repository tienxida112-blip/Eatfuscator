"use strict";
const {spawnSync}=require('child_process');
const path=require('path');
const worker=path.join(__dirname,'zstd-worker.js');
function run(input,mode){
 const src=Buffer.isBuffer(input)?input:Buffer.from(input);
 const result=spawnSync(process.execPath,[worker,mode],{input:src,timeout:120000,maxBuffer:Math.max(64*1024*1024,src.length*32+65536)});
 if(result.error||result.status!==0) throw new Error('Zstandard '+mode+' failed: '+(result.error?result.error.message:String(result.stderr||'worker failed').trim()));
 return result.stdout;
}
function compress(input){return run(input,'compress')}
function decompress(input){return run(input,'decompress')}
module.exports={compress,decompress};
