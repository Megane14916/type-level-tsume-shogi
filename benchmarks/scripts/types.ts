export type RulesMode = "tsume" | "all-defenses";

/**
 * 実装済み・ベンチマーク指定可能な探索アルゴリズム一覧。
 * 未実装アルゴリズムの指定は暗黙フォールバックせず CLI で明示拒否する。
 */
export const SUPPORTED_ALGORITHMS = [
  "iddfs",
  "bounded-dfs",
  "memoized-iddfs",
  "pn",
  "df-pn",
] as const;
export type AlgorithmName = (typeof SUPPORTED_ALGORITHMS)[number];
export const DEFAULT_ALGORITHM: AlgorithmName = "iddfs";

export function isSupportedAlgorithm(value: string): value is AlgorithmName {
  return (SUPPORTED_ALGORITHMS as readonly string[]).includes(value);
}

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
  | "rules"
  | "standard-dev"
  | "standard-eval";

export type ExpectedVerification = {
  engine: string;
  version: string;
  method: string;
  forcedMateProven?: boolean;
  shortestVerified: boolean;
  firstMovesVerified: boolean;
  noMateProven?: boolean;
  searchedNodes?: number;
  depthLimitedUnknownChildren?: number;
  elapsedMs?: number;
  note?: string;
};

export type RuleExpectedOutcome = {
  status: "solved" | "no-mate" | "depth-limit" | "unverified";
  fillDefenderHand?: boolean;
  effectiveSfen?: string;
  mateIn?: number;
  firstMoves?: string[];
  solution?: string[];
  authorSolution?: string[];
  verification: ExpectedVerification;
};

export type CiExpectation = {
  allowedCategories: BenchmarkCategory[];
  note?: string;
};

export type DatasetProblem = {
  id: string;
  title?: string;
  sfen: string;
  tags: string[];
  fillDefenderHand?: boolean;
  template?: string;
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
  expectedByFill?: {
    fill?: {
      "all-defenses"?: RuleExpectedOutcome;
      tsume?: RuleExpectedOutcome;
    };
    raw?: {
      "all-defenses"?: RuleExpectedOutcome;
      tsume?: RuleExpectedOutcome;
    };
  };
  ciExpectation?: Partial<Record<RulesMode, CiExpectation>>;
  features?: Record<string, unknown>;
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
  generator?: string;
  license?: string;
  engine: {
    cshogi: string;
    pythonShogi: string | null;
    python: string;
  };
  splits: Partial<
    Record<
      DatasetSplitName,
      {
        file: string;
        count: number;
        sha256: string;
        byMateIn?: Record<string, number>;
        topTags?: Record<string, number>;
      }
    >
  >;
  totalProblems?: number;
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
  algorithm?: AlgorithmName;
  preset?: string;
  rules: RulesMode;
  maxDepth: number;
  maxNodes: number;
  fillDefenderHand: boolean;
  variations: boolean;
};

export type HandCounts = {
  P: number;
  L: number;
  N: number;
  S: number;
  G: number;
  B: number;
  R: number;
};

export type ExtractedSolutionEntry = {
  firstMove: string;
  mateIn: number;
  line: string[];
  remainingAttackerHand: HandCounts;
  hasExtraPieces: boolean;
};

export type ExtractedDefenseVariation = {
  reply: string;
  mateIn: number;
  line: string[];
  remainingAttackerHand: HandCounts;
};

export type ExtractedSolveAnswer = {
  status: string;
  mateIn?: number;
  solution?: string[];
  firstMoves?: string[];
  remainingAttackerHand?: HandCounts;
  hasExtraPieces?: boolean;
  hasMultipleShortestFirstMoves?: boolean;
  hasMultipleSolutions?: boolean;
  reason?: string;
  solutions?: ExtractedSolutionEntry[];
  variations?: ExtractedDefenseVariation[];
};

export type ExternalVerificationStatus =
  | "verified"
  | "mismatch"
  | "engine-error"
  | "engine-timeout"
  | "engine-unavailable"
  | "skipped-by-user"
  | "not-applicable";

export type ExternalVerificationResult = {
  status: ExternalVerificationStatus;
  valid: boolean | null;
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
  error?: string;
  effectiveSfen?: string;
};

export type StageStatus =
  | "success"
  | "compiler-limit"
  | "compiler-error"
  | "timeout"
  | "out-of-memory"
  | "missing-dts"
  | "parse-error"
  | "schema-error"
  | "skipped";

