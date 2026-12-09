"use strict";
// Isolated post-lookup edits must fail; a coordinated edit is a bypass control.
const assert = require("assert");
const {obfuscate} = require("../src/Core/obfuscate");
const luau = require("../src/Toolchain/luaucli");
const source = 'local n=0 for i=1,8 do n=n+i end print("TABLE_PAYLOAD",n)';
const childSource = 'local ok=pcall(function() print("CHILD") end) print("AFTER",ok)';
for (const seed of [0,5,17,91]) {
  for (const compression of [false,true]) {
    const opts = {seed,compression};
    const clean=luau.run(obfuscate(source,opts),{timeout:30000});
    assert.strictEqual(clean.status,0,`seed ${seed}: ${clean.stderr}`);
    assert(clean.stdout.includes('TABLE_PAYLOAD\t36'));
    for (const dispatchProbe of ['table-value','table-missing','table-cross-row','table-whole-row']) {
      const bad=luau.run(obfuscate(source,{...opts,dispatchProbe}),{timeout:30000});
      assert.notStrictEqual(bad.status,0,`seed ${seed}, ${compression}, ${dispatchProbe}: accepted`);
      assert(!bad.stdout.includes('TABLE_PAYLOAD'));
    }
    const control=luau.run(obfuscate(source,{...opts,dispatchProbe:'table-coordinated'}),{timeout:30000});
    assert(control.stdout.includes('TABLE_CONTROL_PASSED'),`seed ${seed}: coordinated control not reached`);
    const rowControl=luau.run(obfuscate(source,{...opts,dispatchProbe:'table-whole-row-coordinated'}),{timeout:30000});
    assert(rowControl.stdout.includes('ROW_CONTROL_PASSED'),`seed ${seed}: coordinated row control not reached`);
    const child=luau.run(obfuscate(childSource,{...opts,dispatchProbe:'table-child'}),{timeout:30000});
    assert.notStrictEqual(child.status,0,`seed ${seed}: missing child table entry was caught without sticky failure`);
    assert(!child.stdout.includes('AFTER'),`seed ${seed}: parent resumed`);
  }
}
console.log('opcode-table guard: four seeds, both modes; isolated, missing, cross-row and whole-row edits rejected, child failure sticky, coordinated entry and row bypass controls confirmed');
