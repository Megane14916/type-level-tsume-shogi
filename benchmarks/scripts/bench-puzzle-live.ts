import fs from "node:fs";
import path from "node:path";
import {
  parseEmittedTypeLiteral,
  parseExtendedDiagnostics,
} from "./diagnostics.ts";
import {
  BASE_TSC_FLAGS,
  execTsc,
  getTypeScriptVersion,
  REPO_ROOT,
  runPerfCompile,
} from "./tsc-runner.ts";

type BenchCase = {
  id: string;
  suite: "mate-in-1" | "mate-in-3" | "mate-in-5";
  boardKind:
    | "initial"
    | "initial-skip-solve"
    | "valid-intermediate"
    | "checkmate"
    | "invalid-intermediate"
    | "invalid-off-path";
  problem: string;
  board: string;
  options: string;
  expectedStatus: string;
};

const MATE1_SFEN = "4k4/9/4G4/9/9/9/9/9/9 b G 1";
const MATE3_SFEN = "9/7pp/6p1k/6l2/7P1/7GP/9/9/9 b S 1";
const MATE5_SFEN = "7lp/7p1/6p1k/6l2/6l2/6N2/6GGP/9/9 b 2S 1";

const CASES: BenchCase[] = [
  // ---- 1手詰 ----
  {
    id: "m1-initial",
    suite: "mate-in-1",
    boardKind: "initial",
    problem: MATE1_SFEN,
    board: `
     ９  ８  ７  ６  ５  ４  ３  ２  １
 一   ・  ・  ・  ・ v玉  ・  ・  ・  ・
 二   ・  ・  ・  ・  ・  ・  ・  ・  ・
 三   ・  ・  ・  ・  金  ・  ・  ・  ・
 四   ・  ・  ・  ・  ・  ・  ・  ・  ・
 五   ・  ・  ・  ・  ・  ・  ・  ・  ・
 六   ・  ・  ・  ・  ・  ・  ・  ・  ・
 七   ・  ・  ・  ・  ・  ・  ・  ・  ・
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・

 持駒：金
`,
    options: '{ maxDepth: 5; maxNodes: 500; rules: "tsume" }',
    expectedStatus: "valid",
  },
  {
    id: "m1-initial-skip",
    suite: "mate-in-1",
    boardKind: "initial-skip-solve",
    problem: MATE1_SFEN,
    board: `
     ９  ８  ７  ６  ５  ４  ３  ２  １
 一   ・  ・  ・  ・ v玉  ・  ・  ・  ・
 二   ・  ・  ・  ・  ・  ・  ・  ・  ・
 三   ・  ・  ・  ・  金  ・  ・  ・  ・
 四   ・  ・  ・  ・  ・  ・  ・  ・  ・
 五   ・  ・  ・  ・  ・  ・  ・  ・  ・
 六   ・  ・  ・  ・  ・  ・  ・  ・  ・
 七   ・  ・  ・  ・  ・  ・  ・  ・  ・
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・

 持駒：金
`,
    options: '{ maxDepth: 5; maxNodes: 500; rules: "tsume"; skipInitialSolve: true }',
    expectedStatus: "valid",
  },
  {
    id: "m1-checkmate",
    suite: "mate-in-1",
    boardKind: "checkmate",
    problem: MATE1_SFEN,
    board: `
     ９  ８  ７  ６  ５  ４  ３  ２  １
 一   ・  ・  ・  ・ v玉  ・  ・  ・  ・
 二   ・  ・  ・  ・  金  ・  ・  ・  ・
 三   ・  ・  ・  ・  金  ・  ・  ・  ・
 四   ・  ・  ・  ・  ・  ・  ・  ・  ・
 五   ・  ・  ・  ・  ・  ・  ・  ・  ・
 六   ・  ・  ・  ・  ・  ・  ・  ・  ・
 七   ・  ・  ・  ・  ・  ・  ・  ・  ・
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・
`,
    options: '{ maxDepth: 5; maxNodes: 500; rules: "tsume" }',
    expectedStatus: "checkmate",
  },
  {
    id: "m1-invalid-intermediate",
    suite: "mate-in-1",
    boardKind: "invalid-intermediate",
    problem: MATE1_SFEN,
    board: `
     ９  ８  ７  ６  ５  ４  ３  ２  １
 一   ・  ・  ・  ・ v玉  ・  ・  ・  ・
 二   ・  ・  ・  金  ・  ・  ・  ・  ・
 三   ・  ・  ・  ・  ・  ・  ・  ・  ・
 四   ・  ・  ・  ・  ・  ・  ・  ・  ・
 五   ・  ・  ・  ・  ・  ・  ・  ・  ・
 六   ・  ・  ・  ・  ・  ・  ・  ・  ・
 七   ・  ・  ・  ・  ・  ・  ・  ・  ・
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・
`,
    options: '{ maxDepth: 5; maxNodes: 500; rules: "tsume" }',
    expectedStatus: "invalid",
  },
  {
    id: "m1-invalid-off-path",
    suite: "mate-in-1",
    boardKind: "invalid-off-path",
    problem: MATE1_SFEN,
    board: `
     ９  ８  ７  ６  ５  ４  ３  ２  １
 一   ・  ・  ・  ・ v玉  ・  ・  ・  ・
 二   ・  ・  ・  ・  ・  ・  ・  ・  ・
 三   ・  ・  ・  金  ・  ・  ・  ・  ・
 四   ・  ・  ・  ・  ・  ・  ・  ・  ・
 五   ・  ・  ・  ・  ・  ・  ・  ・  ・
 六   ・  ・  ・  ・  ・  ・  ・  ・  ・
 七   ・  ・  ・  ・  ・  ・  ・  ・  ・
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・

 持駒：金
`,
    options: '{ maxDepth: 5; maxNodes: 500; rules: "tsume" }',
    expectedStatus: "invalid",
  },

  // ---- 3手詰 ----
  {
    id: "m3-initial",
    suite: "mate-in-3",
    boardKind: "initial",
    problem: MATE3_SFEN,
    board: `
     ９  ８  ７  ６  ５  ４  ３  ２  １
 一   ・  ・  ・  ・  ・  ・  ・  ・  ・
 二   ・  ・  ・  ・  ・  ・  ・ v歩 v歩
 三   ・  ・  ・  ・  ・  ・ v歩  ・ v玉
 四   ・  ・  ・  ・  ・  ・ v香  ・  ・
 五   ・  ・  ・  ・  ・  ・  ・  歩  ・
 六   ・  ・  ・  ・  ・  ・  ・  金  歩
 七   ・  ・  ・  ・  ・  ・  ・  ・  ・
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・

 持駒：銀
`,
    options: '{ maxDepth: 5; maxNodes: 500; rules: "tsume" }',
    expectedStatus: "valid",
  },
  {
    id: "m3-initial-skip",
    suite: "mate-in-3",
    boardKind: "initial-skip-solve",
    problem: MATE3_SFEN,
    board: `
     ９  ８  ７  ６  ５  ４  ３  ２  １
 一   ・  ・  ・  ・  ・  ・  ・  ・  ・
 二   ・  ・  ・  ・  ・  ・  ・ v歩 v歩
 三   ・  ・  ・  ・  ・  ・ v歩  ・ v玉
 四   ・  ・  ・  ・  ・  ・ v香  ・  ・
 五   ・  ・  ・  ・  ・  ・  ・  歩  ・
 六   ・  ・  ・  ・  ・  ・  ・  金  歩
 七   ・  ・  ・  ・  ・  ・  ・  ・  ・
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・

 持駒：銀
`,
    options: '{ maxDepth: 5; maxNodes: 500; rules: "tsume"; skipInitialSolve: true }',
    expectedStatus: "valid",
  },
  {
    id: "m3-valid-intermediate",
    suite: "mate-in-3",
    boardKind: "valid-intermediate",
    problem: MATE3_SFEN,
    board: `
     ９  ８  ７  ６  ５  ４  ３  ２  １
 一   ・  ・  ・  ・  ・  ・  ・  ・  ・
 二   ・  ・  ・  ・  ・  ・  ・ v歩 v歩
 三   ・  ・  ・  ・  ・  ・ v歩  ・  ・
 四   ・  ・  ・  ・  ・  ・ v香  銀 v玉
 五   ・  ・  ・  ・  ・  ・  ・  歩  ・
 六   ・  ・  ・  ・  ・  ・  ・  金  歩
 七   ・  ・  ・  ・  ・  ・  ・  ・  ・
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・
`,
    options: '{ maxDepth: 5; maxNodes: 500; rules: "tsume" }',
    expectedStatus: "valid",
  },
  {
    id: "m3-checkmate",
    suite: "mate-in-3",
    boardKind: "checkmate",
    problem: MATE3_SFEN,
    board: `
     ９  ８  ７  ６  ５  ４  ３  ２  １
 一   ・  ・  ・  ・  ・  ・  ・  ・  ・
 二   ・  ・  ・  ・  ・  ・  ・ v歩 v歩
 三   ・  ・  ・  ・  ・  ・ v歩  ・  ・
 四   ・  ・  ・  ・  ・  ・ v香  銀 v玉
 五   ・  ・  ・  ・  ・  ・  ・  歩  金
 六   ・  ・  ・  ・  ・  ・  ・  ・  歩
 七   ・  ・  ・  ・  ・  ・  ・  ・  ・
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・
`,
    options: '{ maxDepth: 5; maxNodes: 500; rules: "tsume" }',
    expectedStatus: "checkmate",
  },
  {
    id: "m3-invalid-intermediate",
    suite: "mate-in-3",
    boardKind: "invalid-intermediate",
    problem: MATE3_SFEN,
    board: `
     ９  ８  ７  ６  ５  ４  ３  ２  １
 一   ・  ・  ・  ・  ・  ・  ・  ・  ・
 二   ・  ・  ・  ・  ・  ・  ・ v歩 v歩
 三   ・  ・  ・  ・  ・  ・ v歩  ・ v玉
 四   ・  ・  ・  ・  ・  ・ v香  銀  ・
 五   ・  ・  ・  ・  ・  ・  ・  歩  金
 六   ・  ・  ・  ・  ・  ・  ・  ・  歩
 七   ・  ・  ・  ・  ・  ・  ・  ・  ・
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・
`,
    options: '{ maxDepth: 5; maxNodes: 500; rules: "tsume" }',
    expectedStatus: "invalid",
  },
  {
    id: "m3-invalid-off-path",
    suite: "mate-in-3",
    boardKind: "invalid-off-path",
    problem: MATE3_SFEN,
    board: `
     ９  ８  ７  ６  ５  ４  ３  ２  １
 一   ・  ・  ・  ・  ・  ・  ・  ・  ・
 二   ・  ・  ・  ・  ・  ・  ・ v歩 v歩
 三   ・  ・  ・  ・  ・  ・ v歩  ・ v玉
 四   ・  ・  ・  ・  ・  ・ v香  ・  ・
 五   ・  ・  ・  ・  ・  ・  ・  歩  金
 六   ・  ・  ・  ・  ・  ・  ・  ・  歩
 七   ・  ・  ・  ・  ・  ・  ・  ・  ・
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・
`,
    options: '{ maxDepth: 5; maxNodes: 500; rules: "tsume" }',
    expectedStatus: "invalid",
  },

  // ---- 5手詰 ----
  {
    id: "m5-initial",
    suite: "mate-in-5",
    boardKind: "initial",
    problem: MATE5_SFEN,
    board: `
     ９  ８  ７  ６  ５  ４  ３  ２  １
 一   ・  ・  ・  ・  ・  ・  ・ v香 v歩
 二   ・  ・  ・  ・  ・  ・  ・ v歩  ・
 三   ・  ・  ・  ・  ・  ・ v歩  ・ v玉
 四   ・  ・  ・  ・  ・  ・ v香  ・  ・
 五   ・  ・  ・  ・  ・  ・ v香  ・  ・
 六   ・  ・  ・  ・  ・  ・  桂  ・  ・
 七   ・  ・  ・  ・  ・  ・  金  金  歩
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・

 持駒：銀2
`,
    options: '{ maxDepth: 5; maxNodes: 500; rules: "tsume" }',
    expectedStatus: "valid",
  },
  {
    id: "m5-initial-skip",
    suite: "mate-in-5",
    boardKind: "initial-skip-solve",
    problem: MATE5_SFEN,
    board: `
     ９  ８  ７  ６  ５  ４  ３  ２  １
 一   ・  ・  ・  ・  ・  ・  ・ v香 v歩
 二   ・  ・  ・  ・  ・  ・  ・ v歩  ・
 三   ・  ・  ・  ・  ・  ・ v歩  ・ v玉
 四   ・  ・  ・  ・  ・  ・ v香  ・  ・
 五   ・  ・  ・  ・  ・  ・ v香  ・  ・
 六   ・  ・  ・  ・  ・  ・  桂  ・  ・
 七   ・  ・  ・  ・  ・  ・  金  金  歩
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・

 持駒：銀2
`,
    options: '{ maxDepth: 5; maxNodes: 500; rules: "tsume"; skipInitialSolve: true }',
    expectedStatus: "valid",
  },
  {
    id: "m5-valid-intermediate",
    suite: "mate-in-5",
    boardKind: "valid-intermediate",
    problem: MATE5_SFEN,
    board: `
     ９  ８  ７  ６  ５  ４  ３  ２  １
 一   ・  ・  ・  ・  ・  ・  ・ v香 v歩
 二   ・  ・  ・  ・  ・  ・  ・ v歩  ・
 三   ・  ・  ・  ・  ・  ・ v歩  ・  ・
 四   ・  ・  ・  ・  ・  ・ v香  銀  ・
 五   ・  ・  ・  ・  ・  ・ v香 v玉  銀
 六   ・  ・  ・  ・  ・  ・  桂  ・  金
 七   ・  ・  ・  ・  ・  ・  金  ・  歩
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・
`,
    options: '{ maxDepth: 5; maxNodes: 500; rules: "tsume" }',
    expectedStatus: "checkmate",
  },
  {
    id: "m5-valid-ply3",
    suite: "mate-in-5",
    boardKind: "valid-intermediate",
    problem: MATE5_SFEN,
    board: `
     ９  ８  ７  ６  ５  ４  ３  ２  １
 一   ・  ・  ・  ・  ・  ・  ・ v香 v歩
 二   ・  ・  ・  ・  ・  ・  ・ v歩  ・
 三   ・  ・  ・  ・  ・  ・ v歩  ・  ・
 四   ・  ・  ・  ・  ・  ・ v香  銀 v玉
 五   ・  ・  ・  ・  ・  ・ v香  ・  銀
 六   ・  ・  ・  ・  ・  ・  桂  ・  ・
 七   ・  ・  ・  ・  ・  ・  金  金  歩
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・
`,
    options: '{ maxDepth: 5; maxNodes: 500; rules: "tsume" }',
    expectedStatus: "valid",
  },
  {
    id: "m5-checkmate",
    suite: "mate-in-5",
    boardKind: "checkmate",
    problem: MATE5_SFEN,
    board: `
     ９  ８  ７  ６  ５  ４  ３  ２  １
 一   ・  ・  ・  ・  ・  ・  ・ v香 v歩
 二   ・  ・  ・  ・  ・  ・  ・ v歩  ・
 三   ・  ・  ・  ・  ・  ・ v歩  ・  ・
 四   ・  ・  ・  ・  ・  ・ v香  銀  ・
 五   ・  ・  ・  ・  ・  ・ v香 v玉  銀
 六   ・  ・  ・  ・  ・  ・  桂  ・  金
 七   ・  ・  ・  ・  ・  ・  金  ・  歩
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・
`,
    options: '{ maxDepth: 5; maxNodes: 500; rules: "tsume" }',
    expectedStatus: "checkmate",
  },
  {
    id: "m5-invalid-intermediate",
    suite: "mate-in-5",
    boardKind: "invalid-intermediate",
    problem: MATE5_SFEN,
    board: `
     ９  ８  ７  ６  ５  ４  ３  ２  １
 一   ・  ・  ・  ・  ・  ・  ・ v香 v歩
 二   ・  ・  ・  ・  ・  ・  ・ v歩  ・
 三   ・  ・  ・  ・  ・  ・ v歩  ・  ・
 四   ・  ・  ・  ・  ・  ・ v香  銀 v玉
 五   ・  ・  ・  ・  ・  ・ v香  ・  金
 六   ・  ・  ・  ・  ・  ・  桂  ・  ・
 七   ・  ・  ・  ・  ・  ・  金  ・  歩
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・
`,
    options: '{ maxDepth: 5; maxNodes: 500; rules: "tsume" }',
    expectedStatus: "invalid",
  },
  {
    id: "m5-invalid-off-path",
    suite: "mate-in-5",
    boardKind: "invalid-off-path",
    problem: MATE5_SFEN,
    board: `
     ９  ８  ７  ６  ５  ４  ３  ２  １
 一   ・  ・  ・  ・  ・  ・  ・ v香 v歩
 二   ・  ・  ・  ・  ・  ・  ・ v歩  ・
 三   ・  ・  ・  ・  ・  ・ v歩  ・ v玉
 四   ・  ・  ・  ・  ・  ・ v香  ・  ・
 五   ・  ・  ・  ・  ・  ・ v香  ・  ・
 六   ・  ・  ・  ・  ・  ・  桂  ・  ・
 七   ・  ・  ・  ・  ・  ・  金  ・  歩
 八   ・  ・  ・  ・  ・  ・  ・  金  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・
`,
    options: '{ maxDepth: 5; maxNodes: 500; rules: "tsume" }',
    expectedStatus: "invalid",
  },
];

