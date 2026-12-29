declare const CELL_COUNT: number;
declare const DIFFICULTIES: readonly ["L1", "L2", "L3", "L4", "L5", "L6", "L7", "L8", "L9", "L10"];
/** What a solving step does to the grid. */
declare const STEP_TYPE: {
    readonly VALUE: "value";
    readonly ELIMINATION: "elimination";
    readonly ADD: "add";
};
type StepType = (typeof STEP_TYPE)[keyof typeof STEP_TYPE];
/** Machine-readable reasons on `SolvingResult.errorCode`. */
declare const SOLVE_ERROR: {
    readonly INVALID_BOARD: "INVALID_BOARD";
    readonly NO_SOLUTION: "NO_SOLUTION";
    readonly NEEDS_GUESSING: "NEEDS_GUESSING";
    readonly MULTIPLE_SOLUTIONS: "MULTIPLE_SOLUTIONS";
};
/**
 * Machine-readable reason attached to a `SolvingResult`:
 *
 * - `INVALID_BOARD` — not 81 cells, a value outside 1–9, or two equal digits in one house.
 * - `NO_SOLUTION` — the givens are consistent but no solution exists.
 * - `NEEDS_GUESSING` — a solution exists but the human-logic techniques get stuck.
 * - `MULTIPLE_SOLUTIONS` — the puzzle has more than one solution. `solved` is false
 *   when logic stalls on the ambiguity, true when the techniques still finish a board.
 */
type SolveErrorCode = (typeof SOLVE_ERROR)[keyof typeof SOLVE_ERROR];

/** Difficulty band, from `"L1"` (easiest) to `"L10"` (hardest). */
type Difficulty = (typeof DIFFICULTIES)[number];
/**
 * A Sudoku grid as 81 cells in row-major order (index = row * 9 + column).
 * Each cell is a digit 1–9, or `null` when empty.
 */
type Board = Array<number | null>;
/** A single cell change produced by a solving step. */
interface Update {
    /** Cell index 0–80 (row * 9 + column). */
    index: number;
    /** Candidate removed from the cell's pencil marks. */
    eliminatedCandidate?: number;
    /** Digit placed in the cell. */
    filledValue?: number;
    /** Pencil-mark teaching: add this candidate into the cell's notes */
    addedCandidate?: number;
}
/** One application of a named technique. */
interface SolvingStep {
    /** Technique title, e.g. `"X-Wing Strategy"`. See `STRATEGY`. */
    strategy: string;
    updates: Update[];
    /** `value` places digits, `elimination` removes candidates, `add` restores missing notes. */
    type: StepType;
    /** Technique nodes (e.g. kite ends / conjugates) for teaching highlights */
    patternCells?: number[];
    /** Digits that define the pattern (e.g. naked/hidden pair {2,6}) */
    patternDigits?: number[];
    /** Houses to shade (row/col/box cells involved in the pattern) */
    regionCells?: number[];
}
/** Difficulty rating and solvability report for a board. */
interface AnalyzeData {
    /** At least one solution exists (checked by backtracking). */
    hasSolution: boolean;
    /** Exactly one solution exists. */
    hasUniqueSolution?: boolean;
    /** Techniques the human-logic solver needed, easiest first, with how often each was used. */
    usedStrategies?: Array<{
        title: string;
        freq: number;
    }>;
    difficulty?: Difficulty;
    /** Weighted sum of technique costs; higher means more work. */
    score?: number;
    /** Title of the hardest technique required. */
    hardestTechnique?: string;
    /** Rank of the hardest technique (lower = easier). */
    hardestRank?: number;
    /** Steps per placement; higher means more grinding. */
    tedium?: number;
}

/** Result of {@link solve} or {@link hint}. */
interface SolvingResult {
    solved: boolean;
    board?: Board;
    steps?: SolvingStep[];
    analysis?: AnalyzeData;
    /** Human-readable message. Prefer {@link SolvingResult.errorCode} for branching. */
    error?: string;
    errorCode?: SolveErrorCode;
}

