'use strict';
const assert=require('assert'),{obfuscate}=require('../src/Core/obfuscate'),l=require('../src/Toolchain/luaucli');
const source='local n=0 for i=1,4 do n=n+i end print("TAIL_BODY",n)';
for(const seed of [0,5,17,91,300,334]){
 const clean=l.run(obfuscate(source,{seed}),{timeout:30000});
 assert.strictEqual(clean.status,0,`${seed}: ${clean.stderr}`);
 assert(clean.stdout.includes('TAIL_BODY\t10'));
 const edited=l.run(obfuscate(source,{seed,wordProbe:'tail-tag'}),{timeout:30000});
 assert.notStrictEqual(edited.status,0,`seed ${seed}: last-word/tag edit escaped tail pin`);
 const cleared=l.run(obfuscate(source,{seed,wordProbe:'tail-clear'}),{timeout:30000});
 assert.notStrictEqual(cleared.status,0,`seed ${seed}: missing tail pin was accepted`);
 const bypass=l.run(obfuscate(source,{seed,wordProbe:'tail-all'}),{timeout:30000});
 assert.strictEqual(bypass.status,0,`seed ${seed}: coordinated tail pin control: ${bypass.stderr}`);
 assert(bypass.stdout.includes('TAIL_BODY\t10'));
}
console.log('tail pin: six seeds, word+tag rejected; coordinated word+tag+pin controls passed');
