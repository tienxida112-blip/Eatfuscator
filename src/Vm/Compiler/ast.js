"use strict";

// Seeded AST diversification before bytecode compilation. This operates on the
// parser's tree, not text: identifiers, strings, comments and property names are
// never rewritten. It is a semantics-preserving obfuscation layer, not secrecy.
function diversify(ast, rng) {
  if (typeof rng !== "function") throw new TypeError("AST diversification requires a seeded RNG");
  const stats = { numbers: 0, strings: 0, branches: 0 };
  const literal = value => ({ type: "NumericLiteral", value, raw: String(value) });
  const stringLiteral = value => ({ type: "StringLiteral", value, raw: "" });
  function visit(node) {
    if (!node || typeof node !== "object") return node;
    if (Array.isArray(node)) {
      for (let i = 0; i < node.length; i++) node[i] = visit(node[i]);
      return node;
    }
    // Traverse existing nodes first, so generated subexpressions cannot be
    // recursively transformed and cause unbounded growth.
    for (const key of Object.keys(node)) {
      if (node[key] && typeof node[key] === "object") node[key] = visit(node[key]);
    }
    if (node.type === "NumericLiteral" && Number.isInteger(node.value) &&
        node.value >= 1 && node.value <= 32767 && rng() < 0.5) {
      // Exact integer arithmetic within 53-bit mantissa. Both operands are plain
      // numbers, so this cannot invoke a user-defined arithmetic metamethod.
      const mask = 257 + Math.floor(rng() * 16384);
      const add = rng() < 0.5;
      stats.numbers++;
      return { type: "BinaryExpression", operator: add ? "+" : "-",
        left: literal(add ? node.value - mask : node.value + mask),
        right: literal(mask) };
    }
    if (node.type === "StringLiteral" && typeof node.value === "string" &&
        node.value.length >= 4 && node.value.length <= 128 && rng() < 0.4) {
      // The parser represents source bytes using pseudo-Latin1; splitting those
      // bytes and concatenating them is exact, including NUL and UTF-8 bytes.
      const at = 1 + Math.floor(rng() * (node.value.length - 1));
      stats.strings++;
      return { type: "BinaryExpression", operator: "..",
        left: stringLiteral(node.value.slice(0, at)), right: stringLiteral(node.value.slice(at)) };
    }
    if (node.type === "IfStatement" && node.clauses.length === 2 &&
        node.clauses[0].type === "IfClause" && node.clauses[1].type === "ElseClause" && rng() < 0.5) {
      const first = node.clauses[0], other = node.clauses[1];
      const oldBody = first.body;
      first.condition = { type: "UnaryExpression", operator: "not", argument: first.condition };
      first.body = other.body;
      other.body = oldBody;
      stats.branches++;
    }
    return node;
  }
  visit(ast);
  return stats;
}
module.exports = { diversify };
