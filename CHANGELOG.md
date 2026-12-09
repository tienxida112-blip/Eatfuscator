## 0.56.7

```diff
+ [ Improved ] Flattened transitions combine two path witnesses with a seeded odd multiplier; the verifier is still client-visible and patchable.
+ [ Improved ] VM opcode aliases now cover 49 non-branch instruction types, including comparisons, calls, closures and returns.
+ [ Improved ] Constant cipher carries a rolling checksum of prior ciphertext across four-byte blocks; it is not cryptographic authentication.
+ [ Improved ] Flow relocation emits successor jumps only when needed, removing unreachable jumps without removing real VM protection.
+ [ Added ] Tests cover cross-block ciphertext feedback, opcode alias rewrites and conditional flow relocation.
```

## 0.56.6

```diff
+ [ Changed ] Reorganized supplied tests and matching obfuscated samples into Macro and NoMacro folders, with per-folder reproducibility metadata.
+ [ Fixed ] EAT_FUNCTION validation accepts supported Luau syntax within function literals while preserving normal lowering.
+ [ Added ] Source/sample metadata verification and Luau-function macro regression tests.
+ [ Added ] The Zstandard bootstrap checks a weighted frame checksum before invoking EncodingService. This catches tested isolated changes but is not cryptographic authentication and can be bypassed by coordinated edits.
+ [ Added ] Four-seed corruption probes verify that a changed frame is rejected before the simulated service is called.
+ [ Changed ] Compressed builds require EncodingService, Zstandard, buffer and loadstring or load; there is no decompression or buffer fallback.
```

## 0.56.5

```diff
+ [ Changed ] Outer compression uses real Zstandard frames and Roblox EncodingService with buffer; only loadstring or load is allowed as a loader fallback. Unsupported hosts fail.
+ [ Added ] Local codec round trips, simulated exact-frame service tests and negative missing-service/buffer checks; native Roblox service integration is not yet verified.
+ [ Improved ] CFF rejects simultaneous active state registers; tested isolated dual-state corruption fails even with a no-op trap.
+ [ Fixed ] Opcode table creation rejects invalid byte values and invalid table counts instead of silently discarding invalid opcodes.
+ [ Improved ] Expanded each seeded opcode table to 256 slots with slot zero reserved, inspired by the supplied opcode listing; the semantics and runtime are Eatfuscator's own.
+ [ Improved ] Flattened-loader transitions depend on two interdependent seeded path witnesses, both checked before blocks and on termination.
+ [ Added ] Opcode-table round trips and targeted corruption controls for the second CFF witness.
+ [ Improved ] Flattened loader termination verifies the completed path witness; early-exit edits fail closed in tested cases.
+ [ Improved ] Each forged VM word now uses a shuffled six-to-eight-step reconstruction recipe, with seeded rotate-then-add and add-then-rotate instructions in addition to multiplication and other transforms.
+ [ Improved ] Opcode aliases now cover 31 non-branch instruction types, increasing variation while preserving operand semantics.
+ [ Added ] Independent forge round-trip tests across 100 seeded layouts and 120 malformed-stream checks, including both new instructions.
+ [ Improved ] Flattened loader transitions now depend on a per-build rolling path witness, and invalid states fail closed even when the optional trap is neutralized.
+ [ Improved ] VM branch sealing incorporates instruction-page and prototype-region domains with dependent key lookups.
+ [ Improved ] Constant encryption feeds ciphertext across four-byte blocks; key material and decoders remain client-visible, so this does not make secrets safe against runtime inspection.
+ [ Added ] Cross-block cipher tests, CFF transition-corruption controls and multi-seed VM regression coverage.
+ [ Improved ] VM opcode-table selection now checks the selected row against a separate prototype selector, catching isolated whole-row substitution before dispatch. Coordinated edits to both values can bypass this client-side check.
+ [ Changed ] Moved small regression fixtures to `tools/fixtures`; the `Test` directory contains standalone source files of at least 10 KiB.
+ [ Changed ] Opcode-table consistency tags include their row, detecting tested cross-row entry substitutions as well as isolated and missing entries.
+ [ Changed ] The extraction tool recognizes both bootstrap layouts.
- [ Removed ] Explicit paired swap detours used to lengthen some forge recipes; the longer recipes now contain active transforms.
```

