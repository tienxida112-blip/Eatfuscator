"use strict";

// Compare the actual slot-coded words with the same build's words immediately
// before table encoding. Leave the instruction cipher off for this structural
// check; the separate runtime checks below use the normal production pipeline.
const assert = require('assert').strict;
const fs = require('fs');
const os = require('os');
const path = require('path');
const {makeTables} = require("../src/Vm/Image/tables");
for (const bad of [[0], [256], [-1], [1.5], [NaN], [1,undefined]]) assert.throws(() => makeTables(bad, Math.random, 1), /opcode tables/);
for (const badCount of [0,-1,1.5,256]) assert.throws(() => makeTables([1], Math.random, badCount), /opcode tables/);
const {compileToImage} = require('../src/Vm/backend');
const {indexProtos} = require('../src/Vm/Image/encoder');
const {fieldOf, setField} = require('../src/Vm/Image/opcodes');
const {createRNG} = require('../src/Core/rng');
const {obfuscate} = require('../src/Core/obfuscate');
const luau = require('../src/Toolchain/luaucli');

// Four live prototypes. The upvalue count is deliberately not the table ID:
// confusing those adjacent logical header fields used to break nested calls.
const source = `
local a,b,c,d = 3,4,5,6
local function f(n)
  local function adjust(v) return v + a + b - c + d end
  local s = 0
  for i = 1,n do
    if i % 2 == 0 then s = s + adjust(i) else s = s - i end
  end
  return s
end
local function collect(t)
  local s = 0
  for _,v in ipairs(t) do s = s + f(v) end
  return s
end
print("rows", collect({3,4,5}))`;

function options(seed) {
  return {seed, rng: createRNG(seed), poolRng: createRNG(seed ^ 12345)};
}

function checkWords(seed, file) {
  // Relocated small functions end in jumps, so they only receive constant
  // noise. Once, keep a long root in its original layout: its final RETURN
  // makes the real post-return word path run. This case is not executed.
  const longRoot = seed === 5;
  const input = longRoot ? 'do local v=0\n' + 'v=v+v\n'.repeat(11000) + 'end\n' + source : source;
  const noNoise = compileToImage(input, {...options(seed), noise: false, decoys: false});
  const baseProtos = indexProtos(noNoise.proto).order;
  const baseWords = baseProtos.reduce((n, p) => n + p.code.length, 0);
  const previous = process.env.EAT_DUMP_BC;
  let result;
  try {
    process.env.EAT_DUMP_BC = file;
    result = compileToImage(input, {...options(seed), decoys: 2});
  } finally {
    if (previous === undefined) delete process.env.EAT_DUMP_BC;
    else process.env.EAT_DUMP_BC = previous;
  }
  const before = [];
  (function visit(p) {
    if (p.ref !== undefined) return;
    before[p.i] = p.code;
    p.child.forEach(visit);
  })(JSON.parse(fs.readFileSync(file, 'utf8')).proto);

  const {flat, count} = result.opTables;
  assert.equal(count, 4);
  assert.equal(flat.length, count * 256);
  const rows = Array.from({length: count}, (_, i) => flat.slice(i * 256, (i + 1) * 256));
  assert.equal(new Set(rows.map(row => row.join(','))).size, count);
  const aliases = Object.values(result.aliases);
  for (const row of rows) {
    assert.equal(new Set(row).size, 256);
    assert.equal(row[0], 0);
    assert(row.slice(1).every(v => Number.isInteger(v) && v > 0 && v < 256));
    for (const op of [...Object.values(result.opmap), ...aliases]) assert(row.includes(op));
  }

  const {order} = indexProtos(result.proto);
  assert.equal(before.length, order.length);
  const live = order.filter(p => !p.decoy);
  assert.deepEqual([...new Set(live.map(p => p.opTable))].sort(), [0, 1, 2, 3]);
  assert(live.some(p => p.uv.length >= 4));
  assert.equal(order.length - live.length, 2);
  if (longRoot) {
    assert(result.flow.skipped > 0);
    assert(live.reduce((n, p) => n + p.code.length, 0) > baseWords, 'post-return noise words must be exercised');
  }
  assert(live.reduce((n, p) => n + p.k.length, 0) > baseProtos.reduce((n, p) => n + p.k.length, 0));
  let words = 0, aliasWords = 0;
  order.forEach((p, i) => {
    const row = rows[p.opTable];
    assert(row, `no row for prototype ${i}`);
    assert.equal(before[i].length, p.code.length);
    p.code.forEach((word, j) => {
      const slot = fieldOf(word, 'op');
      assert(slot < 256, `prototype ${i}, instruction ${j}: slot out of bounds`);
      const decoded = row[slot];
      assert.equal(setField(word, 'op', decoded) >>> 0, before[i][j], `word ${i}:${j}`);
      if (aliases.includes(decoded)) aliasWords++;
      words++;
    });
  });
  assert(aliasWords > 0);
  assert.equal(aliasWords, result.polymorph.rewritten);
  return words;
}

// The selector schedule is reproducible per seed, balanced in each complete
// group, and does not follow one fixed preorder pattern across builds.
const schedules = new Set();
for (const seed of [0, 1, 5, 17, 91, 99, 303, 334]) {
  const selectors = () => indexProtos(compileToImage(source, {...options(seed), decoys: 2}).proto).order.map(p => p.opTable);
  const first = selectors();
  assert.deepEqual(selectors(), first, `seed ${seed}: selector schedule changed`);
  for (let i = 0; i + 4 <= first.length; i += 4) {
    assert.deepEqual(first.slice(i, i + 4).slice().sort(), [0, 1, 2, 3]);
  }
  schedules.add(first.join(','));
}
assert(schedules.size >= 4, `selector schedule lacks cross-seed variety: ${schedules.size}`);

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'eat-op-tables-'));
try {
  const ref = luau.run(source, {timeout: 30000});
  assert.equal(ref.status, 0, ref.stderr);
  assert.equal(ref.stdout.trim(), 'rows\t37');
  let words = 0, runs = 0;
  for (const seed of [5, 17, 91, 99]) {
    words += checkWords(seed, path.join(dir, 'words.json'));
    for (const compression of [false, true]) {
      const run = luau.run(obfuscate(source, {seed, compression}), {timeout: 30000});
      assert.equal(run.status, 0, `seed ${seed}, compression ${compression}: ${run.stderr}`);
      assert.equal(run.stdout, ref.stdout);
      runs++;
    }
  }
  console.log(`opcode tables: ${words} words round-tripped including aliases, decoys and noise; ${runs} nested-closure builds matched Luau`);
} finally {
  fs.rmSync(dir, {recursive: true, force: true});
}
