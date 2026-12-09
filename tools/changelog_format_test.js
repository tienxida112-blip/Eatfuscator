"use strict";
const assert=require('assert');
const fs=require('fs');
const path=require('path');
function validate(text) {
 const lines=String(text).split(/\r?\n/);
 let block=false,versions=0,entries=0,notes=0,removed=false,heading=false,blockEntries=0;
 for(const [i,line] of lines.entries()) {
  if(!line.trim()) continue;
  if(/^## \S/.test(line)) { assert(!block,`heading inside block, line ${i+1}`);heading=true;versions++;continue; }
  if(line==='```diff') { assert(heading&&!block,`unexpected diff block, line ${i+1}`);block=true;removed=false;blockEntries=0;continue; }
  if(line==='```') { assert(block&&blockEntries>0,`unexpected or empty fence, line ${i+1}`);block=false;continue; }
  assert(heading,`content before first version, line ${i+1}`);
  if(!block) { assert(/^- \*\*Note:\*\* \S/.test(line),`only notes allowed outside diff block, line ${i+1}`);notes++;continue; }
  assert(/^(?:\+ \[ (?:Added|Changed|Fixed|Improved) \]|- \[ Removed \]) \S/.test(line),`invalid diff entry, line ${i+1}: ${line}`);
  if(line.startsWith('- [ Removed ]')) removed=true;
  else assert(!removed,`removal must be last in its diff block, line ${i+1}`);
  entries++;blockEntries++;
 }
 assert(!block && versions>0 && entries>0,'incomplete changelog');
 return {versions,entries,notes};
}
const result=validate(fs.readFileSync(path.join(__dirname,'..','CHANGELOG.md'),'utf8'));
assert.throws(()=>validate('## 1\n```diff\n+ [ Note ] wrong\n```'));
assert.throws(()=>validate('## 1\n```diff\n- [ Removed ] first\n+ [ Added ] wrong\n```'));
assert.throws(()=>validate('## 1\n```diff\n+ [ Removed ] wrong sign\n```'));
assert.throws(()=>validate('## 1\n```diff\n+ [ Added ] fine\n```\nordinary text'));
validate('## 1\n```diff\n+ [ Fixed ] fine\n- [ Removed ] final\n```\n- **Note:** outside');
console.log(`changelog: ${result.versions} versions, ${result.entries} signed entries and ${result.notes} outside notes; removals last`);