- **Note:** Table tags and their row metadata are client-visible consistency checks, not cryptographic authentication. Coordinated changes to the row and selector remain possible.
- **Note:** The inner VM image continues to use DEFLATE; the outer Zstandard envelope is packaging, not protection.

## 0.56.3

```diff
+ [ Added ] Seeded opcode tables, shuffled prototype selection, and opcode-table consistency checks.
+ [ Added ] Branch-offset sealing, opcode-alias checks, and resident-instruction integrity checks.
+ [ Added ] Regression coverage for VM behavior, malformed images, compression, CLI validation, and host checks.
+ [ Added ] Compressed and uncompressed VM samples.
+ [ Changed ] All obfuscated output uses the VM. Compression remains enabled by default and can be disabled with `--no-compress`.
+ [ Changed ] Higher-effort DEFLATE compression with a zlib size fallback; the existing runtime format is unchanged.
+ [ Changed ] Forge instruction encoding and resident integrity calculations reduce output size and redundant work.
+ [ Changed ] Dispatch rewriting validates branch keys and preserves operand setup.
+ [ Fixed ] Assignment evaluation order and numeric-literal parsing in supported cases.
+ [ Fixed ] Guard return handling for function-specific opcode tables.
+ [ Fixed ] Missing Roblox test shim now fails explicitly; malformed CLI arguments are rejected.
- [ Removed ] Artificial output padding and the virtualization toggle and source-only fallback.
```

- **Note:** Compression is packaging, not a protection layer. Client-side checks can be traced or bypassed by coordinated modification.
- **Note:** Nested virtualization is experimental, programmatic-only, and can be very slow. The default uses one VM layer.

## 0.56.0

```diff
+ [ Added ] Virtualization and compression switches, both enabled by default
+ [ Added ] Independent compressed and uncompressed non-VM modes
+ [ Added ] Multi-seed tests for all four setting combinations
- [ Removed ] Environment-based virtualization switch
```

- **Note:** Non-VM output is lowered and minified rather than virtualized; compression is extractable packaging. The unsupported `EAT_NO_VIRTUALIZATION` name remains rejected as an unknown macro.

## 0.55.0

```diff
+ [ Added ] Seeded polymorphic opcode aliases for selected VM instructions
+ [ Added ] Alias collision, layout, operand and deterministic-replay tests
+ [ Changed ] Reserve alias opcodes when selecting decoy handlers
```

- **Note:** Aliases diversify bytecode but are normalized at runtime and do not prevent tracing. The compressed stage remains extractable.

## 0.54.0

```diff
+ [ Added ] Extended list-tail VM instruction for larger constructors
+ [ Added ] Independent entry-instruction pin and coordinated bypass regression controls
+ [ Improved ] Resident instruction re-sealing avoids a second cipher operation per dispatch
+ [ Fixed ] Multivalue table tails after 255 list entries
```

- **Note:** The entry pin and epoch are client-visible; coordinated patching can bypass them. Table-tail offsets above 32,767 remain unsupported.

## 0.53.0

```diff
+ [ Added ] Independent compiler instruction and control-flow verification before and after relocation
+ [ Added ] Fail-closed instruction operand and local-register bounds checks
+ [ Added ] Multi-layout malformed-instruction and large-table regression tests
+ [ Fixed ] Named table keys beyond the byte-sized constant index
+ [ Fixed ] Reject unrepresentable table multivalue offsets instead of silently wrapping
```

- **Note:** The verifier is a build-time correctness check, not runtime authentication. Table constructors with a multivalue tail after more than 255 list entries currently produce an explicit build error.

## 0.52.0

```diff
+ [ Added ] Seeded AST diversification before VM compilation
+ [ Added ] Integer decomposition, byte-preserving string splitting, and selected if/else inversion
+ [ Added ] AST semantic and deterministic replay regression tests
+ [ Changed ] Increase protected-fixture test timeout to account for VM re-sealing overhead
```

