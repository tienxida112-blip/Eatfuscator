"use strict";

const C = require("./context");
const { MARK_CONTINUE } = require("../../Parser/Luau");

function compileBlock(stmts, fs) {
  for (const s of stmts) compileStat(s, fs);
}

function compileStat(node, fs) {
  switch (node.type) {
    case "LocalStatement":
      localStat(node, fs);
      break;
    case "AssignmentStatement":
      assignStat(node, fs);
      break;
    case "CallStatement": {
      const expr = node.expression;
      const isContinue = expr.type === "CallExpression" &&
        expr.base.type === "Identifier" && expr.base.name === MARK_CONTINUE &&
        expr.arguments.length === 0;
      if (isContinue) {
        if (!fs.loops.length) throw new Error("continue outside loop");
        fs.loops[fs.loops.length - 1].cont.push(C.emitAD(fs, "JMP", 0, 0));
        break;
      }
      C.callInto(fs, expr, fs.free, 1);
      break;
    }
    case "IfStatement":
      ifStat(node, fs);
      break;
    case "WhileStatement":
      whileStat(node, fs);
      break;
    case "RepeatStatement":
      repeatStat(node, fs);
      break;
    case "DoStatement":
      C.enterBlock(fs);
      compileBlock(node.body, fs);
      C.leaveBlock(fs);
      break;
    case "ForNumericStatement":
      forNumeric(node, fs);
      break;
    case "ForGenericStatement":
      forGeneric(node, fs);
      break;
    case "FunctionDeclaration":
      funcDecl(node, fs);
      break;
    case "ReturnStatement":
      returnStat(node, fs);
      break;
    case "BreakStatement": {
      if (!fs.loops.length) throw new Error("break outside loop");
      fs.loops[fs.loops.length - 1].breaks.push(C.emitAD(fs, "JMP", 0, 0));
      break;
    }
    case "EmptyStatement":
      break;
    default:
      throw new Error("unsupported statement " + node.type);
  }
}

// Evaluate every initializer in order, including discarded expressions. Only
// the last unparenthesized call or vararg expands into remaining destinations.
function evalAssignmentValues(fs, init, count, base, onValue) {
  fs.free = base + Math.max(count, init.length);
  let filled = 0;
  for (let i = 0; i < init.length; i++) {
    const expr = init[i];
    const slot = base + i;
    const remaining = Math.max(0, count - i);
    if (i === init.length - 1 && C.lastIsMulti(expr)) {
      if (expr.type === "VarargLiteral") {
        if (remaining) C.emitABC(fs, "VARARG", slot, remaining + 1, 0);
      } else C.callInto(fs, expr, slot, remaining + 1);
      filled = count;
    } else {
      C.exp2reg(fs, expr, slot);
      if (i < count) {
        filled = i + 1;
        if (onValue) onValue(i, slot);
      }
    }
  }
  for (let i = filled; i < count; i++) C.emitAD(fs, "LOADNIL", base + i, 0);
}

function localStat(node, fs) {
  const names = node.variables;
  const init = node.init;
  if (!init.length) {
    for (const v of names) {
      const reg = fs.free++;
      C.emitAD(fs, "LOADNIL", reg, 0);
      C.declareLocal(fs, v.name, reg, fs.boxed.has(v.name));
      if (fs.boxed.has(v.name)) C.emitABC(fs, "BOX", reg, 0, 0);
    }
    return;
  }

  const base = fs.free;
  evalAssignmentValues(fs, init, names.length, base);
  for (let i = 0; i < names.length; i++) {
    const reg = base + i;
    C.declareLocal(fs, names[i].name, reg, fs.boxed.has(names[i].name));
    if (fs.boxed.has(names[i].name)) C.emitABC(fs, "BOX", reg, 0, 0);
  }
  fs.free = base + names.length;
}

