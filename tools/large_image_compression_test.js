"use strict";
const assert = require("assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { obfuscate } = require("../src/Core/obfuscate");
const luau = require("../src/Toolchain/luaucli");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "eat-large-image-"));
const previous = process.env.EAT_DUMP_IMAGE;
try {
  const source = 'local n=0\n' + Array.from({length: 1800}, (_, i) => `n=n+${i % 7 + 1}\n`).join('') + 'print("large",n)\n';
  const ref = luau.run(source, {timeout: 30000});
  assert.strictEqual(ref.status, 0, ref.stderr);
  for (const compression of [false, true]) {
    process.env.EAT_DUMP_IMAGE = path.join(tmp, 'image.bin');
    const output = obfuscate(source, { seed: 5, compression });
    const imageSize = fs.statSync(process.env.EAT_DUMP_IMAGE).size;
    assert(imageSize >= 65536, `image too small for optimized path: ${imageSize}`);
    const run = luau.run(output, {timeout: 60000});
    assert.strictEqual(run.status, 0, run.stderr);
    assert.strictEqual(run.stdout, ref.stdout);
    console.log(`large image: compressed=${compression}, image=${imageSize}, artifact=${Buffer.byteLength(output)}, stdout matched`);
  }
} finally {
  if (previous === undefined) delete process.env.EAT_DUMP_IMAGE; else process.env.EAT_DUMP_IMAGE = previous;
  fs.rmSync(tmp, {recursive:true, force:true});
}
