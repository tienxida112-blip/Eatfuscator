#!/usr/bin/env node
"use strict";
// Compare lossless codec sizes on the exact same bytes. This benchmark does not
// imply that the produced formats can be decoded inside the Roblox runtime.
const fs = require("fs");
const zlib = require("zlib");
const {compressBest} = require("../src/Codec/deflate");
const filename = process.argv[2];
if (!filename || process.argv.length !== 3) {
  console.error("usage: node tools/compression_benchmark.js <input-file>");
  process.exit(2);
}
const source = fs.readFileSync(filename);
const codecs = [
  ["DEFLATE (zlib)", () => zlib.deflateRawSync(source,{level:9,memLevel:9}), zlib.inflateRawSync],
  ["DEFLATE (Zopfli)", () => compressBest(source), zlib.inflateRawSync],
  ["gzip", () => zlib.gzipSync(source,{level:9,memLevel:9}), zlib.gunzipSync],
  ["Brotli 11 (comparison only)", () => zlib.brotliCompressSync(source,{params:{[zlib.constants.BROTLI_PARAM_QUALITY]:11}}), zlib.brotliDecompressSync],
];
console.log(`Input: ${source.length} bytes`);
for (const [name, encode, decode] of codecs) {
  const t=process.hrtime.bigint();
  const out=encode();
  const ms=Number(process.hrtime.bigint()-t)/1e6;
  if (!decode(out).equals(source)) throw new Error(`${name}: incorrect round trip`);
  console.log(`${name}: ${out.length} bytes; ${ms.toFixed(1)} ms; round-trip OK`);
}