function assignTarget(fs, target, valueReg) {
  if (target.type === "Identifier") {
    const loc = C.findLocal(fs, target.name);
    if (loc) {
      if (loc.boxed) C.emitABC(fs, "BOXSET", loc.reg, valueReg, 0);
      else C.emitABC(fs, "MOVE", loc.reg, valueReg, 0);
      return;
    }
    const up = C.resolveUpval(fs, target.name);
    if (up >= 0) {
      C.emitABC(fs, "SETUPVAL", valueReg, up, 0);
      return;
    }
    C.emitAD(fs, "SETGLOBAL", valueReg, C.konst(fs, target.name));
    return;
  }
  if (target.type === "IndexExpression") {
    const obj = fs.free++;
    C.exp2reg(fs, target.base, obj);
    const k = C.constIndexOf(fs, target.index);
    if (k >= 0) {
      C.emitABC(fs, "SETTABLEC", obj, valueReg, k);
      fs.free -= 1;
      return;
    }
    const key = fs.free++;
    C.exp2reg(fs, target.index, key);
    C.emitABC(fs, "SETTABLE", obj, key, valueReg);
    fs.free -= 2;
    return;
  }
  if (target.type === "MemberExpression") {
    const obj = fs.free++;
    C.exp2reg(fs, target.base, obj);
    const k = C.konst(fs, target.identifier.name);
    if (k < 256) {
      C.emitABC(fs, "SETTABLEC", obj, valueReg, k);
      fs.free -= 1;
      return;
    }
    const key = fs.free++;
    C.emitAD(fs, "LOADK", key, k);
    C.emitABC(fs, "SETTABLE", obj, key, valueReg);
    fs.free -= 2;
    return;
  }
  throw new Error("unsupported assignment target " + target.type);
}

function assignStat(node, fs) {
  const vars = node.variables;
  const base = fs.free;
  // Resolve indexed destinations before evaluating RHS values or performing
  // assignments: `i, t[i] = 2, 7` must index t with the old value of i.
  const targets = vars.map(target => {
    if (target.type === "Identifier") return { target };
    if (target.type !== "IndexExpression" && target.type !== "MemberExpression") {
      throw new Error("unsupported assignment target " + target.type);
    }
    const object = fs.free++;
    C.exp2reg(fs, target.base, object);
    // Luau retains a direct local operand by reference in its lvalue. A later
    // RHS call can change that local before the table write actually happens.
    const objectLocal = target.base.type === 'Identifier' && C.findLocal(fs, target.base.name) ? target.base : null;
    let constant = -1;
    if (target.type === "MemberExpression") {
      const index = C.konst(fs, target.identifier.name);
      if (index < 256) constant = index;
    } else constant = C.constIndexOf(fs, target.index);
    if (constant >= 0) return { object, constant, objectLocal };
    const key = fs.free++;
    if (target.type === "MemberExpression") C.emitAD(fs, "LOADK", key, C.konst(fs, target.identifier.name));
    else C.exp2reg(fs, target.index, key);
    const keyLocal = target.type === 'IndexExpression' && target.index.type === 'Identifier' && C.findLocal(fs, target.index.name) ? target.index : null;
    return { object, key, objectLocal, keyLocal };
  });
  const values = fs.free;
  const early = new Set();
  const { references } = require('./assignment_refs');
  // Mirror Luau's assignment conflict ordering for captured locals: local RHS
  // expressions are analyzed in local-target order, then other targets and
  // extra expressions. A conflicting local remains untouched until fixup.
  function conflicts(name, i) {
    for (let j = i + 1; j < vars.length; j++) {
      const v = vars[j];
      if (v.type === 'Identifier' && C.findLocal(fs, v.name) && j < node.init.length && references(node.init[j], name)) return true;
    }
    for (let j = 0; j < node.init.length; j++) {
      const v = vars[j];
      if ((!v || v.type !== 'Identifier' || !C.findLocal(fs, v.name)) && references(node.init[j], name)) return true;
    }
    return vars.some(v => v.type !== 'Identifier' && references(v, name));
  }
  evalAssignmentValues(fs, node.init, vars.length, values, (i, slot) => {
    const t = targets[i];
    if (!t || !t.target || (i === node.init.length - 1 && vars.length > node.init.length)) return;
    const name = t.target.name;
    const local = C.findLocal(fs, name);
    // Conflict belongs to the local register, not an individual occurrence:
    // repeated targets must all use deferred fixups if any occurrence conflicts.
    if (!local || !local.boxed || vars.some((v, j) =>
      v.type === 'Identifier' && v.name === name && conflicts(name, j))) return;
    assignTarget(fs, t.target, slot);
    early.add(i);
  });
  // Non-local writes happen before local conflict fixups in Luau; metamethods
  // may observe the distinction when a local was deliberately deferred.
  for (let pass = 0; pass < 2; pass++) for (let i = 0; i < targets.length; i++) {
    if (early.has(i)) continue;
    const t = targets[i];
    const isLocal = !!(t.target && C.findLocal(fs, t.target.name));
    if (isLocal !== (pass === 1)) continue;
    fs.free = values + vars.length;
    if (t.objectLocal) C.exp2reg(fs, t.objectLocal, t.object);
    if (t.keyLocal) C.exp2reg(fs, t.keyLocal, t.key);
    if (t.target) assignTarget(fs, t.target, values + i);
    else if (t.constant !== undefined) C.emitABC(fs, "SETTABLEC", t.object, values + i, t.constant);
    else C.emitABC(fs, "SETTABLE", t.object, t.key, values + i);
  }
  fs.free = base;
}