// m5-valid-intermediate duplicates checkmate above; use ply 3 as intermediate and keep 5 clean categories per suite
const CLEAN_CASES = CASES.filter((c) => c.id !== "m5-valid-intermediate").map((c) =>
  c.id === "m5-valid-ply3"
    ? { ...c, id: "m5-valid-intermediate", boardKind: "valid-intermediate" as const }
    : c,
);

async function main() {
  const tsVersion = await getTypeScriptVersion();
  const outDir = path.join(REPO_ROOT, "benchmarks/results/puzzle-live");
  const tmpDir = path.join(REPO_ROOT, "benchmarks/results/tmp/puzzle-live-bench");
  const dtsOutDir = path.join(tmpDir, "out");
  fs.mkdirSync(outDir, { recursive: true });
  fs.mkdirSync(dtsOutDir, { recursive: true });

  const results: Array<{
    id: string;
    suite: string;
    boardKind: string;
    expectedStatus: string;
    actualStatus: string | null;
    ts2589: boolean;
    limitReached: boolean;
    checkTimeSec: number | null;
    totalTimeSec: number | null;
    processTimeMs: number;
    instantiations: number | null;
    types: number | null;
    memoryUsedKB: number | null;
    errorCodes: string[];
  }> = [];

  for (const item of CLEAN_CASES) {
    const perfPath = path.join(tmpDir, `${item.id}.perf.ts`);
    const extractPath = path.join(tmpDir, `${item.id}.extract.ts`);
    const dtsPath = path.join(
      dtsOutDir,
      path.relative(REPO_ROOT, extractPath).replace(/\.ts$/, ".d.ts"),
    );
    const srcRel = path
      .relative(tmpDir, path.join(REPO_ROOT, "src/puzzle-live"))
      .replaceAll("\\", "/");

    const perfContent = [
      `import type { CheckBoard } from ${JSON.stringify(srcRel)};`,
      `type Problem = ${JSON.stringify(item.problem)};`,
      `type Board = \`${item.board}\`;`,
      `export type Result = CheckBoard<Problem, Board, ${item.options}>;`,
      `type _ForceStatus = Result["status"] extends "__bench_never__" ? 1 : 0;`,
      `type _ForceValid = Result["valid"] extends "__bench_never__" ? 1 : 0;`,
      `export type _ForceEval = readonly [_ForceStatus, _ForceValid];`,
      "",
    ].join("\n");
    fs.writeFileSync(perfPath, perfContent, "utf8");

    const tscRes = await runPerfCompile(perfPath, 30000);
    const diag = parseExtendedDiagnostics(tscRes.combined);

    const extractContent = [
      `import type { CheckBoard } from ${JSON.stringify(srcRel)};`,
      `type Problem = ${JSON.stringify(item.problem)};`,
      `type Board = \`${item.board}\`;`,
      `type Result = CheckBoard<Problem, Board, ${item.options}>;`,
      `type Expand<T> = T extends readonly unknown[]`,
      `  ? { -readonly [K in keyof T]: Expand<T[K]> }`,
      `  : T extends object`,
      `    ? { -readonly [K in keyof T]: Expand<T[K]> }`,
      `    : T;`,
      `declare function __eval<T>(): T;`,
      `export const __RESULT__ = __eval<Expand<Result>>();`,
      "",
    ].join("\n");
    fs.writeFileSync(extractPath, extractContent, "utf8");

    await execTsc(
      [
        ...BASE_TSC_FLAGS,
        "--noErrorTruncation",
        "--declaration",
        "--emitDeclarationOnly",
        "--outDir",
        dtsOutDir,
        extractPath,
      ],
      30000,
    );

    let actualStatus: string | null = null;
    if (fs.existsSync(dtsPath)) {
      const parsed = parseEmittedTypeLiteral(fs.readFileSync(dtsPath, "utf8")) as {
        status?: string;
      };
      actualStatus = parsed?.status ?? null;
    }
    const ts2589 = tscRes.errorCodes.includes("TS2589");
    const limitReached =
      actualStatus === "depth-limit" || actualStatus === "node-limit";

    results.push({
      id: item.id,
      suite: item.suite,
      boardKind: item.boardKind,
      expectedStatus: item.expectedStatus,
      actualStatus,
      ts2589,
      limitReached,
      checkTimeSec: diag.checkTimeSec,
      totalTimeSec: diag.totalTimeSec,
      processTimeMs: tscRes.processTimeMs,
      instantiations: diag.instantiations,
      types: diag.types,
      memoryUsedKB: diag.memoryUsedKB,
      errorCodes: tscRes.errorCodes,
    });
    console.log(
      `${item.id}: status=${actualStatus} (exp=${item.expectedStatus}) check=${diag.checkTimeSec}s inst=${diag.instantiations} types=${diag.types} mem=${diag.memoryUsedKB}KB ts2589=${ts2589}`,
    );
  }

  fs.rmSync(tmpDir, { recursive: true, force: true });

  const jsonPath = path.join(outDir, "eval-results.json");
  fs.writeFileSync(
    jsonPath,
    JSON.stringify(
      {
        timestamp: new Date().toISOString(),
        typescriptVersion: tsVersion,
        nodeVersion: process.version,
        results,
      },
      null,
      2,
    ) + "\n",
    "utf8",
  );

  const mdLines = [
    "# 単一テキスト盤面対話型詰将棋 (`src/puzzle-live`) 性能評価結果",
    "",
    `- 計測日時: ${new Date().toISOString()}`,
    `- TypeScript: ${tsVersion} / Node.js: ${process.version}`,
    "- 計測方法: `tsc --noEmit --extendedDiagnostics` による純粋な型評価コスト計測と、別ステップの `--declaration --emitDeclarationOnly` による結果ステータス抽出",
    "",
    "| ケース ID | 手数 | 盤面種別 | 期待 / 実結果 | Check時間 (s) | Instantiations | Types | メモリ (KB) | TS2589 | 探索上限 |",
    "|---|---|---|---|---:|---:|---:|---:|---|---|",
    ...results.map(
      (r) =>
        `| \`${r.id}\` | ${r.suite} | ${r.boardKind} | \`${r.expectedStatus}\` / \`${r.actualStatus ?? "err"}\` | ${r.checkTimeSec ?? "-"} | ${r.instantiations?.toLocaleString() ?? "-"} | ${r.types?.toLocaleString() ?? "-"} | ${r.memoryUsedKB?.toLocaleString() ?? "-"} | ${r.ts2589 ? "あり" : "なし"} | ${r.limitReached ? "到達" : "なし"} |`,
    ),
    "",
  ];
  fs.writeFileSync(path.join(outDir, "report.md"), mdLines.join("\n"), "utf8");
  console.log(`\nSaved results to ${outDir}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
