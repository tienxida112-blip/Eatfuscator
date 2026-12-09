"use strict";
// Source-only output was removed; keep this entry point as a regression check.
const assert=require('assert');
const {obfuscate}=require('../src/Core/obfuscate');
for(const options of [{virtualization:false},{simple:true},{fallback:true}]) {
  assert.throws(()=>obfuscate('print(1)',options),/removed|virtualization/i);
}
console.log('source-only and fallback modes are rejected');
