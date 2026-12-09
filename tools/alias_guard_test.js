"use strict";
const assert=require('assert');
const {obfuscate}=require('../src/Core/obfuscate');
const luau=require('../src/Toolchain/luaucli');
const source='local x=1 for i=1,30 do x=x+i end print("ALIAS_PAYLOAD",x)';
for(const seed of [0,1,5,7,13,31,99,303]){
 const options={seed,bulk:false};
 const clean=luau.run(obfuscate(source,options),{timeout:30000});
 assert.strictEqual(clean.status,0,`seed ${seed} clean ${clean.stderr}`);
 assert(clean.stdout.includes('ALIAS_PAYLOAD'));
 const broken=luau.run(obfuscate(source,{...options,dispatchProbe:'alias'}),{timeout:30000});
 assert.notStrictEqual(broken.status,0,`seed ${seed} mutation accepted`);
 assert(!broken.stdout.includes('ALIAS_PAYLOAD'));
 const control=luau.run(obfuscate(source,{...options,dispatchProbe:'alias-coordinated'}),{timeout:30000});
 assert(control.stdout.includes('ALIAS_CONTROL_PASSED'),`seed ${seed} coordinated control not reached`);
}
console.log('alias guard: eight seeds, single alias edits rejected; coordinated alias+tag edit bypass control reached');
