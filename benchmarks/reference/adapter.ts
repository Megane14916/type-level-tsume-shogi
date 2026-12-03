import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { ExtractedSolveAnswer, RulesMode } from "../scripts/types.ts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ADAPTER_PY = path.join(__dirname, "engine_adapter.py");

export class EngineTimeoutError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "EngineTimeoutError";
  }
}

export class EngineExecutionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "EngineExecutionError";
  }
}

export type EngineInfo = {
  python: string;
  cshogi: string;
  pythonShogi: string | null;
};

export type PositionAnalysis = {
  sfen: string;
  isOk: boolean;
  isCheck: boolean;
  isCheckmate: boolean;
  legalMoves: string[];
  checkingMoves: string[];
  defenseMoves: string[];
  applied: Array<
    | {
        move: string;
        legal: true;
        board: Record<string, string>;
        hands: { b: Record<string, number>; w: Record<string, number> };
        turn: "b" | "w";
        sfen: string;
      }
    | { move: string; legal: false }
  >;
  pythonShogiChecked: boolean;
  pythonShogiDiff: {
    onlyInCshogi?: string[];
    onlyInPythonShogi?: string[];
    error?: string;
  } | null;
};

export type TsumeVerifyResult = {
  status: "solved" | "no-mate" | "depth-limit" | "node-limit" | "invalid-position";
  mateIn?: number;
  firstMoves?: string[];
  solution?: string[];
  effectiveSfen?: string;
  verification?: {
    engine: string;
    version: string;
    method: string;
    forcedMateProven?: boolean;
    shortestVerified: boolean;
    firstMovesVerified: boolean;
    noMateProven: boolean;
    searchedNodes: number;
    depthLimitedUnknownChildren?: number;
    elapsedMs: number;
    note?: string;
  };
};

export type SolutionValidationResult = {
  valid: boolean;
  checked: boolean;
  optimalityStatus?: "verified" | "mismatch" | "unverified" | "not-applicable";
  optimalityUnverifiedReasons?: string[];
  variationsValidation?: {
    checked: boolean;
    valid: boolean;
    checkedSolutions: number;
    checkedVariations: number;
    unverifiedParts: string[];
    issues: string[];
  } | null;
  issues?: string[];
  note?: string;
  effectiveSfen?: string;
};

function runPythonAdapter(args: string[], stdinJson?: unknown, timeoutMs = 60_000): unknown {
  const input = stdinJson !== undefined ? JSON.stringify(stdinJson) : undefined;
  try {
    const stdout = execFileSync("python", [ADAPTER_PY, ...args], {
      input,
      encoding: "utf8",
      timeout: timeoutMs,
      maxBuffer: 50 * 1024 * 1024,
    });
    return JSON.parse(stdout);
  } catch (err) {
    const e = err as NodeJS.ErrnoException & { killed?: boolean; signal?: string; stderr?: string };
    if (e.code === "ETIMEDOUT" || (e.killed && e.signal === "SIGTERM")) {
      throw new EngineTimeoutError(`External engine adapter timed out after ${timeoutMs}ms`);
    }
    throw new EngineExecutionError(
      `External engine adapter failed: ${e.stderr ? String(e.stderr).trim() : e.message}`,
    );
  }
}

export function isExternalEngineAvailable(): boolean {
  try {
    const info = getEngineInfo();
    return Boolean(info.cshogi);
  } catch {
    return false;
  }
}

export function getEngineInfo(): EngineInfo {
  return runPythonAdapter(["info"]) as EngineInfo;
}

export function fillDefenderHandExternal(sfen: string): string {
  const res = runPythonAdapter(["fill-hand", "--sfen", sfen]) as { sfen: string };
  return res.sfen;
}

export function analyzePositionsExternal(
  items: Array<{ sfen: string; moves?: string[] }>,
  crossCheckPyshogi = true,
): PositionAnalysis[] {
  const args = crossCheckPyshogi ? ["analyze"] : ["analyze", "--no-pyshogi"];
  return runPythonAdapter(args, items) as PositionAnalysis[];
}

export function verifyTsumeExternal(
  items: Array<{
    sfen: string;
    rules?: RulesMode;
    fillDefenderHand?: boolean;
    maxDepth?: number;
    maxNodes?: number;
  }>,
): TsumeVerifyResult[] {
  return runPythonAdapter(["verify-tsume"], items) as TsumeVerifyResult[];
}

export function validateSolutionsExternal(
  items: Array<{
    sfen: string;
    answer: ExtractedSolveAnswer;
    fillDefenderHand?: boolean;
    rules?: RulesMode;
  }>,
): SolutionValidationResult[] {
  return runPythonAdapter(["validate-solution"], items) as SolutionValidationResult[];
}

export function validateSolutionExternal(item: {
  sfen: string;
  answer: ExtractedSolveAnswer;
  fillDefenderHand?: boolean;
  rules?: RulesMode;
}): SolutionValidationResult {
  return validateSolutionsExternal([item])[0];
}

export function generateRulePositionsExternal(
  seed = 42,
): Array<{ id: string; sfen: string; tags: string[]; sampleMoves: string[] }> {
  return runPythonAdapter(["generate-rule-positions", "--seed", String(seed)]) as Array<{
    id: string;
    sfen: string;
    tags: string[];
    sampleMoves: string[];
  }>;
}