function ifStat(node, fs) {
  const exits = [];
  C.enterBlock(fs);
  for (let i = 0; i < node.clauses.length; i++) {
    const clause = node.clauses[i];
    const isElse = clause.type === "ElseClause";
    if (!isElse) {
      const r = fs.free++;
      C.exp2reg(fs, clause.condition, r);
      C.emitABC(fs, "TEST", r, 0, 0);
      fs.free--;
    }
    const skip = isElse ? -1 : C.emitAD(fs, "JMP", 0, 0);
    compileBlock(clause.body, fs);
    if (isElse) break;
    exits.push(C.emitAD(fs, "JMP", 0, 0));
    C.patchJump(fs, skip, fs.proto.code.length);
  }
  for (const e of exits) C.patchJump(fs, e, fs.proto.code.length);
  C.leaveBlock(fs);
}

function whileStat(node, fs) {
  const top = fs.proto.code.length;
  const r = fs.free++;
  C.exp2reg(fs, node.condition, r);
  fs.free--;
  C.emitABC(fs, "TEST", r, 0, 0);
  const exit = C.emitAD(fs, "JMP", 0, 0);
  fs.loops.push({ breaks: [], cont: [] });
  C.enterBlock(fs);
  compileBlock(node.body, fs);
  C.leaveBlock(fs);
  const back = C.emitAD(fs, "JMP", 0, 0);
  C.patchJump(fs, back, top);
  C.patchJump(fs, exit, fs.proto.code.length);
  const loopRec = fs.loops.pop();
  for (const b of loopRec.breaks) C.patchJump(fs, b, fs.proto.code.length);
  for (const c of loopRec.cont) C.patchJump(fs, c, top);
}

function repeatStat(node, fs) {
  const top = fs.proto.code.length;
  fs.loops.push({ breaks: [], cont: [] });
  C.enterBlock(fs);
  compileBlock(node.body, fs);
  const condAt = fs.proto.code.length;
  const r = fs.free++;
  C.exp2reg(fs, node.condition, r);
  fs.free--;
  C.emitABC(fs, "TEST", r, 0, 0);
  const back = C.emitAD(fs, "JMP", 0, 0);
  C.patchJump(fs, back, top);
  C.leaveBlock(fs);
  const loopRec = fs.loops.pop();
  for (const b of loopRec.breaks) C.patchJump(fs, b, fs.proto.code.length);
  for (const c of loopRec.cont) C.patchJump(fs, c, condAt);
}

