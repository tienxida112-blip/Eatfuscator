<div align="center">

<img src="https://raw.githubusercontent.com/tienxida112-blip/Eatfuscator/refs/heads/main/Background.png" alt="Eatfuscator Banner" width="100%">

<br>

[![Stars](https://img.shields.io/github/stars/tienxida112-blip/Eatfuscator?style=flat-square&logo=sparkles&logoColor=white&color=0d1117&labelColor=161b22&label=STARS)](https://github.com/tienxida112-blip/Eatfuscator/stargazers)
[![Forks](https://img.shields.io/github/forks/tienxida112-blip/Eatfuscator?style=flat-square&logo=git&logoColor=white&color=0d1117&labelColor=161b22&label=FORKS)](https://github.com/tienxida112-blip/Eatfuscator/network/members)
[![Release](https://img.shields.io/github/v/release/tienxida112-blip/Eatfuscator?style=flat-square&logo=dropbox&logoColor=white&color=0d1117&labelColor=161b22&label=RELEASE)](https://github.com/tienxida112-blip/Eatfuscator/releases)

[![License MIT](https://img.shields.io/badge/MIT_LICENSE-0d1117?style=flat-square&logo=opensourceinitiative&logoColor=white)](https://github.com/tienxida112-blip/Eatfuscator/blob/main/LICENSE.txt)
[![Lua Obfuscator](https://img.shields.io/badge/LUA_OBFUSCATOR-0d1117?style=flat-square&logo=lua&logoColor=38bdf8)](https://github.com/tienxida112-blip/Eatfuscator)
[![Luau Obfuscator](https://img.shields.io/badge/LUAU_OBFUSCATOR-0d1117?style=flat-square&logo=roblox&logoColor=white)](https://www.roblox.com)

# Eatfuscator

**Lua / Luau source protection.**

Eatfuscator turns source into a custom bytecode VM, then wraps and compresses the loader.  
It has host checks and anti-tamper checks, but it's still obfuscation, not a lock.  
Don't put secrets in code you ship.

</div>

## Pipeline

```text
  Lua / Luau source
          |
          v
  +-------------------------+
  | Macros, Luau lowering   |
  +------------+------------+
               |
               v
  +-------------------------+
  | Compile to VM words     |
  | Relocate + seal image   |
  +------------+------------+
               |
               v
  +-------------------------+
  | VM + host checks        |
  | Flatten loader flow     |
  +------------+------------+
               |
               v
  +-------------------------+
  | Compress and wrap       |
  +------------+------------+
               |
               v
         Output script
```

VM instructions are split into shuffled variable-length blocks connected by jumps. Live branch offsets are additionally sealed to the image key, prototype, instruction position and register operand, then decoded immediately before dispatch. The image forge uses per-build opcodes and a shuffled six-to-eight-step recipe for each word, combining multiplication, byte rotation and keyed additions in both orders. These are executed transforms, not size padding; the loader must run them to reconstruct the words. Cached words are split across four keyed shards, checked before dispatch, and stay sealed until they run. Large prototypes that cannot fit signed jump offsets keep their original block layout. These layers make a straight table dump less useful; a determined observer can still capture the decoder or trace execution. CPU-heavy scripts can slow down a lot. Branch seals incorporate instruction-page and prototype-region domains. Encrypted constants use ciphertext feedback between four-byte blocks; their keys and plaintext are still observable at runtime, so they are not secret storage. The flattened loader derives transitions from a seeded rolling path witness and fails closed on invalid states; coordinated client-side edits can bypass these checks.

Each build has four distinct 96-slot opcode tables. An instruction stores a slot number; its function’s header selects the table that translates that slot to a handler or an opcode alias. Selection uses a seed-shuffled, balanced schedule rather than a fixed preorder cycle, so the same slot can mean different things in two functions. Slot entries carry row-, slot- and value-bound consistency tags checked before dispatch; tested whole-row and cross-row entry substitutions, isolated table edits and missing entries are rejected, including inside a caught child call. The interpreter and tags remain visible at runtime, and coordinated edits to the selected row and its expected selector can bypass this check. Run `npm run test:opcode-tables` and `npm run test:opcode-table-guard` for the round-trip, nested execution and bypass-control tests.

Forge ADD and rotation/add operands are derived from a per-prototype pair, word position and recipe step instead of storing an independent random immediate for each operation. This reduces output size while retaining the executed transforms; the values are correlated and reproducible from the runtime, so this is a size tradeoff, not stronger encryption. Opcode aliases cover 31 non-branch instruction types; they are normalized before dispatch and remain traceable. Run `npm run test:forge` and `npm run test:forge-guard` for round-trip and malformed-stream coverage.

## Usage

Requires Node.js. From the project directory:

```sh
npm install
node cli.js script.lua out.lua --setting seed:42
```

The output path is optional. All obfuscated builds use the VM. Compression is enabled by default; disable it with:

```sh
node cli.js script.lua out.lua --no-compress --setting seed:42
```

Compression only packages the result and can be extracted; it is not a protection layer. The final envelope uses a higher-effort Zopfli DEFLATE encoder, with a normal zlib stream selected if smaller. The runtime still uses the same DEFLATE decoder. When Luau buffer functions are available, the outer bootstrap assembles packed bytes in a buffer; it falls back to a table if the API is absent, incomplete, or allocation fails. EncodingService is not required. This increases build time, not runtime protection, and cannot compress away high-entropy encrypted data. Compressed output requires `loadstring` support; uncompressed output does not use the compression bootstrap. Artificial size padding is not used, so small programs remain much smaller than 500 KB. The same input, seed and settings give the same output with the same compiler and environment. Omit the seed for a random one; the CLI prints it.

Large VM images (at least 64 KiB before compression) also use the higher-effort encoder before the existing image transformation, whether or not the outer envelope is compressed. This changes neither the decoder nor the protection scheme, and adds build time for large programs. The vendored Zopfli WebAssembly encoder and its base64 helper retain their respective Apache-2.0 and MIT licenses in `src/Vendor/zopfli/`. Run `npm run test:deflate-best` and `npm run test:large-image-compression` for compressor and runtime checks.

On Termux, use a `luau-compile` binary built for your device and make sure it is on `PATH`. The bundled binary may not run on Android. If no compiler is found, the CLI warns that the loader was not compile-checked.

The default output targets a Roblox-shaped Luau environment. The compressed loader needs runtime compilation support, so check your host before using it; don't assume it works on every Roblox client. A fake host can be rejected, though rejection isn't guaranteed to be silent. The host checks deliberately catch some errors; an environment logger can show them even when execution succeeds. The host verdict also feeds the VM decoding key, so disabling the error handler alone is not enough in the tested bypass. A patched runtime can still trace output.

`EAT_NO_VIRTUALIZATION` is not a supported macro; unknown `EAT_` names are rejected.

## Extract the loader

The outer compression is just packaging. To inspect the generated loader without running it:

```sh
node tools/extract_stage.js out.lua loader.lua
```

This extracts the current bootstrap format, not your original source or the VM bytecode. The tool limits the expanded loader to 64 MiB.

The VM compiler rejects unrepresentable operands. A table constructor with a multivalue tail after more than 32,767 list entries must be split into smaller operations.

## Macros

Macros use the reserved `EAT_` prefix. Add shims in an `if not EAT_OBFUSCATED then ... end` block to run the source without obfuscating it; the build removes that block. Unknown macro names are errors.

Full example (also in [tools/fixtures/bench/macros.lua](tools/fixtures/bench/macros.lua)):

```lua
if not EAT_OBFUSCATED then
  function EAT_STRING(s) return s end
  function EAT_NUMBER(n) return n end
  function EAT_FUNCTION(f) return f end
  function EAT_ASSUME(value, expected) return expected end
  function EAT_OPAQUE(cond) return cond end
  function EAT_SECRET(s, expression, expected) return s end
  function EAT_RAGEBAIT() print("nope") while true do end end
end

local banner = EAT_STRING("hello from macros")
local rounds = EAT_NUMBER(1200)
local add = EAT_FUNCTION(function(a, b) return a + b end)
local slot = 7
local width = EAT_ASSUME(slot, 7)
local secret = EAT_SECRET("bound to slot", slot, 7)
if EAT_OPAQUE(true) then
  print(banner, rounds, add(2, width), secret)
end
if EAT_OPAQUE(false) then EAT_RAGEBAIT() end
```

See [macro.md](macro.md) for all macros. `EAT_SECRET` isn't a safe place for passwords or keys.

## Samples

`Samples/Compressed/` and `Samples/Uncompressed/` each contain ten verified VM builds from the same ten randomly selected test files. Inputs, seeds and settings are recorded in `Samples/manifest.json`. Run `npm run samples` to pick and verify a new set.

## Tests

```sh
npm test
npm run test:flow
npm run test:forge
npm run test:forge-guard
npm run test:resident-guard
npm run test:instruction-digest
npm run test:probes
npm run test:num
npm run test:shard
npm run test:compileguard
npm run test:trap-bypass
npm run test:opcode-mask
npm run test:extract-stage
npm run verify
npm run hosts
npm run tamper -- --runs 40
```

The suite and verification tools use the production generator. The included Luau binaries are used by the test tools. Results on a simulated host don't prove compatibility with every Roblox environment.

## License

[MIT License](LICENSE.txt).

Standalone inputs in `Test/` are at least 10 KiB. Smaller regression fixtures are kept under `tools/fixtures/` and remain part of the test suite.
