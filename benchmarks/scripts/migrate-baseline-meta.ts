#!/usr/bin/env node
/**
 * 正式ベースライン v2 メタデータ移行スクリプト（schema 2.0.0 -> 2.1.0）
 *
 * - 元の測定値（records / results.jsonl / results.csv / overhead / startedAt / finishedAt / gitCommit）は一切変更しない。
 * - 各サブディレクトリの元 `meta.json` を `meta.original.json` として無改変保全する。
 * - 各ハッシュ（srcHash / measurementHash / evaluatorHash / verifierHash / reportingHash）は、
 *   現在の作業ツリーからではなく、元の測定コミット（`gitCommit`）から `git show <commit>:<path>` で直接再計算する。
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  computeAllBenchmarkHashes,
  computeHashesFromGitCommit,
  HASH_FILE_GROUPS,
  HASH_SCHEMA_VERSION,
  REPO_ROOT,
  sha256NormalizedFile,
  sha256NormalizedFromGitCommit,
} from "./hashes.ts";
import type { BenchmarkRunMeta } from "./types.ts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_BASELINE_DIR = path.resolve(__dirname, "../results/baseline-v2");

export function migrateBaselineRunDir(
  runDir: string,
  options: { dryRun?: boolean; repoRoot?: string } = {},
): {
  runDir: string;
  sourceCommit: string;
  migrated: boolean;
  sameMeasurement: boolean;
  sameEvaluator: boolean;
  sameVerifier: boolean;
  sameReporting: boolean;
} {
  const repoRoot = options.repoRoot ?? REPO_ROOT;
  const metaPath = path.join(runDir, "meta.json");
  const origMetaPath = path.join(runDir, "meta.original.json");
  const resultsJsonPath = path.join(runDir, "results.json");

  if (!fs.existsSync(metaPath)) {
    throw new Error(`meta.json not found in ${runDir}`);
  }

  // Always read original pre-migration metadata if already backed up (idempotent!)
  const origRaw = fs.existsSync(origMetaPath)
    ? fs.readFileSync(origMetaPath, "utf8")
    : fs.readFileSync(metaPath, "utf8");
  const origMeta = JSON.parse(origRaw) as BenchmarkRunMeta;

  if (!origMeta.gitCommit || origMeta.gitCommit.includes("dirty") || origMeta.gitCommit === "unknown") {
    throw new Error(`Refusing to migrate ${runDir}: gitCommit is not a clean commit (${origMeta.gitCommit})`);
  }
  if (origMeta.gitSrcDirty === true) {
    throw new Error(`Refusing to migrate ${runDir}: gitSrcDirty is true`);
  }

  // Compute separated hashes STRICTLY from the original measurement commit in Git (LF-normalized)!
  const gitHashes = computeHashesFromGitCommit(origMeta.gitCommit, repoRoot);

  // Recompute datasetSha256 STRICTLY from the original measurement commit in Git (LF-normalized)
  // and verify that current dataset contents are identical!
  const datasetRelPath = `benchmarks/datasets/${origMeta.dataset}.json`;
  const gitDatasetSha256 = sha256NormalizedFromGitCommit(
    origMeta.gitCommit,
    datasetRelPath,
    repoRoot,
  );
  const currentDatasetAbs = path.join(repoRoot, datasetRelPath);
  if (!fs.existsSync(currentDatasetAbs)) {
    throw new Error(`Current dataset file not found: ${currentDatasetAbs}`);
  }
  const currentDatasetSha256 = sha256NormalizedFile(currentDatasetAbs);
  if (gitDatasetSha256 !== currentDatasetSha256) {
    throw new Error(
      `Dataset content changed since ${origMeta.gitCommit} for ${datasetRelPath}: ` +
        `git=${gitDatasetSha256.slice(0, 12)}, current=${currentDatasetSha256.slice(0, 12)}`,
    );
  }

  const currentHashes = computeAllBenchmarkHashes(repoRoot);
  const sameMeasurement = gitHashes.measurementHash === currentHashes.measurementHash;
  const sameEvaluator = gitHashes.evaluatorHash === currentHashes.evaluatorHash;
  const sameVerifier = gitHashes.verifierHash === currentHashes.verifierHash;
  const sameReporting = gitHashes.reportingHash === currentHashes.reportingHash;

  const migratedMeta: BenchmarkRunMeta = {
    schemaVersion: "2.2.0",
    hashSchemaVersion: HASH_SCHEMA_VERSION,
    runId: origMeta.runId,
    fingerprint: origMeta.fingerprint,
    gitCommit: origMeta.gitCommit,
    gitSrcDirty: origMeta.gitSrcDirty,
    gitResultsOnlyDirty: origMeta.gitResultsOnlyDirty,
    srcHash: gitHashes.srcHash,
    measurementHash: gitHashes.measurementHash,
    evaluatorHash: gitHashes.evaluatorHash,
    verifierHash: gitHashes.verifierHash,
    reportingHash: gitHashes.reportingHash,
    ...(origMeta.harnessHash ? { harnessHash: origMeta.harnessHash } : {}),
    tsVersion: origMeta.tsVersion,
    nodeVersion: origMeta.nodeVersion,
    compilerFlags: origMeta.compilerFlags,
    engineInfo: origMeta.engineInfo,
    os: origMeta.os,
    cpu: origMeta.cpu,
    totalMemoryGB: origMeta.totalMemoryGB,
    dataset: origMeta.dataset,
    datasetVersion: origMeta.datasetVersion,
    datasetSha256: gitDatasetSha256,
    fillDefenderHandMode: origMeta.fillDefenderHandMode,
    config: origMeta.config,
    timeoutMs: origMeta.timeoutMs,
    extractTimeoutMs: origMeta.extractTimeoutMs,
    jobs: origMeta.jobs,
    repeats: origMeta.repeats,
    skipExtract: origMeta.skipExtract,
    validateWithEngine: origMeta.validateWithEngine,
    selection: origMeta.selection,
    startedAt: origMeta.startedAt,
    ...(origMeta.finishedAt !== undefined ? { finishedAt: origMeta.finishedAt } : {}),
    ...(origMeta.overhead !== undefined ? { overhead: origMeta.overhead } : {}),
    ...(origMeta.resumedFromDifferentEnv ? { resumedFromDifferentEnv: true } : {}),
    metaMigration: {
      migratedAt: new Date().toISOString(),
      fromSchemaVersion: origMeta.schemaVersion ?? "2.0.0",
      toSchemaVersion: "2.2.0",
      sourceCommit: origMeta.gitCommit,
      originalMetaFile: "meta.original.json",
      datasetHashNormalization: "utf8-lf",
      method:
        "Recomputed responsibility-separated hashes (including run.ts in measurementHash) and LF-normalized datasetSha256 strictly from sourceCommit via `git show <commit>:<path>`, verified LF-normalized dataset content identity against current datasets, and preserved meta.original.json, measured records, overhead, timestamps, and gitCommit untouched.",
      hashTargets: {
        measurement: [...HASH_FILE_GROUPS.measurement],
        evaluator: [...HASH_FILE_GROUPS.evaluator],
        verifier: [...HASH_FILE_GROUPS.verifier],
        reporting: [...HASH_FILE_GROUPS.reporting],
      },
      previousFields: {
        schemaVersion: origMeta.schemaVersion,
        srcHash: origMeta.srcHash,
        harnessHash: origMeta.harnessHash,
        verifierHash: origMeta.verifierHash,
        datasetSha256: origMeta.datasetSha256,
      },
    },
  };

  if (!options.dryRun) {
    if (!fs.existsSync(origMetaPath)) {
      fs.writeFileSync(origMetaPath, origRaw, "utf8");
    }
    fs.writeFileSync(metaPath, JSON.stringify(migratedMeta, null, 2) + "\n", "utf8");

    if (fs.existsSync(resultsJsonPath)) {
      const resultsObj = JSON.parse(fs.readFileSync(resultsJsonPath, "utf8")) as {
        meta?: BenchmarkRunMeta;
        records: unknown[];
      };
      resultsObj.meta = migratedMeta;
      fs.writeFileSync(resultsJsonPath, JSON.stringify(resultsObj, null, 2) + "\n", "utf8");
    }
  }

  return {
    runDir,
    sourceCommit: origMeta.gitCommit,
    migrated: !options.dryRun,
    sameMeasurement,
    sameEvaluator,
    sameVerifier,
    sameReporting,
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  let targetDir = DEFAULT_BASELINE_DIR;
  let dryRun = false;
  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--dir") targetDir = path.resolve(args[++i]);
    else if (args[i] === "--dry-run") dryRun = true;
  }

  const subdirs = fs
    .readdirSync(targetDir, { withFileTypes: true })
    .filter((d) => d.isDirectory() && fs.existsSync(path.join(targetDir, d.name, "meta.json")))
    .map((d) => path.join(targetDir, d.name))
    .sort();

  for (const dir of subdirs) {
    const res = migrateBaselineRunDir(dir, { dryRun });
    console.log(
      `[migrate-baseline] ${path.basename(dir)} (commit=${res.sourceCommit}): ` +
        `measurement=${res.sameMeasurement ? "IDENTICAL" : "DIFF"}, ` +
        `evaluator=${res.sameEvaluator ? "IDENTICAL" : "DIFF"}, ` +
        `verifier=${res.sameVerifier ? "IDENTICAL" : "DIFF"}, ` +
        `reporting=${res.sameReporting ? "IDENTICAL" : "DIFF"}` +
        (dryRun ? " (dry-run)" : " -> migrated"),
    );
  }
}