function forNumeric(node, fs) {
  const base = fs.free;
  C.exp2reg(fs, node.start, base);
  C.exp2reg(fs, node.end, base + 1);
  if (node.step) C.exp2reg(fs, node.step, base + 2);
  else C.emitAD(fs, "LOADK", base + 2, C.konst(fs, 1));
  fs.free = base + 3;

  const prep = C.emitAD(fs, "FORPREP", base, 0);
  const body = fs.proto.code.length;
  fs.loops.push({ breaks: [], cont: [] });
  C.enterBlock(fs);

  const varBoxed = fs.boxed.has(node.variable.name);
  C.declareLocal(fs, node.variable.name, base + 3, varBoxed);
  if (varBoxed) C.emitABC(fs, "BOX", base + 3, 0, 0);
  fs.free = base + 4;
  compileBlock(node.body, fs);
  C.leaveBlock(fs);
  const loop = C.emitAD(fs, "FORLOOP", base, 0);
  C.patchJump(fs, prep, loop);
  C.patchJump(fs, loop, body);
  const loopRec = fs.loops.pop();
  for (const b of loopRec.breaks) C.patchJump(fs, b, fs.proto.code.length);
  for (const c of loopRec.cont) C.patchJump(fs, c, loop);
  fs.free = base;
}

function forGeneric(node, fs) {
  const base = fs.free;
  evalAssignmentValues(fs, node.iterators, 3, base);
  fs.free = base + 3;

  const call = fs.proto.code.length;
  C.emitABC(fs, "TFORCALL", base, node.variables.length, 0);
  const loop = C.emitAD(fs, "TFORLOOP", base, 0);
  const toEnd = C.emitAD(fs, "JMP", 0, 0);

  const body = fs.proto.code.length;
  fs.loops.push({ breaks: [], cont: [] });
  C.enterBlock(fs);
  for (let i = 0; i < node.variables.length; i++) {
    C.declareLocal(fs, node.variables[i].name, base + 3 + i, true);
  }
  fs.free = base + 3 + node.variables.length;
  compileBlock(node.body, fs);
  C.leaveBlock(fs);

  const back = C.emitAD(fs, "JMP", 0, 0);
  C.patchJump(fs, back, call);
  C.patchJump(fs, loop, body);
  C.patchJump(fs, toEnd, fs.proto.code.length);
  const loopRec = fs.loops.pop();
  for (const b of loopRec.breaks) C.patchJump(fs, b, fs.proto.code.length);
  for (const c of loopRec.cont) C.patchJump(fs, c, back);
  fs.free = base;
}

function funcDecl(node, fs) {
  const name = node.identifier.type === "Identifier" ? node.identifier.name : null;
  if (node.isLocal && name) {
    const reg = fs.free++;
    const boxed = fs.boxed.has(name);
    C.declareLocal(fs, name, reg, boxed);
    C.emitAD(fs, "LOADNIL", reg, 0);
    if (boxed) C.emitABC(fs, "BOX", reg, 0, 0);
    const tmp = fs.free++;
    C.closureInto(fs, node, tmp);
    assignTarget(fs, node.identifier, tmp);
    fs.free = reg + 1;
    return;
  }
  const tmp = fs.free++;
  C.closureInto(fs, node, tmp);
  assignTarget(fs, node.identifier, tmp);
  fs.free = tmp;
}

function returnStat(node, fs) {
  const args = node.arguments;
  if (!args.length) {
    C.emitABC(fs, "RETURN", 1, 1, 0);
    return;
  }
  const base = fs.free;
  const lastAt = args.length - 1;
  for (let i = 0; i < lastAt; i++) {
    fs.free = Math.max(fs.free, base + i);
    C.exp2reg(fs, args[i], base + i);
    fs.free = base + i + 1;
  }
  const tail = args[lastAt];
  const slot = base + lastAt;
  fs.free = Math.max(fs.free, slot);
  if (C.lastIsMulti(tail)) {
    if (tail.type === "VarargLiteral") C.emitABC(fs, "VARARG", slot, 0, 0);
    else C.callInto(fs, tail, slot, 0);
    C.emitABC(fs, "RETURN", base, 0, 0);
    return;
  }
  C.exp2reg(fs, tail, slot);
  C.emitABC(fs, "RETURN", base, args.length + 1, 0);
}

Object.assign(C, {
  compileBlock,
  compileStat,
  localStat,
  assignTarget,
  assignStat,
  ifStat,
  whileStat,
  repeatStat,
  forNumeric,
  forGeneric,
  funcDecl,
  returnStat,
});