/** Options for `generate`. */
interface GenerateOptions {
    /**
     * Wall-clock budget in ms. Default 16000 without a seed; no limit with a
     * seed, so a seed gives the same puzzle on every device (see `maxAttempts`).
     */
    timeoutMs?: number;
    /** Fresh grids to dig before giving up (default 500; each takes ~30 ms). */
    maxAttempts?: number;
    /** Optional seed for deterministic puzzles (e.g. daily challenge). */
    seed?: number;
}

/** Bit (d - 1) set means digit d is a candidate. */
type CandidateMask = number;

interface GridState {
    /** 0 = empty, 1-9 = filled */
    values: number[];
    /** Bitmask of candidates per cell; 0 when filled */
    candidates: CandidateMask[];
}

declare const HOUSE_KIND: {
    readonly ROW: "row";
    readonly COLUMN: "column";
    readonly BOX: "box";
};
type HouseKind = (typeof HOUSE_KIND)[keyof typeof HOUSE_KIND];
declare const TEACH_MODE: {
    readonly OPEN: "open";
    readonly CONTINUE: "continue";
};
type TeachMode = (typeof TEACH_MODE)[keyof typeof TEACH_MODE];
/** Teaching-only steps that reconcile the player's pencil marks (not solver techniques). */
declare const TEACH_STRATEGY: {
    readonly IMPOSSIBLE_CANDIDATE: "Impossible Candidate";
    readonly MISSING_CANDIDATE: "Missing Candidate";
};
interface TeachingHint {
    strategy: string;
    /** Display label, e.g. Hidden Single (Box) / Swordfish */
    label: string;
    type: StepType;
    digit: number | null;
    /** Cell where the placement/focus lands */
    focusCell: number | null;
    /** House / pattern cells to ring-highlight */
    regionCells: number[];
    /** Cells that explain why (e.g. kite nodes / same digit peers) */
    relatedCells: number[];
    /** Primary digit for tip copy (first elim / placement); null if none */
    highlightDigit: number | null;
    /** All digits involved in the pattern (e.g. naked pair {2,6}) — green on digitCells */
    patternDigits: number[];
    /** Pattern / causing cells (green candidate glow for patternDigits) */
    digitCells: number[];
    /** Exact eliminations to paint red: cell + digit */
    elimMarks: Array<{
        index: number;
        digit: number;
    }>;
    /** Short explanation for the final tip */
    explanation: string;
    /** Exact engine step (apply on preview continue / to main board) */
    step: SolvingStep;
    /** Snapshot shown in the hint UI (before applying this step) */
    previewBoard: number[];
    previewCandidates: number[][];
}
/**
 * Next teaching hint — first useful step only (reconcile / elim / value).
 * `notes`: player pencil marks (open mode). Empty cells filled with legal.
 * `mode: "continue"` skips reconcile and uses candidateLists as the working grid.
 */
declare function teachHint(board: Board, notesOrCandidates?: number[][], mode?: TeachMode): TeachingHint | null;
/** Apply a teaching step onto a preview snapshot (for "Continue"). */
declare function applyTeachStep(board: Board, candidateLists: number[][], step: SolvingStep): {
    board: number[];
    candidates: number[][];
} | null;
declare function candidatesFromBoard(board: Board): number[][];