- **Note:** AST diversification changes compiled structure but does not prevent runtime tracing. The longer test timeout does not improve execution speed.

## 0.51.7

```diff
+ [ Added ] Method-table wrapper around the compressed bootstrap
+ [ Added ] Per-instruction resident re-sealing and epoch-bound integrity checks
+ [ Added ] Stale replay, recursion, coroutine and periodic guard regression tests
```

- **Note:** Re-sealing adds runtime work and does not prevent coordinated tracing or patching.

## 0.51.6

```diff
+ [ Added ] Seeded behavioral checks for binary strings, raw tables, protected calls and table cloning/freezing
+ [ Added ] Regression tests for modeled builtin replacements and missing optional APIs
```

- **Note:** Behavioral checks cannot establish trust in a client-controlled environment or prevent coordinated bypasses.

## 0.51.5

```diff
+ [ Added ] Encrypted analysis decoy and seeded marker in an unreachable VM prototype
+ [ Added ] Decoy and global shadow regression tests
+ [ Fixed ] Nil assignments no longer fall back to host globals
+ [ Fixed ] Retry deterministic flattening partitions when the hoist budget is exceeded
```

- **Note:** The decoy is not secret and cannot prevent tracing or compel analysis tools.

## 0.51.4

```diff
+ [ Fixed ] EAT_OBFUSCATED reads evaluate to true in protected scripts
+ [ Fixed ] Preserve else and elseif branches after macro shim removal
+ [ Fixed ] Expand macros and the flag inside macro-generated expressions
+ [ Added ] Macro flag regression coverage
```

## 0.51.3

```diff
+ [ Added ] VM image bounds, tag, prototype and reference checks
+ [ Added ] Strict forge instruction ordering and multiplier checks
+ [ Added ] Malformed-image and forge regression tests
+ [ Added ] Build-time validation for instruction words and constants
+ [ Added ] Lower compression target for smaller generated scripts
- [ Removed ] Acceptance of malformed forge instruction sequences
```

## 0.51.2

- **Note:** Replace the VM instruction stream's linear checksum and simple chaining with position- and prototype-bound keyed rolling permutations. Add cancellation and chain propagation tests. The verifier and keys still ship with the client, so these checks do not prevent coordinated modification or runtime tracing.

## 0.51.1

- **Note:** Diversify VM operand masks with two keyed lookups and high-order instruction and prototype domains. Check resident encrypted constants before lazy decoding, and fail the build if template names cannot be reserved safely. These checks detect uncoordinated edits, not coordinated runtime patches or tracing.

## 0.51.0

- **Note:** Use MIT project license metadata. Harden resident-word checks and chain encrypted constant bytes using per-build and per-constant parameters, reject VM-image fields that would otherwise truncate, and reject malformed CLI arguments. Debug API checks continue after optional source lookup errors. Client-side keys and runtime values remain observable.

## 0.50.0

- **Note:** Separate the profiling and memory-category checks so a failing profiler does not suppress the memory checks. Keep optional debug probes isolated for compatibility.

## 0.49.0

- **Note:** Added optional debug profiling and memory-category checks. Profiling calls are balanced and category changes are isolated in a temporary coroutine. Missing APIs and probe errors remain compatible, and transparent hooks can still pass.

## 0.48.0

- **Note:** Fail closed on unknown VM opcodes instead of spinning, even if the optional trap is neutralized. Missing one optional builtin no longer disables the other builtin checks. Missing APIs, coordinated patches and transparent hooks can still evade checks; client-side protection does not prevent runtime observation.

## 0.47.0

- **Note:** Add an affine-partitioned dispatch family with shuffled partitions and per-group search trees. Fix sparse bucket routing and prevent mismatched inverted leaves from executing handlers. Dispatch diversity changes structure, not the basic VM semantics; runtime tracing and constant observation remain possible.

## 0.46.0

