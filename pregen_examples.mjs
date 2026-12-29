// Pre-generate the technique-atlas example library for the sudoku-lab app.
// Channel A (hunter): seeded generate+solve per difficulty band, extract the
//   board-before-step + step for each target tactic. Fast & deterministic.
// Channel B (generator): generateExamplesForTactic fallback for tactics the
//   hunter missed (slow for rare tiers).
import {
  generate, solve, teachHint, applyTeachStep, candidatesFromBoard,
  generateExamplesForTactic, LEARN_TARGETS, TACTICS, TEACH_MODE,
} from "/Users/zhanglibo/sudoku-lab/sudoku-core/dist/index.mjs";
import { writeFileSync, mkdirSync } from "node:fs";

const toNull = (b) => b.map((v) => (v == null || v === 0 ? null : v));

const BANDS = {
  "open-singles": ["L2", "L3"], "hidden-single": ["L3", "L4"],
  "naked-single": ["L4", "L5"], "pointing-elimination": ["L4", "L5", "L6"],
  "naked-pair": ["L5", "L6"], "naked-triple": ["L6", "L7"], "naked-quad": ["L6", "L7"],
  "hidden-pair": ["L6", "L7"], "hidden-groups": ["L6", "L7"],
  "x-wing": ["L6", "L7", "L8"], "swordfish": ["L6", "L7", "L8"],
  "skyscraper": ["L7", "L8"], "two-string-kite": ["L7", "L8"], "crane": ["L7", "L8"],
  "y-wing": ["L8", "L9"], "w-wing": ["L8", "L9"], "xyz-wing": ["L8", "L9"],
  "wxyz-wing": ["L8", "L9"], "simple-colouring": ["L8", "L9"],
  "empty-rectangle": ["L8", "L9"], "unique-rectangle": ["L8", "L9"],
  "finned-x-wing": ["L8", "L9"], "finned-swordfish": ["L9", "L10"],
  "bug-plus-one": ["L9", "L10"], "jellyfish": ["L9", "L10"],
  "finned-jellyfish": ["L9", "L10"], "x-chain": ["L9", "L10"], "xy-chain": ["L9", "L10"],
  "3d-medusa": ["L10"], "aic": ["L9", "L10"], "nishio": ["L10"],
};
const LESSON_ID = { "pointing-elimination": "pointing", "3d-medusa": "medusa" };
const titleOf = Object.fromEntries(TACTICS.map((t) => [t.id, t.title]));

// ---------- Channel A: hunter ----------
const examples = {};   // tacticId -> LearnExample[]
const seenKeys = {};   // tacticId -> Set of board keys
const puzzleCache = {}; // "L#:seed" -> {board, steps}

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

for (const [tid, bands] of Object.entries(BANDS)) {
  examples[tid] = []; seenKeys[tid] = new Set();
  const title = titleOf[tid];
  outer:
  for (const level of bands) {
    for (let seed = 1; seed <= 8; seed++) {
      const p = getPuzzle(level, seed);
      if (!p) continue;
      for (let i = 0; i < p.steps.length; i++) {
        const s = p.steps[i];
        if (s.strategy !== title) continue;
        const before = replay(p.board.map((v) => v ?? 0), p.steps, i);
        const key = before.join("");
        if (seenKeys[tid].has(key)) continue;
        seenKeys[tid].add(key);
        examples[tid].push({
          board: before,
          candidates: candidatesFromBoard(toNull(before)),
          step: { strategy: s.strategy, type: s.type, updates: s.updates,
                  patternCells: s.patternCells, patternDigits: s.patternDigits, regionCells: s.regionCells },
          caption: captionFor(s), source: "hunter",
        });
        if (examples[tid].length >= 3) break outer;
      }
    }
  }
  console.log(`hunter ${tid.padEnd(20)} -> ${examples[tid].length}`);
}

// ---------- Channel B: generator fallback for empty tactics ----------
for (const t of TACTICS) {
  if (examples[t.id]?.length) continue;
  const lessonId = LESSON_ID[t.id] ?? t.id;
  const target = LEARN_TARGETS.find((x) => x.id === lessonId);
  if (!target) { console.log(`generator ${t.id}: no lesson target, skip`); continue; }
  const t0 = Date.now();
  try {
    const ex = generateExamplesForTactic(target, { count: 2, seedBase: 11 });
    examples[t.id] = ex.map((e) => ({ ...e, source: "generator" }));
    console.log(`generator ${t.id.padEnd(20)} -> ${ex.length} in ${Date.now() - t0}ms`);
  } catch (e) { console.log(`generator ${t.id}: FAIL ${e.message} (${Date.now() - t0}ms)`); }
}

// ---------- teach-loop verification (carry candidates through) ----------
let loopReport = null;
{
  const b = generate("L6", { seed: 5, timeoutMs: 60000 });
  let board0 = b.map((v) => v ?? 0), board = toNull(b);
  let cands = candidatesFromBoard(board);
  const labels = new Set(); let it = 0;
  while (it++ < 300) {
    const tip = teachHint(board, cands, TEACH_MODE.CONTINUE);
    if (!tip) break;
    labels.add(tip.label.replace(/ \(.+\)$/, ""));
    const next = applyTeachStep(board, cands, tip.step);
    if (!next) break;
    board0 = next.board; board = toNull(board0); cands = next.candidates;
    if (board0.every((v) => v !== 0)) break;
  }
  loopReport = { iterations: it, empties: board0.filter((v) => v === 0).length, labels: [...labels] };
  console.log("teach loop:", JSON.stringify(loopReport));
}

mkdirSync("/Users/zhanglibo/sudoku-lab/app/data", { recursive: true });
writeFileSync("/Users/zhanglibo/sudoku-lab/app/data/examples.json",
  JSON.stringify({ generatedAt: new Date().toISOString(), tactics: examples, teachLoop: loopReport }));
writeFileSync("/Users/zhanglibo/sudoku-lab/app/data/registry.json",
  JSON.stringify(TACTICS, null, 1));
const total = Object.values(examples).reduce((n, a) => n + a.length, 0);
const empties = Object.entries(examples).filter(([, a]) => !a.length).map(([k]) => k);
console.log(`\nWROTE examples.json: ${total} examples, tactics with 0: ${empties.join(", ") || "none"}`);