/** Stable tactic ids (also used as lesson / fixture keys). */
declare const TACTIC_ID: {
    readonly MEDUSA_3D: "3d-medusa";
    readonly AIC: "aic";
    readonly BUG_PLUS_ONE: "bug-plus-one";
    readonly CRANE: "crane";
    readonly EMPTY_RECTANGLE: "empty-rectangle";
    readonly FINNED_JELLYFISH: "finned-jellyfish";
    readonly FINNED_SWORDFISH: "finned-swordfish";
    readonly FINNED_X_WING: "finned-x-wing";
    readonly HIDDEN_GROUPS: "hidden-groups";
    readonly HIDDEN_PAIR: "hidden-pair";
    readonly HIDDEN_QUAD: "hidden-quad";
    readonly HIDDEN_SINGLE: "hidden-single";
    readonly HIDDEN_TRIPLE: "hidden-triple";
    readonly JELLYFISH: "jellyfish";
    readonly NAKED_PAIR: "naked-pair";
    readonly NAKED_QUAD: "naked-quad";
    readonly NAKED_SINGLE: "naked-single";
    readonly NAKED_TRIPLE: "naked-triple";
    readonly NISHIO: "nishio";
    readonly OPEN_SINGLES: "open-singles";
    readonly POINTING_ELIMINATION: "pointing-elimination";
    readonly SIMPLE_COLOURING: "simple-colouring";
    readonly SKYSCRAPER: "skyscraper";
    readonly SWORDFISH: "swordfish";
    readonly TWO_STRING_KITE: "two-string-kite";
    readonly UNIQUE_RECTANGLE: "unique-rectangle";
    readonly W_WING: "w-wing";
    readonly WXYZ_WING: "wxyz-wing";
    readonly X_CHAIN: "x-chain";
    readonly X_WING: "x-wing";
    readonly XY_CHAIN: "xy-chain";
    readonly XYZ_WING: "xyz-wing";
    readonly Y_WING: "y-wing";
};
type TacticId = (typeof TACTIC_ID)[keyof typeof TACTIC_ID];
/**
 * Public technique titles, as reported in `SolvingStep.strategy`.
 * Renaming one is a breaking change for consumers.
 */
declare const STRATEGY: {
    readonly MEDUSA_3D: "3D-Medusa Strategy";
    readonly AIC: "AIC Strategy";
    readonly BUG_PLUS_ONE: "BUG+1 Strategy";
    readonly CRANE: "Crane Strategy";
    readonly EMPTY_RECTANGLE: "Empty Rectangle Strategy";
    readonly FINNED_JELLYFISH: "Finned Jellyfish Strategy";
    readonly FINNED_SWORDFISH: "Finned Swordfish Strategy";
    readonly FINNED_X_WING: "Finned X-Wing Strategy";
    readonly HIDDEN_GROUPS: "Hidden Groups Strategy";
    readonly HIDDEN_PAIR: "Hidden Pair Strategy";
    readonly HIDDEN_QUAD: "Hidden Quad Strategy";
    readonly HIDDEN_SINGLE: "Single Candidate Strategy";
    readonly HIDDEN_TRIPLE: "Hidden Triple Strategy";
    readonly JELLYFISH: "Jellyfish Strategy";
    readonly NAKED_PAIR: "Naked Pair Strategy";
    readonly NAKED_QUAD: "Naked Quadruple Strategy";
    readonly NAKED_SINGLE: "Visual Elimination Strategy";
    readonly NAKED_TRIPLE: "Naked Triplet Strategy";
    readonly NISHIO: "Nishio Forcing Chain Strategy";
    readonly OPEN_SINGLES: "Open Singles Strategy";
    readonly POINTING_ELIMINATION: "Pointing Elimination Strategy";
    readonly SIMPLE_COLOURING: "Simple Colouring Strategy";
    readonly SKYSCRAPER: "Skyscraper Strategy";
    readonly SWORDFISH: "Swordfish Strategy";
    readonly TWO_STRING_KITE: "Two-String-Kite Strategy";
    readonly UNIQUE_RECTANGLE: "Unique Rectangle Strategy";
    readonly W_WING: "W-Wing Strategy";
    readonly WXYZ_WING: "WXYZ-Wing Strategy";
    readonly X_CHAIN: "X-Chain Strategy";
    readonly X_WING: "X-Wing Strategy";
    readonly XY_CHAIN: "XY-Chain Strategy";
    readonly XYZ_WING: "XYZ-Wing Strategy";
    readonly Y_WING: "Y-Wing Strategy";
};
type Strategy = (typeof STRATEGY)[keyof typeof STRATEGY];

declare function isUniqueSolution(board: Board): boolean;
declare function hasAnySolution(board: Board): boolean;
/**
 * Return the unique filled grid (1-9), or null if not exactly one solution.
 */
declare function getUniqueSolution(board: Board): number[] | null;

type TacticFn = (state: GridState) => SolvingStep | null;
interface Tactic {
    id: TacticId;
    title: Strategy;
    /** Relative human difficulty / usefulness cost */
    score: number;
    /** SE-like rank for hardest-technique rating (lower = easier) */
    rank: number;
    /** Tactics place digits or remove candidates; only teaching hints add notes. */
    type: Exclude<StepType, typeof STEP_TYPE.ADD>;
    find: TacticFn;
}