- **Note:** Check native builtin identities, raw length, byte swap, numeric edge cases, iteration callbacks and coroutine call frames at startup. Also check two Ray distances, RunService state and detached Instance lifecycle where available. These are runtime probes, not proof of an untampered host: missing optional APIs, coordinated patches and transparent instrumentation can bypass them.

## 0.45.0

- **Note:** Add startup cross-checks for seeded Random, vector and dimension constructors, MouseBehavior lookup and Ray distance. They detect certain inconsistent emulators, not transparent wrappers. Missing APIs and exceptions are tolerated for host compatibility, and coordinated edits can bypass the checks.

## 0.44.0

- **Note:** Cache the resident instruction schedule per prototype instead of rebuilding it on every function call. Instruction decoding and integrity checks still run; this helps call-heavy code more than tight loops. The cached schedule is client state and can be modified by an observer controlling the runtime.

## 0.43.0

- **Note:** Flattened loader blocks now verify the expected path prefix before running each block, with a fail-closed path even when the optional trap returns. VM resident word tags now mix a per-position schedule value instead of being a simple sum. Both checks can be bypassed by coordinated edits; they are not authentication against someone who controls the client. Client tracing remains possible.

## 0.42.0

- **Note:** Reduced the flattened loader's hoist budget from 185 to 165 and retained retries with smaller block counts. This leaves more register headroom for compilers that allocate differently from the vendored Luau compiler. The reported 0.41.0 loader failed to compile in the reporting executor with the 200-register limit; a new seed-5 artifact compiled and ran there. Twenty seeds built locally. Different executor/compiler versions and all possible seeds have not been tested.
- **Note:** This fixes the reported execution failure, not the Nebfuscator logging bypass.

## 0.41.0

- **Note:** The VM snapshots selected core environment functions and checks for changes at entry, global reads and periodic guards. This catches a narrow post-initialization replacement, but does not detect hooks already installed when the snapshot is made, transparent proxies, or coordinated changes to both the hook and snapshot. It can also reject a legitimate change to those functions while the VM runs.
- **Note:** The reported Nebfuscator output includes both host-probe activity and the actual print call. No Nebfuscator binary or matching source was supplied for a repeatable reproduction; no claim is made that this change blocks it. The host matrix's transparent-logger control still runs, as intended for that compatibility profile.
- **Note:** In local tests, eight post-snapshot hook mutations were stopped; all eight coordinated snapshot changes bypassed the check. The full suite passed 1,233 checks, and the host matrix passed 28/28. A 20-mutation tamper run scored 18/19 caught, with one inert hex edit and no silently changed output.

## 0.40.0

- **Note:** The VM re-encodes decoded instruction fields and checks them against the fetched word before dispatch. A private fake-environment metatable canary checks its own lookup path without altering payload globals. Both checks are patchable, and the canary does not prove the absence of a logger. In eight seeds, isolated opcode, operand and fake-environment substitutions were stopped; a coordinated edit to both the decoded field and comparison value bypassed the dispatch check.
- **Note:** A freshly generated Hello World artifact ran in the reporting executor. The full suite passed 1,233 checks; the local host matrix passed 28/28 profiles, and 19/19 scored tamper mutations were caught, with zero inert and zero silently changed. These tests do not establish resistance to the linked loggers or measure deobfuscation time. The dispatch check adds work to each instruction.

## 0.39.0

- **Note:** Instruction operands are now masked per prototype and position, with each mask bound to a preceding field. The resident instruction digest covers the masked representation, and operands are recovered immediately before dispatch. This complicates static interpretation of the cached instruction stream; it does not prevent tracing, inspection, or patching while the code runs. No deobfuscation resistance time has been measured for this change. The old opcode-only decoder recovered 0 of 5,760 tested full words; a decoder updated for the new masks can recover them. A freshly generated Hello World artifact ran in the reporting executor. The full local suite passed 1,233 checks, the simulated host matrix passed 28/28 profiles, and 19/19 scored tamper cases were caught (zero inert or silently changed).

## 0.38.1

