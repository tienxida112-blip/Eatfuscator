"use strict";
// One-shot Zstandard worker. The parent exposes a synchronous API; all emitted
// frames are round-tripped before they can be used by the generator.
(async () => {
  const {Zstd}=await import('../Vendor/zstd/index.mjs');
  const z=await Zstd.load();
  const chunks=[];
  for await (const chunk of process.stdin) chunks.push(chunk);
  const input=Buffer.concat(chunks);
  if (process.argv[2]==='decompress') {
    process.stdout.write(Buffer.from(z.decompress(input)));
  } else {
    const compressed=Buffer.from(z.compress(input, 19));
    if (!Buffer.from(z.decompress(compressed)).equals(input)) throw new Error('Zstandard round trip mismatch');
    process.stdout.write(compressed);
  }
})().catch(e=>{ console.error(e && e.stack || String(e)); process.exitCode=1; });
