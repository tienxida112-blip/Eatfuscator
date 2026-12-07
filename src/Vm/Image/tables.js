"use strict";

/**
 * Synthetic opcode tables in the shape of the Luraph v15 dumps.
 *
 * A Luraph dump describes a handful of 96-slot tables for one script, and the
 * tables disagree about what a slot means: a slot that is ADD in one table is
 * CONDITIONAL_JUMP in another, or an unused slot shown as SWITCH_MODE. Reading
 * a stream with the wrong table yields a plausible instruction sequence that
 * does nothing useful. That is the property this module reproduces.
 *
 * Every table here contains every value the build can emit (real opcodes and
 * aliases), each exactly once, at a seeded slot; the remaining slots carry
 * filler values that the build never emits. A function dispatches with one
 * table; a reader who picks another still gets numbers, still gets a program,
 * and gets the wrong one.
 */

const SLOTS = 96;

function shuffle(list, rng) {
  const out = list.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1)) % (i + 1);
    const t = out[i];
    out[i] = out[j];
    out[j] = t;
  }
  return out;
}

/**
 * @param {number[]} values every opcode value this build can emit (canonical
 *   opcodes plus the polymorphic alias values), each in 1..255
 * @param {function} rng seeded stream
 * @param {number} count how many distinct tables to produce
 */
function makeTables(values, rng, count) {
  const uniq = [...new Set(values.filter((v) => Number.isInteger(v) && v > 0 && v < 256))];
  if (uniq.length > SLOTS) throw new Error(`opcode tables: ${uniq.length} values do not fit ${SLOTS} slots`);
  // Filler values are real opcode numbers the build never emits, so a wrong
  // table still yields decodable numbers rather than a block of zeros.
  const spare = [];
  for (let v = 1; v < 256; v++) if (!uniq.includes(v)) spare.push(v);
  if (spare.length < SLOTS - uniq.length) throw new Error("opcode tables: not enough filler values");
  const tables = [];
  const seen = new Set();
  let guard = 0;
  while (tables.length < count && guard++ < 500) {
    const slots = new Array(SLOTS).fill(0);
    const positions = shuffle(Array.from({ length: SLOTS }, (_, i) => i), rng);
    for (let i = 0; i < uniq.length; i++) slots[positions[i]] = uniq[i];
    const fill = shuffle(spare, rng);
    for (let i = uniq.length; i < SLOTS; i++) slots[positions[i]] = fill[i - uniq.length];
    const sig = slots.join(",");
    if (seen.has(sig)) continue;
    seen.add(sig);
    tables.push(slots);
  }
  if (tables.length !== count) throw new Error(`opcode tables: produced ${tables.length} of ${count}`);
  return tables;
}

/** Reverse a table: value -> slot (first slot wins, slots are unique). */
function slotIndex(table) {
  const index = new Map();
  for (let slot = 0; slot < table.length; slot++) {
    if (!index.has(table[slot])) index.set(table[slot], slot);
  }
  return index;
}

module.exports = { makeTables, slotIndex, SLOTS };
