"use strict";

const luaparse = require("../../Vendor/luaparse");
const { BASE } = require("../Image/opcodes");

const C = require("./context");
require("./capture");
require("./emit");
require("./scope");
require("./expr");
require("./closure");
require("./stat");

// Normalize Lua's shorthand call forms before capture and multivalue analysis.
function normalizeCalls(node) {
  if (!node || typeof node !== "object") return;
  if (Array.isArray(node)) { for (const value of node) normalizeCalls(value); return; }
  if (node.type === "StringCallExpression") {
    node.type = "CallExpression";
    node.arguments = [node.argument];
    delete node.argument;
  } else if (node.type === "TableCallExpression") {
    node.type = "CallExpression";
    node.arguments = [node.arguments];
  }
  for (const key of Object.keys(node)) if (node[key] && typeof node[key] === "object") normalizeCalls(node[key]);
}

function compile(text, options = {}) {
  const ops = options.ops || BASE;
  const ast = luaparse.parse(text, {
    luaVersion: "5.1",
    comments: false,
    locations: false,
    ranges: false,
    encodingMode: "pseudo-latin1",
  });

  normalizeCalls(ast);
  if (options.astRng) require("./ast").diversify(ast, options.astRng);
  const readonly = C.findReadonly(ast);
  const captured = C.findCaptured(ast);
  const boxed = new Set([...captured].filter((name) => !readonly.has(name)));
  const fs = C.newFunc(null, ops, boxed, options.dedupe !== false, readonly);
  // Opcode tables: when the backend supplies a table list, the root function
  // takes the last table and every nested function takes the next table in
  // creation order. Assigning the root last means all children - including the
  // ones nested inside other children - received their index before the root
  // did, so a CLOSURE instruction never refers to a function whose index was
  // not set yet.
  if (Array.isArray(options.opTables) && options.opTables.length) {
    const count = options.opTables.length;
    let next = 0;
    fs.pickOpTable = () => {
      const idx = next % Math.max(1, count - 1);
      next += 1;
      return idx;
    };
    fs.opTable = count - 1;
    fs.proto.opTable = count - 1;
  }
  fs.proto.isVararg = true;
  C.enterBlock(fs);
  C.compileBlock(ast.body, fs);
  C.leaveBlock(fs);
  C.emitABC(fs, "RETURN", 1, 1, 0);
  return fs.proto;
}

module.exports = { compile, OP: BASE, findCaptured: C.findCaptured, findReadonly: C.findReadonly };
