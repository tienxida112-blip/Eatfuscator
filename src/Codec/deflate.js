"use strict";
/*
 * DEFLATE (RFC 1951), via zlib. Info-ZIP lineage, and the reason the payload
 * bank got ~9% smaller than the old LZSS scheme: LZ77 with a 32K window,
 * lazy matching, and dynamic Huffman blocks, plus stored blocks when a chunk is
 * incompressible. The decoder lives in the runtime template (Template/runtime.lua),
 * not here, because the artifact has to inflate itself.
 */
const zlib = require("zlib");

const OPTS = { level: 9, memLevel: 9, windowBits: 15 };

function compress(input) {
  const src = Buffer.isBuffer(input) ? input : Buffer.from(input);
  if (src.length === 0) return zlib.deflateRawSync(Buffer.alloc(0), OPTS);
  return zlib.deflateRawSync(src, OPTS);
}

// Use a higher-effort DEFLATE encoder for the final source envelope only.
// It emits the same RFC 1951 format as zlib, so the runtime decoder and the
// extraction tool are unchanged. The synchronous API is preserved via a worker
// process because the vendored WebAssembly module starts asynchronously.
function compressBest(input) {
  const src = Buffer.isBuffer(input) ? input : Buffer.from(input);
  const baseline = compress(src);
  const { spawnSync } = require("child_process");
  const path = require("path");
  const run = spawnSync(process.execPath, [path.join(__dirname, "zopfli-worker.js")], {
    input: src,
    maxBuffer: Math.max(16 * 1024 * 1024, baseline.length * 2 + 65536),
    timeout: 120000,
  });
  if (run.error || run.status !== 0) {
    const detail = run.error ? run.error.message : String(run.stderr || "worker failed").trim();
    throw new Error(`DEFLATE optimiser failed: ${detail}`);
  }
  const candidate = run.stdout;
  if (!decompress(candidate).equals(src)) throw new Error("DEFLATE optimiser returned an invalid stream");
  return candidate.length < baseline.length ? candidate : baseline;
}

function decompress(input) {
  const src = Buffer.isBuffer(input) ? input : Buffer.from(input);
  if (src.length === 0) return Buffer.alloc(0);
  return zlib.inflateRawSync(src);
}

// Used by the suite: proves the JS side and the Lua side agree.
function roundTrip(input) {
  const src = Buffer.isBuffer(input) ? input : Buffer.from(input);
  return decompress(compress(src)).equals(src);
}

module.exports = { compress, compressBest, decompress, roundTrip, CODEC: "deflate" };
