"use strict";
const assert=require('assert');
const fs=require('fs');
const path=require('path');
const lines=fs.readFileSync(path.join(__dirname,'..','CHANGELOG.md'),'utf8').split(/\r?\n/);
let block=false,versions=0,entries=0;
for (const [i,line] of lines.entries()) {
 if (!line.trim()) continue;
 if (/^## \S/.test(line)) { assert(!block,`heading inside block, line ${i+1}`); versions++; continue; }
 if (line==='```diff') { assert(!block,`nested block, line ${i+1}`); block=true; continue; }
 if (line==='```') { assert(block,`unexpected fence, line ${i+1}`); block=false; continue; }
 assert(block,`text outside diff block, line ${i+1}`);
 assert(/^(?:\+ \[ (?:Added|Changed|Fixed|Improved|Note) \]|- \[ Removed \]) \S/.test(line),`invalid entry, line ${i+1}: ${line}`);
 entries++;
}
assert(!block && versions>0 && entries>0,'incomplete changelog');
console.log(`changelog: ${versions} versions and ${entries} correctly signed diff entries`);
