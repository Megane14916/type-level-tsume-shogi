import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import {
  detectOutOfMemory,
  extractErrorCodes,
  parseEmittedTypeLiteral,
  parseExtendedDiagnostics,
} from "./diagnostics.ts";
import {
  DEFAULT_ALGORITHM,
  type SearchConfig,
  type TscDiagnostics,
} from "./types.ts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = path.resolve(__dirname, "../..");

let cachedTscCmd: { command: string; prefixArgs: string[] } | null = null;

export async function resolveTscCommand(): Promise<{
  command: string;
  prefixArgs: string[];
}> {
  if (cachedTscCmd) return cachedTscCmd;
  const getExePathFile = path.join(
    REPO_ROOT,
    "node_modules",
    "typescript",
    "lib",
    "getExePath.js",
  );
  if (fs.existsSync(getExePathFile)) {
    try {
      const mod = await import(pathToFileURL(getExePathFile).href);
      const exe = typeof mod.default === "function" ? mod.default() : null;
      if (typeof exe === "string" && fs.existsSync(exe)) {
        cachedTscCmd = { command: exe, prefixArgs: [] };
        return cachedTscCmd;
      }
    } catch {
      // Fallback below
    }
  }
  const tscBin = path.join(REPO_ROOT, "node_modules", "typescript", "bin", "tsc");
  cachedTscCmd = { command: process.execPath, prefixArgs: [tscBin] };
  return cachedTscCmd;
}

export async function getTypeScriptVersion(): Promise<string> {
  const { command, prefixArgs } = await resolveTscCommand();
  const res = spawnSync(command, [...prefixArgs, "--version"], {
    encoding: "utf8",
  });
  return (res.stdout || "").trim().replace(/^Version\s+/, "");
}

function killProcessTree(pid: number): void {
  if (process.platform === "win32") {
    spawnSync("taskkill", ["/PID", String(pid), "/T", "/F"], {
      stdio: "ignore",
    });
  } else {
    try {
      process.kill(-pid, "SIGKILL");
    } catch {
      try {
        process.kill(pid, "SIGKILL");
      } catch {
        // Already exited
      }
    }
  }
}

export type TscExecResult = {
  exitCode: number | null;
  signal: string | null;
  stdout: string;
  stderr: string;
  combined: string;
  diagnostics: TscDiagnostics;
  errorCodes: string[];
  timedOut: boolean;
  outOfMemory: boolean;
  processTimeMs: number;
};

export async function execTsc(
  args: string[],
  timeoutMs: number,
): Promise<TscExecResult> {
  const { command, prefixArgs } = await resolveTscCommand();
  const t0 = performance.now();

  return new Promise((resolve) => {
    const child = spawn(command, [...prefixArgs, ...args], {
      cwd: REPO_ROOT,
      stdio: ["ignore", "pipe", "pipe"],
      detached: process.platform !== "win32",
    });

    let stdout = "";
    let stderr = "";
    let timedOut = false;
    let settled = false;

    const timer =
      timeoutMs > 0
        ? setTimeout(() => {
            timedOut = true;
            if (child.pid !== undefined) {
              killProcessTree(child.pid);
            }
          }, timeoutMs)
        : null;

    child.stdout.setEncoding("utf8");
    child.stderr.setEncoding("utf8");
    child.stdout.on("data", (chunk: string) => {
      stdout += chunk;
    });
    child.stderr.on("data", (chunk: string) => {
      stderr += chunk;
    });

    const finish = (exitCode: number | null, signal: string | null) => {
      if (settled) return;
      settled = true;
      if (timer) clearTimeout(timer);
      const processTimeMs = Math.round((performance.now() - t0) * 100) / 100;
      const combined = `${stdout}\n${stderr}`;
      const diagnostics = parseExtendedDiagnostics(combined);
      const errorCodes = extractErrorCodes(combined);
      const outOfMemory = !timedOut && detectOutOfMemory(combined, exitCode, signal);
      resolve({
        exitCode,
        signal,
        stdout,
        stderr,
        combined,
        diagnostics,
        errorCodes,
        timedOut,
        outOfMemory,
        processTimeMs,
      });
    };

    child.on("error", (err) => {
      stderr += `\nSpawn error: ${err.message}`;
      finish(-1, null);
    });
    child.on("close", (code, signal) => {
      finish(code, signal);
    });
  });
}

export const BASE_TSC_FLAGS = [
  "--ignoreConfig",
  "--strict",
  "--skipLibCheck",
  "--target",
  "ES2022",
  "--module",
  "ESNext",
  "--moduleResolution",
  "bundler",
  "--verbatimModuleSyntax",
];

/**
 * 性能測定専用の独立ファイル生成（余計な Expand や declaration 出力を混ぜない純粋計測）。
 * `_ForceEval` によって `Solve` 型の評価をコンパイラに確実に強制する。
 */