export type StageExecutionResult = {
  status: StageStatus;
  exitCode: number | null;
  signal: string | null;
  errorCodes: string[];
  timedOut: boolean;
  outOfMemory: boolean;
  timeoutMs: number;
  elapsedMs: number;
  diagnostics?: TscDiagnostics;
  parseError?: string | null;
  schemaErrors?: string[];
};

export type BenchmarkRecord = {
  id: string;
  sfen: string;
  effectiveSfen?: string;
  tags: string[];
  sourceName?: string;
  template?: string;
  dataset: string;
  config: SearchConfig;
  expected: RuleExpectedOutcome | null;
  expectedSource?: "dataset" | "reverified-external" | "none";
  actual: ExtractedSolveAnswer | null;
  category: BenchmarkCategory;
  failureStage: "performance" | "extraction" | null;
  correctnessReason: string;
  schemaErrors: string[];
  performance: StageExecutionResult;
  extraction: StageExecutionResult;
  diagnostics: TscDiagnostics;
  processTimeMs: number;
  extractTimeMs: number | null;
  /** TypeScript `--extendedDiagnostics` の Memory used (KB)。OS のピーク RSS ではない。 */
  memoryUsedKB: number | null;
  /** OS 実測ピーク RSS (KB)。未計測のため常に null。 */
  peakRssKB: null;
  exitCode: number | null;
  errorCodes: string[];
  timedOut: boolean;
  outOfMemory: boolean;
  externalVerification: ExternalVerificationResult;
  /** v1 互換フィールド（新規コードは externalVerification を参照） */
  externalValidation?: {
    valid: boolean;
    checked: boolean;
    issues?: string[];
  } | null;
  fingerprint: string;
  measuredAt: string;
  /** 将来のアルゴリズム固有指標（探索ノード数・キャッシュヒット数等）の拡張枠 */
  algorithmMetrics?: Record<string, number | null>;
  repeats?: {
    count: number;
    succeededRuns: number;
    failedRuns: number;
    allSucceeded: boolean;
    medianCheckTimeSec: number | null;
    medianTotalTimeSec: number | null;
    medianProcessTimeMs: number;
    checkTimesSec: number[];
    runStatuses: StageStatus[];
  };
};

export type BenchmarkMetaMigrationInfo = {
  migratedAt: string;
  fromSchemaVersion: string;
  toSchemaVersion: string;
  sourceCommit: string;
  originalMetaFile: string;
  datasetHashNormalization?: string;
  method: string;
  hashTargets: {
    measurement: readonly string[];
    evaluator: readonly string[];
    verifier: readonly string[];
    reporting: readonly string[];
  };
  previousFields?: {
    schemaVersion?: string;
    srcHash?: string;
    harnessHash?: string;
    verifierHash?: string;
    datasetSha256?: string;
  };
};

export type BenchmarkRunMeta = {
  schemaVersion?: string;
  hashSchemaVersion?: string;
  runId: string;
  fingerprint: string;
  gitCommit: string;
  gitSrcDirty?: boolean;
  gitResultsOnlyDirty?: boolean;
  srcHash?: string;
  /** コンパイラ実行・型評価ソース生成・診断パースの責務ハッシュ（厳密比較で必須一致） */
  measurementHash?: string;
  /** 型抽出・スキーマ検証・正誤判定の責務ハッシュ（厳密比較で必須一致） */
  evaluatorHash?: string;
  /** 外部エンジン検証の責務ハッシュ（外部検証利用時の厳密比較で必須一致） */
  verifierHash?: string;
  /** 集計・比較・レポート生成・データセット検証の責務ハッシュ（厳密比較では変更を許容） */
  reportingHash?: string;
  /** v2.0 以前の旧統合ハッシュ（後方参照用、v2.1 以降は上記責務別ハッシュを使用） */
  harnessHash?: string;
  tsVersion: string;
  nodeVersion: string;
  compilerFlags?: string[];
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
  fillDefenderHandMode?: "auto" | boolean;
  config: SearchConfig;
  timeoutMs: number;
  extractTimeoutMs?: number;
  jobs: number;
  repeats?: number;
  skipExtract?: boolean;
  validateWithEngine?: boolean;
  selection?: {
    ids: string[] | null;
    mateIn: string[] | null;
    tag: string | null;
    limit: number | null;
  };
  startedAt: string;
  finishedAt?: string;
  overhead?: {
    emptyFile: { diagnostics: TscDiagnostics; processTimeMs: number };
    importOnlyFile: { diagnostics: TscDiagnostics; processTimeMs: number };
  };
  resumedFromDifferentEnv?: boolean;
  metaMigration?: BenchmarkMetaMigrationInfo;
};
