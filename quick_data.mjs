// Quick atlas dataset: hunter-only, 4 common tactics, for validating the
// example-render path before the full pregen run finishes.
// Same schema as pregen_examples.mjs output (pregen overwrites when done).
import { generate, solve, candidatesFromBoard, TACTICS } from "/Users/zhanglibo/sudoku-lab/sudoku-core/dist/index.mjs";
import { writeFileSync, mkdirSync } from "node:fs";

const toNull = (b) => b.map((v) => (v == null || v === 0 ? null : v));
const BANDS = {
  "naked-single": ["L4", "L5"],
  "hidden-pair": ["L6", "L7"],
  "x-wing": ["L6", "L7", "L8"],
  "y-wing": ["L8", "L9"],
};
const titleOf = Object.fromEntries(TACTICS.map((t) => [t.id, t.title]));
const puzzleCache = {};

function getPuzzle(level, seed) {
  const key = `${level}:${seed}`;
  if (!puzzleCache[key]) {
    try {
      const board = generate(level, { seed, timeoutMs: 15000, maxAttempts: 200 });
      const r = solve(board);
      puzzleCache[key] = r.solved ? { board: toNull(board), steps: r.steps } : null;
    } catch { puzzleCache[key] = null; }
  }
  return puzzleCache[key];
}

function replay(vals, steps, upto) {
  const out = vals.slice();
  for (let i = 0; i < upto; i++)
    for (const u of steps[i].updates)
      if (u.filledValue != null) out[u.index] = u.filledValue;
  return out;
}

function captionFor(step) {
  if (step.type === "value") {
    const v = step.updates.find((u) => u.filledValue != null);
    return `${step.strategy}: place ${v?.filledValue} at r${Math.floor(v.index / 9) + 1}c${(v.index % 9) + 1}`;
  }
  const digs = [...new Set(step.updates.map((u) => u.eliminatedCandidate).filter(Boolean))];
  return `${step.strategy}: eliminate ${digs.join("/")}`;
}

const examples = {};
for (const [tid, bands] of Object.entries(BANDS)) {
  examples[tid] = [];
  const seen = new Set();
  const title = titleOf[tid];
  outer:
  for (const level of bands) {
    for (let seed = 1; seed <= 10; seed++) {
      const p = getPuzzle(level, seed);
      if (!p) continue;
      for (let i = 0; i < p.steps.length; i++) {
        const s = p.steps[i];
        if (s.strategy !== title) continue;
        const before = replay(p.board.map((v) => v ?? 0), p.steps, i);
        const key = before.join("");
        if (seen.has(key)) continue;
        seen.add(key);
        examples[tid].push({
          board: before,
          candidates: candidatesFromBoard(toNull(before)),
          step: { strategy: s.strategy, type: s.type, updates: s.updates,
                  patternCells: s.patternCells, patternDigits: s.patternDigits, regionCells: s.regionCells },
          caption: captionFor(s), source: "hunter",
        });
        if (examples[tid].length >= 2) break outer;
      }
    }
  }
  console.log(`quick ${tid.padEnd(16)} -> ${examples[tid].length}`);
}

mkdirSync("/Users/zhanglibo/sudoku-lab/app/data", { recursive: true });
writeFileSync("/Users/zhanglibo/sudoku-lab/app/data/examples.json",
  JSON.stringify({ generatedAt: new Date().toISOString(), tactics: examples, teachLoop: null }));
writeFileSync("/Users/zhanglibo/sudoku-lab/app/data/registry.json",
  JSON.stringify(TACTICS, null, 1));
console.log("WROTE quick dataset (4 tactics)");