export function generatePerfBenchmarkSource(
  sfen: string,
  config: SearchConfig,
  srcImportPath: string,
): string {
  const algorithm = config.algorithm ?? DEFAULT_ALGORITHM;
  return [
    `import type { Solve } from ${JSON.stringify(srcImportPath)};`,
    "",
    `export type Answer = Solve<`,
    `  ${JSON.stringify(sfen)},`,
    `  {`,
    `    algorithm: ${JSON.stringify(algorithm)};`,
    `    maxDepth: ${config.maxDepth};`,
    `    maxNodes: ${config.maxNodes};`,
    `    fillDefenderHand: ${config.fillDefenderHand};`,
    `    rules: ${JSON.stringify(config.rules)};`,
    `    variations: ${config.variations};`,
    `  }`,
    `>;`,
    "",
    `// Force full evaluation of Solve result type without relying on expected answer`,
    `type _ForceStatus = Answer["status"] extends "__bench_never__" ? 1 : 0;`,
    `type _ForceSolution = Answer extends { solution: infer S extends readonly string[] } ? S["length"] : 0;`,
    `export type _ForceEval = readonly [_ForceStatus, _ForceSolution];`,
    "",
  ].join("\n");
}

/**
 * 型評価結果抽出専用のラッパーソース（`--declaration --emitDeclarationOnly` で結果型を .d.ts に出力）。
 */
export function generateExtractWrapperSource(
  sfen: string,
  config: SearchConfig,
  srcImportPath: string,
): string {
  const algorithm = config.algorithm ?? DEFAULT_ALGORITHM;
  return [
    `import type { Solve } from ${JSON.stringify(srcImportPath)};`,
    "",
    `type Answer = Solve<`,
    `  ${JSON.stringify(sfen)},`,
    `  {`,
    `    algorithm: ${JSON.stringify(algorithm)};`,
    `    maxDepth: ${config.maxDepth};`,
    `    maxNodes: ${config.maxNodes};`,
    `    fillDefenderHand: ${config.fillDefenderHand};`,
    `    rules: ${JSON.stringify(config.rules)};`,
    `    variations: ${config.variations};`,
    `  }`,
    `>;`,
    "",
    `type Expand<T> = T extends readonly unknown[]`,
    `  ? { -readonly [K in keyof T]: Expand<T[K]> }`,
    `  : T extends object`,
    `    ? { -readonly [K in keyof T]: Expand<T[K]> }`,
    `    : T;`,
    "",
    `declare function __eval<T>(): T;`,
    `export const __RESULT__ = __eval<Expand<Answer>>();`,
    "",
  ].join("\n");
}

function findEmittedDts(outDir: string, baseName: string): string | null {
  if (!fs.existsSync(outDir)) return null;
  const target = `${baseName}.d.ts`;
  const stack = [outDir];
  while (stack.length > 0) {
    const dir = stack.pop()!;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) stack.push(full);
      else if (entry.name === target) return full;
    }
  }
  return null;
}

export async function runPerfCompile(
  tsFile: string,
  timeoutMs: number,
): Promise<TscExecResult> {
  return execTsc(
    [...BASE_TSC_FLAGS, "--noEmit", "--extendedDiagnostics", tsFile],
    timeoutMs,
  );
}

/**
 * 任意の型式 `export const __RESULT__ = __eval<...>();` を含む TS ファイルから
 * TypeScript 7.0.2 の `--declaration --emitDeclarationOnly` で厳密な結果オブジェクトを抽出する。
 */
export async function extractEvaluatedType(
  tsFile: string,
  outDir: string,
  timeoutMs: number,
): Promise<{
  ok: boolean;
  value: unknown;
  exec: TscExecResult;
  missingDts?: boolean;
  parseError?: string;
}> {
  fs.rmSync(outDir, { recursive: true, force: true });
  fs.mkdirSync(outDir, { recursive: true });

  const exec = await execTsc(
    [
      ...BASE_TSC_FLAGS,
      "--declaration",
      "--emitDeclarationOnly",
      "--noErrorTruncation",
      "--outDir",
      outDir,
      tsFile,
    ],
    timeoutMs,
  );

  if (exec.timedOut || exec.outOfMemory || exec.exitCode !== 0) {
    return { ok: false, value: null, exec };
  }

  const baseName = path.basename(tsFile, path.extname(tsFile));
  const dtsPath = findEmittedDts(outDir, baseName);
  if (!dtsPath) {
    return {
      ok: false,
      value: null,
      exec,
      missingDts: true,
      parseError: `Emitted declaration ${baseName}.d.ts not found in ${outDir}`,
    };
  }

  try {
    const dtsContent = fs.readFileSync(dtsPath, "utf8");
    const value = parseEmittedTypeLiteral(dtsContent);
    return { ok: true, value, exec };
  } catch (err) {
    return {
      ok: false,
      value: null,
      exec,
      missingDts: false,
      parseError: err instanceof Error ? err.message : String(err),
    };
  }
}
