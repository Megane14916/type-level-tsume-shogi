import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { ExtractedSolveAnswer, RulesMode } from "../scripts/types.ts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ADAPTER_PY = path.join(__dirname, "engine_adapter.py");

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
    shortestVerified: boolean;
    firstMovesVerified: boolean;
    noMateProven: boolean;
    searchedNodes: number;
    elapsedMs: number;
  };
};

export type SolutionValidationResult = {
  valid: boolean;
  checked: boolean;
  issues?: string[];
  note?: string;
  effectiveSfen?: string;
};

function runPythonAdapter(args: string[], stdinJson?: unknown): unknown {
  const input = stdinJson !== undefined ? JSON.stringify(stdinJson) : undefined;
  const stdout = execFileSync("python", [ADAPTER_PY, ...args], {
    input,
    encoding: "utf8",
    maxBuffer: 50 * 1024 * 1024,
  });
  return JSON.parse(stdout);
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
