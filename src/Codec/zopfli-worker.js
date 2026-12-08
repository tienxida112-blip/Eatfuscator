"use strict";
// The WASM library initialises asynchronously; this isolated worker lets the
// existing synchronous build API use it without blocking its own event loop.
const zopfli = require("../Vendor/zopfli");
const chunks = [];
process.stdin.on("data", (chunk) => chunks.push(chunk));
process.stdin.on("error", (err) => { console.error(err.message); process.exitCode = 1; });
process.stdin.on("end", () => {
  zopfli.deflate(Buffer.concat(chunks), { numiterations: 3 }, (err, output) => {
    if (err) { console.error(err.message); process.exitCode = 1; return; }
    process.stdout.write(Buffer.from(output));
  });
});
