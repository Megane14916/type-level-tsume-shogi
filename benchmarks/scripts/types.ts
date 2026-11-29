export type RulesMode = "tsume" | "all-defenses";

export type BenchmarkCategory =
  | "correct"
  | "incorrect"
  | "depth-limit"
  | "node-limit"
  | "invalid-position"
  | "internal-error"
  | "compiler-limit"
  | "compiler-error"
  | "timeout"
  | "out-of-memory"
  | "unverified";

export type DatasetSplitName =
  | "smoke"
  | "development"
  | "evaluation"
  | "stress"
  | "rules";

export type ExpectedVerification = {
  engine: string;
  version: string;
  method: string;
  shortestVerified: boolean;
  firstMovesVerified: boolean;
  noMateProven?: boolean;
  searchedNodes?: number;
  elapsedMs?: number;
  note?: string;
};

export type RuleExpectedOutcome = {
  status: "solved" | "no-mate" | "depth-limit" | "unverified";
  mateIn?: number;
  firstMoves?: string[];
  solution?: string[];
  authorSolution?: string[];
  verification: ExpectedVerification;
};

export type DatasetProblem = {
  id: string;
  sfen: string;
  tags: string[];
  fillDefenderHand?: boolean;
  source: {
    name: string;
    url?: string;
    license: string;
    generatorSeed?: number;
  };
  expected: {
    "all-defenses"?: RuleExpectedOutcome;
    tsume?: RuleExpectedOutcome;
  };
};

export type RuleVerificationItem = {
  id: string;
  sfen: string;
  tags: string[];
  sampleMoves: string[];
};

export type DatasetManifest = {
  version: string;
  generatedAt: string;
  seed: number;
  engine: {
    cshogi: string;
    pythonShogi: string | null;
    python: string;
  };
  splits: Record<
    DatasetSplitName,
    {
      file: string;
      count: number;
      sha256: string;
      byMateIn?: Record<string, number>;
    }
  >;
};

export type TscDiagnostics = {
  files: number | null;
  lines: number | null;
  identifiers: number | null;
  symbols: number | null;
  types: number | null;
  instantiations: number | null;
  memoryUsedKB: number | null;
  memoryAllocs: number | null;
  configTimeSec: number | null;
  parseTimeSec: number | null;
  bindTimeSec: number | null;
  checkTimeSec: number | null;
  emitTimeSec: number | null;
  totalTimeSec: number | null;
};

export type SearchConfig = {
  preset?: string;
  rules: RulesMode;
  maxDepth: number;
  maxNodes: number;
  fillDefenderHand: boolean;
  variations: boolean;
};

export type ExtractedSolveAnswer = {
  status: string;
  mateIn?: number;
  solution?: string[];
  firstMoves?: string[];
  remainingAttackerHand?: Record<string, number>;
  hasExtraPieces?: boolean;
  hasMultipleShortestFirstMoves?: boolean;
  hasMultipleSolutions?: boolean;
  reason?: string;
  solutions?: unknown[];
  variations?: unknown[];
};

export type BenchmarkRecord = {
  id: string;
  sfen: string;
  tags: string[];
  dataset: string;
  config: SearchConfig;
  expected: RuleExpectedOutcome | null;
  actual: ExtractedSolveAnswer | null;
  category: BenchmarkCategory;
  correctnessReason: string;
  diagnostics: TscDiagnostics;
  processTimeMs: number;
  extractTimeMs: number | null;
  peakRssKB: number | null;
  exitCode: number | null;
  errorCodes: string[];
  timedOut: boolean;
  outOfMemory: boolean;
  externalValidation: {
    valid: boolean;
    checked: boolean;
    issues?: string[];
  } | null;
  fingerprint: string;
  measuredAt: string;
  repeats?: {
    count: number;
    medianCheckTimeSec: number | null;
    medianTotalTimeSec: number | null;
    medianProcessTimeMs: number;
    checkTimesSec: number[];
  };
};

export type BenchmarkRunMeta = {
  runId: string;
  fingerprint: string;
  gitCommit: string;
  tsVersion: string;
  nodeVersion: string;
  engineInfo: {
    python: string;
    cshogi: string;
    pythonShogi: string | null;
  } | null;
  os: string;
  cpu: string;
  totalMemoryGB: number;
  dataset: string;
  datasetVersion: string;
  datasetSha256: string;
  config: SearchConfig;
  timeoutMs: number;
  jobs: number;
  startedAt: string;
  finishedAt?: string;
  overhead?: {
    emptyFile: { diagnostics: TscDiagnostics; processTimeMs: number };
    importOnlyFile: { diagnostics: TscDiagnostics; processTimeMs: number };
  };
};
