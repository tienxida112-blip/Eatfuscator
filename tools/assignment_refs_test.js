'use strict';
const assert=require('assert'),parse=require('../src/Vendor/luaparse').parse,{references}=require('../src/Vm/Compiler/assignment_refs');
const cases=[
 ['f()',false],['x+f()',true],['t.x()',false],['{x=f()}',false],['{[x]=f()}',true],
 ['(function(x) return f() end)(0)',false],['(function() return x end)()',true],
 ['(function() local x=9 return f() end)()',false],
 ['(function() local x=f() return x end)()',false],
 ['(function() local x=x return x end)()',true],
 ['(function() do local x=9 end return x end)()',true],
 ['(function() for x=1,2 do print(x) end return f() end)()',false],
 ['(function() for i=1,x do print(i) end end)()',true],
 ['(function() repeat local x=9 until x>1 return f() end)()',false],
 ['(function() repeat local x=x until x>1 end)()',true],
];
for(const [expr,expected] of cases){const ast=parse('return '+expr,{luaVersion:'5.1'});assert.strictEqual(references(ast.body[0].arguments[0],'x'),expected,expr)}
console.log(`lexical assignment reference analyzer: ${cases.length} cases passed`);