/**
 * Sorted by `rank`, easiest first. The solver takes the first tactic that
 * fires, and the rating is the hardest rank used — so an easier tactic listed
 * after a harder one would inflate ratings (registry.test.ts enforces this).
 */
declare const TACTICS: readonly Tactic[];

interface LearnExample {
    /** 81 values; 0 = empty (mid-solve position, before the tactic step) */
    board: number[];
    /** Candidates per cell at that position */
    candidates: number[][];
    step: {
        strategy: string;
        type: SolvingStep["type"];
        updates: Update[];
        patternCells?: number[];
        patternDigits?: number[];
        regionCells?: number[];
    };
    caption: string;
}
interface LearnLessonTarget {
    id: string;
    strategy: Strategy;
}
/**
 * All illustrated learn targets — order matches engine TACTICS difficulty.
 * Must stay in sync with LEARN_LESSONS in lib/learn/lessons.ts.
 */
declare const LEARN_TARGETS: LearnLessonTarget[];
interface GenerateLessonExamplesOptions {
    count?: number;
    maxAttempts?: number;
    seedBase?: number;
    onProgress?: (message: string) => void;
}
/**
 * Collect up to `count` distinct illustrated examples for one tactic.
 */
declare function generateExamplesForTactic(target: LearnLessonTarget, options?: GenerateLessonExamplesOptions): LearnExample[];

/**
 * Rate a board's difficulty and check whether it has a (unique) solution.
 *
 * @example
 * ```ts
 * const { difficulty, hardestTechnique } = analyze(board);
 * ```
 */
declare function analyze(board: Board): AnalyzeData;
/**
 * Generate a puzzle with exactly one solution that can be solved with
 * human-logic techniques and rates at the requested difficulty.
 *
 * @param difficulty - `"L1"` (easiest) … `"L10"` (hardest).
 * @param options - `seed` makes the result deterministic (e.g. a daily puzzle);
 *   `maxAttempts` (default 500) bounds the search, and `timeoutMs` adds a
 *   wall-clock limit (default 16000 ms, or none when a seed is given).
 *
 * @example
 * ```ts
 * const board = generate("L4");
 * const daily = generate("L3", { seed: 20261020 });
 * ```
 */
declare function generate(difficulty: Difficulty, options?: GenerateOptions): Board;
/**
 * Solve the whole board with human-logic techniques (no guessing) and return
 * every step taken, plus the difficulty analysis.
 *
 * Check `errorCode` when `solved` is false, or when a solved board has more
 * than one solution (`MULTIPLE_SOLUTIONS`).
 *
 * @example
 * ```ts
 * const result = solve(board);
 * if (result.solved) console.log(result.board, result.steps.length);
 * else console.log(result.errorCode);
 * ```
 */
declare function solve(board: Board): SolvingResult;

/**
 * Advance the board to its next placement. `steps` holds the eliminations
 * that led to it, followed by the placement itself.
 *
 * For a richer, UI-ready explanation (highlight cells, pencil-mark
 * reconciliation) use {@link teachHint}.
 *
 * @example
 * ```ts
 * const { board: next, steps } = hint(board);
 * console.log(steps[steps.length - 1].strategy); // "Single Candidate Strategy"
 * ```
 */
declare function hint(board: Board): SolvingResult;

export { type AnalyzeData, type Board, CELL_COUNT, DIFFICULTIES, type Difficulty, type GenerateLessonExamplesOptions, type GenerateOptions, type GridState, HOUSE_KIND, type HouseKind, LEARN_TARGETS, type LearnExample, type LearnLessonTarget, SOLVE_ERROR, STEP_TYPE, STRATEGY, type SolveErrorCode, type SolvingResult, type SolvingStep, type StepType, type Strategy, TACTICS, TACTIC_ID, TEACH_MODE, TEACH_STRATEGY, type Tactic, type TacticFn, type TacticId, type TeachMode, type TeachingHint, type Update, analyze, applyTeachStep, candidatesFromBoard, generate, generateExamplesForTactic, getUniqueSolution, hasAnySolution, hint, isUniqueSolution, solve, teachHint };
