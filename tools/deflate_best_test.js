"use strict";
const assert = require("assert");
const crypto = require("crypto");
const codec = require("../src/Codec/deflate");
const cases = [Buffer.alloc(0), Buffer.from("a"), Buffer.from("abcd".repeat(16000)), crypto.randomBytes(16384), Buffer.from(Array.from({length: 256}, (_, i) => i))];
for (const input of cases) {
  const baseline = codec.compress(input);
  const improved = codec.compressBest(input);
  assert(codec.decompress(improved).equals(input), "optimized DEFLATE must round-trip");
  assert(improved.length <= baseline.length, "selection must not be larger than zlib");
  assert(improved.equals(codec.compressBest(input)), "compressed stream must be deterministic");
}
console.log("DEFLATE optimizer: empty, tiny, repetitive, random and binary inputs round-trip deterministically and never exceed zlib");
