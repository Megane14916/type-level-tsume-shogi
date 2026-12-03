import { execFileSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = path.resolve(__dirname, "../..");

export const HASH_SCHEMA_VERSION = "2.2.0";

/**
 * 責務別に分離されたベンチマークハッシュの対象ファイル定義（リポジトリルートからの相対パス）。
 *
 * - `measurement`: ベンチマーク実行・探索設定決定・繰り返し/中央値・コンパイラ実行・型評価ソース生成・診断/エラー/OOM パース
 * - `evaluator`: 型抽出・リテラルパース・スキーマ検証・期待値解決・統一正誤判定
 * - `verifier`: 外部将棋エンジン（cshogi / python-shogi）による独立検証
 * - `reporting`: 集計・比較・レポート生成・データセット検証（厳密比較では変更を許容）
 */
export const HASH_FILE_GROUPS = {
  measurement: [
    "benchmarks/scripts/run.ts",
    "benchmarks/scripts/tsc-runner.ts",
    "benchmarks/scripts/diagnostics.ts",
  ],
  evaluator: [
    "benchmarks/scripts/evaluator.ts",
    "benchmarks/scripts/tsc-runner.ts",
    "benchmarks/scripts/diagnostics.ts",
  ],
  verifier: [
    "benchmarks/reference/engine_adapter.py",
    "benchmarks/reference/adapter.ts",
  ],
  reporting: [
    "benchmarks/scripts/compare.ts",
    "benchmarks/scripts/report.ts",
    "benchmarks/scripts/validate-dataset.ts",
  ],
} as const;

export type BenchmarkHashes = {
  hashSchemaVersion: string;
  srcHash: string;
  measurementHash: string;
  evaluatorHash: string;
  verifierHash: string;
  reportingHash: string;
};

function normalizeLF(buf: Buffer): Buffer {
  // Normalize CRLF -> LF so Windows working trees and Git object store (LF) / Linux CI produce identical hashes.
  const str = buf.toString("utf8").replace(/\r\n/g, "\n");
  return Buffer.from(str, "utf8");
}

/**
 * UTF-8 テキストの CRLF を LF に正規化したバイト列から SHA-256（64 桁 hex）を計算する。
 * Python 側 (`benchmarks/scripts/dataset_io.py` の `sha256_normalized_bytes`) と同一方式。
 */
export function sha256NormalizedBuffer(buf: Buffer): string {
  return crypto.createHash("sha256").update(normalizeLF(buf)).digest("hex");
}

/**
 * ファイル内容の CRLF を LF に正規化した UTF-8 バイト列から SHA-256（64 桁 hex）を計算する。
 */
export function sha256NormalizedFile(filePath: string): string {
  return sha256NormalizedBuffer(fs.readFileSync(filePath));
}

/**
 * 指定された Git コミット上のファイル内容から LF 正規化済み SHA-256（64 桁 hex）を計算する。
 */
export function sha256NormalizedFromGitCommit(
  commit: string,
  relPath: string,
  repoRoot = REPO_ROOT,
): string {
  return sha256NormalizedBuffer(gitShowBlob(commit, relPath.replace(/\\/g, "/"), repoRoot));
}

function hashNamedBuffers(entries: Array<{ name: string; content: Buffer }>): string {
  const sorted = [...entries].sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  const h = crypto.createHash("sha256");
  for (const e of sorted) {
    h.update(e.name);
    h.update("\0");
    h.update(normalizeLF(e.content));
    h.update("\0");
  }
  return h.digest("hex").slice(0, 16);
}

export function hashFileList(repoRoot: string, relPaths: readonly string[]): string {
  const entries = relPaths.map((rel) => {
    const normalizedRel = rel.replace(/\\/g, "/");
    const abs = path.join(repoRoot, normalizedRel);
    if (!fs.existsSync(abs)) {
      throw new Error(`Required file for hash computation not found: ${abs}`);
    }
    return { name: normalizedRel, content: fs.readFileSync(abs) };
  });
  return hashNamedBuffers(entries);
}

export function hashTree(dir: string, exts: string[]): string {
  const files: string[] = [];
  const walk = (d: string) => {
    if (!fs.existsSync(d)) return;
    for (const entry of fs.readdirSync(d, { withFileTypes: true })) {
      const full = path.join(d, entry.name);
      if (entry.isDirectory()) {
        if (entry.name === "__pycache__" || entry.name === "node_modules") continue;
        walk(full);
      } else if (exts.some((ext) => entry.name.endsWith(ext))) {
        files.push(full);
      }
    }
  };
  walk(dir);
  const entries = files.map((f) => ({
    name: path.relative(dir, f).replace(/\\/g, "/"),
    content: fs.readFileSync(f),
  }));
  return hashNamedBuffers(entries);
}

export function computeSrcTreeHash(srcDir = path.join(REPO_ROOT, "src")): string {
  return hashTree(srcDir, [".ts"]);
}

export function computeMeasurementHash(repoRoot = REPO_ROOT): string {
  return hashFileList(repoRoot, HASH_FILE_GROUPS.measurement);
}

export function computeEvaluatorHash(repoRoot = REPO_ROOT): string {
  return hashFileList(repoRoot, HASH_FILE_GROUPS.evaluator);
}

export function computeVerifierHash(repoRoot = REPO_ROOT): string {
  return hashFileList(repoRoot, HASH_FILE_GROUPS.verifier);
}

export function computeReportingHash(repoRoot = REPO_ROOT): string {
  return hashFileList(repoRoot, HASH_FILE_GROUPS.reporting);
}

export function computeAllBenchmarkHashes(repoRoot = REPO_ROOT): BenchmarkHashes {
  return {
    hashSchemaVersion: HASH_SCHEMA_VERSION,
    srcHash: computeSrcTreeHash(path.join(repoRoot, "src")),
    measurementHash: computeMeasurementHash(repoRoot),
    evaluatorHash: computeEvaluatorHash(repoRoot),
    verifierHash: computeVerifierHash(repoRoot),
    reportingHash: computeReportingHash(repoRoot),
  };
}

function gitShowBlob(commit: string, relPath: string, repoRoot: string): Buffer {
  return execFileSync("git", ["show", `${commit}:${relPath}`], {
    cwd: repoRoot,
    maxBuffer: 32 * 1024 * 1024,
  });
}

/**
 * 指定された過去の Git コミットから直接ファイル内容を取得し、
 * 責務別ハッシュ定義に従って各ハッシュを再計算する（現在の作業ツリーには一切依存しない）。
 */
export function computeHashesFromGitCommit(
  commit: string,
  repoRoot = REPO_ROOT,
): BenchmarkHashes {
  const srcListRaw = execFileSync("git", ["ls-tree", "-r", "--name-only", commit, "--", "src/"], {
    cwd: repoRoot,
    encoding: "utf8",
    maxBuffer: 16 * 1024 * 1024,
  });
  const srcFiles = srcListRaw
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter((s) => s.endsWith(".ts"));
  const srcEntries = srcFiles.map((rel) => ({
    name: rel.replace(/^src\//, ""),
    content: gitShowBlob(commit, rel, repoRoot),
  }));

  const hashGroupFromGit = (relPaths: readonly string[]): string =>
    hashNamedBuffers(
      relPaths.map((rel) => ({
        name: rel,
        content: gitShowBlob(commit, rel, repoRoot),
      })),
    );

  return {
    hashSchemaVersion: HASH_SCHEMA_VERSION,
    srcHash: hashNamedBuffers(srcEntries),
    measurementHash: hashGroupFromGit(HASH_FILE_GROUPS.measurement),
    evaluatorHash: hashGroupFromGit(HASH_FILE_GROUPS.evaluator),
    verifierHash: hashGroupFromGit(HASH_FILE_GROUPS.verifier),
    reportingHash: hashGroupFromGit(HASH_FILE_GROUPS.reporting),
  };
}
