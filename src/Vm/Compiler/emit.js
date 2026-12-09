"use strict";

const C = require("./context");
const { BASE, iABC, iAD, fieldOf } = require("../Image/opcodes");

function newProto() {
  return { code: [], k: [], numParams: 0, isVararg: false, uv: [], child: [] };
}

function newFunc(parent, ops, boxed, dedupe, readonly) {
  return {
    proto: newProto(),
    // The opcode table this function dispatches with; the backend sets it and
    // the encoder writes the index into the prototype header.
    opTable: 0,
    parent,
    ops,
    boxed,
    readonly: readonly || (parent && parent.readonly) || new Set(),
    uvKind: [],
    dedupe: dedupe !== false,
    free: 1,
    locals: [],
    blocks: [],
    upmap: new Map(),
    kmap: new Map(),
    loops: [],
  };
}

function emit(fs, word) {
  fs.proto.code.push(word >>> 0);
  return fs.proto.code.length - 1;
}

function byteOperand(value, op, field) {
  const v = value === undefined ? 0 : value;
  if (!Number.isInteger(v) || v < 0 || v > 255) {
    throw new Error(`VM compiler: ${op} operand ${field} out of range (${v}; expected 0..255)`);
  }
  return v;
}
function opcode(fs, op) {
  const n = fs.ops[op];
  if (!Number.isInteger(n) || n < 1 || n > 255) throw new Error(`VM compiler: invalid opcode ${op}`);
  return n;
}
function emitABC(fs, op, a, b, c) {
  return emit(fs, iABC(opcode(fs, op), byteOperand(a, op, "A"), byteOperand(b, op, "B"), byteOperand(c, op, "C")));
}

function emitAD(fs, op, a, d) {
  const v = d === undefined ? 0 : d;
  if (!Number.isInteger(v) || v < -32768 || v > 32767) {
    throw new Error(`VM compiler: ${op} operand D out of range (${v}; expected -32768..32767)`);
  }
  return emit(fs, iAD(opcode(fs, op), byteOperand(a, op, "A"), v));
}

function patchD(fs, at, target) {
  const d = target - at - 1;
  if (d < -32768 || d > 32767) {
    throw new Error(
      `jump out of range (${d}, limit +/-32767): one Lua function in the payload compiles past the 24-bit instruction field - split it into smaller functions`
    );
  }
  fs.proto.code[at] = iAD(fs.ops[opName(fs, at)], 0, d) >>> 0;
}

function opName(fs, at) {
  const word = fs.proto.code[at];
  const raw = fieldOf(word, "op");
  for (const name of Object.keys(fs.ops)) if (fs.ops[name] === raw) return name;
  throw new Error("unknown opcode " + raw);
}

function patchJump(fs, at, target) {
  const word = fs.proto.code[at];
  const op = fieldOf(word, "op");
  const a = fieldOf(word, "a");
  const d = target - at - 1;
  if (d < -32768 || d > 32767) {
    throw new Error(
      `jump out of range (${d}, limit +/-32767): one Lua function in the payload compiles past the 24-bit instruction field - split it into smaller functions`
    );
  }
  fs.proto.code[at] = iAD(op, a, d) >>> 0;
}

function konst(fs, value) {
  const key = typeof value + ":" + String(value);
  if (fs.dedupe && fs.kmap.has(key)) return fs.kmap.get(key);
  const idx = fs.proto.k.length;
  if (typeof value === "number") fs.proto.k.push({ t: "number", v: value });
  else if (typeof value === "boolean") fs.proto.k.push({ t: "boolean", v: value });
  else fs.proto.k.push({ t: "string", v: String(value) });
  fs.kmap.set(key, idx);
  return idx;
}

Object.assign(C, {
  newProto,
  newFunc,
  emit,
  emitABC,
  emitAD,
  patchD,
  opName,
  patchJump,
  konst,
});