- **Note:** Fixed the host gate treating Roblox `Enum` and `Enum.PartType` as tables. The gate now accepts Roblox's `Enums` and `Enum` types, while retaining support for the existing table-based test hosts. A diagnostic copy of the originally reported artifact ran successfully in the reporting executor with this correction. The fix is in the generator; regenerate old artifacts to pick it up.

## 0.38.0

- **Note:** The VM checks each sealed resident instruction against a position- and prototype-bound tag before dispatch. A guard failure now stops before the current instruction executes, and leaves the VM in a failed state even if a payload catches the error. Previously an already-decoded instruction could run after a periodic guard failed.
- **Note:** The load-time instruction digest now uses 32 bits instead of 24. The earlier calculation ignored changes confined to the high byte of an instruction word. The new calculation detected 24,576 tested single-bit edits, with JS/Luau parity on 24 streams. It is still a checksum, not cryptographic authentication.
- **Note:** The resident-guard tests cover ten seeds and include a coordinated modification of both a word and its tag: that bypass succeeds, showing the limit of a check shipped alongside the code. Six nested-frame tests and positive controls cover caught failures. Client-side code can still be observed or patched; these changes add runtime overhead.
- **Note:** Locally, 1,233 structural checks, 45/45 padded behavior cases across five seeds, and 28/28 host profiles passed. A 40-run tamper exercise caught 32/32 scored edits, with none inert or silently changed. The simulated rich client returned in 770 ms. Real Roblox and Termux were not tested.

## 0.37.0

- **Note:** The host checks deliberately exercise protected errors. A logging environment can record failures such as a numeric error marker, a non-function call, an assertion, and a read-only property assignment even when the payload succeeds. Six simulated logger runs reproduced those messages and still executed the payload. This does not establish what happened in every actual environment.
- **Note:** The read-only property check now uses a disposable unparented Part rather than attempting to write `game.ClassName`. The VM forge now checks its headers, token budget, stack state and operands before executing a malformed stream. This limits bad streams; it does not prevent a modified runtime from being patched or traced.
- **Note:** Locally, 1,233 structural checks, 45/45 padded behavior cases across five seeds, 28/28 host profiles and 60 malformed-forge cases passed. The 40-run tamper exercise caught 32/32 edits, with none inert or silently changed. A simulated rich client ran in 1,056 ms. Real Roblox and Termux were not tested.

## 0.36.0

- **Note:** Renamed the number macro to `EAT_NUMBER`; the old `EAT_NUM` spelling is no longer accepted. Numbers are converted to round-tripping text and stored through the same VM string-constant cipher used by `EAT_STRING`, then parsed at runtime. Without the VM, that text is not encrypted. Neither decoder is secret storage.
- **Note:** Resident VM instructions are now interleaved over four key-dependent shards; the fetch and integrity paths resolve the original logical instruction position. Some forge recipes also perform reversible detours. Both can be simplified or traced by someone controlling the runtime; padding is still just padding.
- **Note:** Tests: 1,233 structural checks passed; 18/18 padded behavior cases across two seeds, 28/28 host profiles, and 7,998 shard cases passed. A 40-run tamper exercise caught 31/32 edits; one digit edit was inert and none silently changed output. Ten samples from different randomly selected inputs all matched their original output; their artifacts were 102,783–105,580 bytes and each extracted loader exceeded 1 MiB. The SHA workload needed a longer test timeout, so expect substantial runtime cost. Real Roblox and Termux were not tested.

## 0.35.0

- **Note:** `EAT_NUM` (also available as `EAT_NUMBER`) encodes the round-tripping decimal representation into keyed bytes and reconstructs it at runtime. The decoder and key ship with the script; this is not secure secret storage. Added a runnable macro example to the README and a root `macro.md` reference.
- **Note:** Flattened the test corpus, cleaned up the project, and retained host and tamper regression tests with their fixtures under `tools`. Added randomized samples from distinct test inputs.

## 0.34.0

- **Note:** VM code uses shuffled variable-length blocks and a per-build randomized image forge. The outer compression layer can still be extracted. Runtime observation and patching remain possible.
