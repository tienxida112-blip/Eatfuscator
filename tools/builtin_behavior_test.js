"use strict";
// Models of replaced builtins; not a test of any real logger.
const assert=require('assert');
const {obfuscate}=require('../src/Core/obfuscate');
const luau=require('../src/Toolchain/luaucli');
const variants={
 clean:'',
 string_byte:'local s=table.clone(string) s.byte=function() return 0,0,0 end string=s',
 string_reverse:'local s=table.clone(string) s.reverse=function(v) return v end string=s',
 rawget:'rawget=function() return nil end',
 rawequal:'rawequal=function() return true end',
 protected_error:'local old=pcall pcall=function(f,...) local ok,a,b,c=old(f,...) if not ok then return false,{} end return ok,a,b,c end',
 clone_alias:'local t=table.clone(table) t.clone=function(v) return v end table=t',
 freeze_noop:'local t=table.clone(table) t.freeze=function(v) return v end table=t',
 missing_new_optional:'local t=table.clone(table) t.clone=nil t.isfrozen=nil table=t',
 rawlen:'rawlen=function() return 2 end',
 byteswap:'local t=table.clone(bit32) t.byteswap=function() return 0 end bit32=t',
 isnan:'local t=table.clone(math) t.isnan=function() return false end math=t',
 foreachi:'local t=table.clone(table) t.foreachi=function() return 99 end table=t',
 yieldable:'local t=table.clone(coroutine) t.isyieldable=function() return false end coroutine=t',
 // Removing one optional API must no longer suppress unrelated checks.
 absent:'local t=table.clone(table) t.foreachi=nil table=t rawlen=function() return 2 end',
 missing_only:'local t=table.clone(table) t.foreachi=nil table=t',
 // A failing profiler must not suppress an unrelated memory-category check.
 profiler_error_memory_hook:'local d=table.clone(debug) d.profilebegin=error d.profileend=error d.getmemorycategory=function() end debug=d',
 ...Object.fromEntries(['profilebegin','profileend','setmemorycategory','resetmemorycategory','getmemorycategory'].map(name=>[
  `debug_${name}`,`local d=table.clone(debug) d.${name}=function() end debug=d`
 ])),
};
for(const seed of [0,5,13,99]){
 const a=obfuscate('print("BUILTIN_OK")',{seed,bulk:false});
 for(const [name,mutation] of Object.entries(variants)){
  const r=luau.runFile(luau.robloxShim()+'\n'+mutation+'\n'+a,{timeout:30000});
  const passes=name==='clean'||name==='missing_only'||name==='missing_new_optional';
  assert.strictEqual(r.status===0&&r.stdout.includes('BUILTIN_OK'),passes,`${seed} ${name}: ${r.status} ${r.stderr}`);
 }
}
console.log('builtin semantics: four seeds; modeled replacements stopped even with unrelated optional API missing; missing-only compatibility passed');
