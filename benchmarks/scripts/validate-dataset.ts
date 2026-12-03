#!/usr/bin/env node
/**
 * ベンチマークデータセット検証 CLI（`npm run bench:validate` / `npm run bench:reverify`）
 *
 * モード:
 *  - 標準（軽量検証）: manifest SHA-256、スキーマ、ID 一意性、dev/eval 非重複、検証フラグ内訳、
 *    外部エンジン利用可能時の SFEN 妥当性および smoke 手順検証
 *  - `--reverify-all`（全件再検証）: 全問題について外部エンジンで代表手順・最適性・期待値を実際に再検証し、
 *    フラグの存在と実再検証を明確に区別して結果を保存する（Section 9.4）
 */

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  analyzePositionsExternal,
  getEngineInfo,
  validateSolutionsExternal,
  verifyTsumeExternal,
} from "../reference/adapter.ts";
import type {
  DatasetManifest,
  DatasetProblem,
  DatasetSplitName,
  RuleExpectedOutcome,
  RuleVerificationItem,
} from "./types.ts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BENCH_DIR = path.resolve(__dirname, "..");
const DEFAULT_DATASETS_DIR = path.join(BENCH_DIR, "datasets");

export type VerificationStateBreakdown = {
  sfenSyntaxValid: number;
  expectedSolvedTotal: number;
  forcedMateProven: number;
  shortestVerified: number;
  firstMovesVerified: number;
  expectedNoMateTotal: number;
  noMateProven: number;
  unverified: number;
};

export type ReverificationBreakdown = {
  mode: "none" | "smoke-solutions" | "all-solutions" | "full-ground-truth";
  checkedSolutions: number;
  representativeLineLegal: number;
  terminalCheckmate: number;
  intermediateOptimalityVerified: number;
  intermediateOptimalityUnverified: number;
  intermediateOptimalityMismatch: number;
  groundTruthRecomputed: boolean;
  forcedMateProven: number;
  shortestVerified: number;
  firstMovesVerified: number;
  noMateReverified: number;
  noMateProven: number;
  unverified: number;
  guaranteedChecks: string[];
  notGuaranteedChecks: string[];
  optimalityUnverifiedItems: Array<{ id: string; mode: string; reasons: string[] }>;
};

export type ValidationResult = {
  ok: boolean;
  errors: string[];
  warnings: string[];
  stats: {
    splits: Record<string, number>;
    totalProblems: number;
    rulesCount: number;
    verifiedShortestCount: number;
    unverifiedCount: number;
    breakdown: VerificationStateBreakdown;
    reverification: ReverificationBreakdown;
    engineChecked: boolean;
    reverifiedSolutionsCount: number;
    reverifiedGroundTruthCount: number;
  };
};

function sha256File(filePath: string): string {
  const h = crypto.createHash("sha256");
  h.update(fs.readFileSync(filePath));
  return h.digest("hex");
}

function parseSfenBoard(sfen: string): {
  grid: (string | null)[][];
  turn: string;
  hands: Record<string, number>;
} | null {
  const parts = sfen.trim().split(/\s+/);
  if (parts.length < 3) return null;
  const rows = parts[0].split("/");
  if (rows.length !== 9) return null;
  const grid: (string | null)[][] = Array.from({ length: 9 }, () =>
    Array<string | null>(9).fill(null),
  );
  for (let r = 0; r < 9; r++) {
    let c = 0;
    const row = rows[r];
    for (let i = 0; i < row.length; i++) {
      const ch = row[i];
      if (ch >= "1" && ch <= "9") {
        c += Number(ch);
      } else if (ch === "+") {
        if (i + 1 >= row.length || c >= 9) return null;
        grid[r][c] = "+" + row[++i];
        c++;
      } else if (/^[PLNSGBRKplnsgbrk]$/.test(ch)) {
        if (c >= 9) return null;
        grid[r][c] = ch;
        c++;
      } else {
        return null;
      }
    }
    if (c !== 9) return null;
  }
  const turn = parts[1];
  if (turn !== "b" && turn !== "w") return null;
  const hands: Record<string, number> = {};
  if (parts[2] !== "-") {
    let num = "";
    for (const ch of parts[2]) {
      if (ch >= "0" && ch <= "9") {
        num += ch;
      } else if (/^[PLNSGBRplnsgbr]$/.test(ch)) {
        hands[ch] = (hands[ch] ?? 0) + (num ? Number(num) : 1);
        num = "";
      } else {
        return null;
      }
    }
    if (num) return null;
  }
  return { grid, turn, hands };
}

function flipColor(p: string | null): string | null {
  if (!p) return null;
  const flipChar = (c: string) => (c === c.toUpperCase() ? c.toLowerCase() : c.toUpperCase());
  return p.startsWith("+") ? "+" + flipChar(p[1]) : flipChar(p);
}

function serializeGrid(
  grid: (string | null)[][],
  turn: string,
  hands: Record<string, number>,
): string {
  const rows: string[] = [];
  for (let r = 0; r < 9; r++) {
    let empty = 0;
    let s = "";
    for (let c = 0; c < 9; c++) {
      const p = grid[r][c];
      if (!p) {
        empty++;
      } else {
        if (empty) {
          s += String(empty);
          empty = 0;
        }
        s += p;
      }
    }
    if (empty) s += String(empty);
    rows.push(s);
  }
  const order = ["R", "B", "G", "S", "N", "L", "P", "r", "b", "g", "s", "n", "l", "p"];
  const hParts: string[] = [];
  for (const k of order) {
    const cnt = hands[k] ?? 0;
    if (cnt === 1) hParts.push(k);
    else if (cnt > 1) hParts.push(`${cnt}${k}`);
  }
  return `${rows.join("/")} ${turn} ${hParts.length ? hParts.join("") : "-"}`;
}

export function canonicalPositionKey(sfen: string, fillDefenderHand: boolean): string | null {
  const parsed = parseSfenBoard(sfen);
  if (!parsed) return null;
  const variants: string[] = [];
  for (const doFlip of [false, true]) {
    for (const doMirror of [false, true]) {
      const g2: (string | null)[][] = Array.from({ length: 9 }, () =>
        Array<string | null>(9).fill(null),
      );
      for (let r = 0; r < 9; r++) {
        for (let c = 0; c < 9; c++) {
          const nr = doFlip ? 8 - r : r;
          let nc = doFlip ? 8 - c : c;
          if (doMirror) nc = 8 - nc;
          g2[nr][nc] = doFlip ? flipColor(parsed.grid[r][c]) : parsed.grid[r][c];
        }
      }
      const t2 = doFlip ? (parsed.turn === "b" ? "w" : "b") : parsed.turn;
      const h2: Record<string, number> = {};
      for (const [k, v] of Object.entries(parsed.hands)) {
        const nk = doFlip ? (k === k.toUpperCase() ? k.toLowerCase() : k.toUpperCase()) : k;
        h2[nk] = v;
      }
      variants.push(serializeGrid(g2, t2, h2));
    }
  }
  variants.sort();
  return `${fillDefenderHand ? "fill" : "raw"}|${variants[0]}`;
}

function validateOutcome(
  pid: string,
  mode: string,
  out: RuleExpectedOutcome,
  probFill: boolean,
  errors: string[],
  breakdown?: VerificationStateBreakdown,
): { verified: boolean } {
  const validStatuses = new Set(["solved", "no-mate", "depth-limit", "unverified"]);
  if (!validStatuses.has(out.status)) {
    errors.push(`${pid} [${mode}]: invalid status ${String(out.status)}`);
    return { verified: false };
  }
  if (out.fillDefenderHand !== undefined && out.fillDefenderHand !== probFill) {
    errors.push(
      `${pid} [${mode}]: expected.fillDefenderHand (${out.fillDefenderHand}) !== problem.fillDefenderHand (${probFill})`,
    );
  }
  if (!out.verification || typeof out.verification.engine !== "string") {
    errors.push(`${pid} [${mode}]: missing verification metadata`);
    return { verified: false };
  }
  if (out.status === "solved") {
    if (breakdown) {
      breakdown.expectedSolvedTotal++;
      if (out.verification.forcedMateProven ?? out.verification.shortestVerified) {
        breakdown.forcedMateProven++;
      }
      if (out.verification.shortestVerified) breakdown.shortestVerified++;
      if (out.verification.firstMovesVerified) breakdown.firstMovesVerified++;
      if (!out.verification.shortestVerified) breakdown.unverified++;
    }
    if (
      typeof out.mateIn !== "number" ||
      !Number.isInteger(out.mateIn) ||
      out.mateIn <= 0 ||
      out.mateIn % 2 !== 1
    ) {
      errors.push(`${pid} [${mode}]: solved mateIn must be positive odd integer, got ${out.mateIn}`);
    }
    if (!Array.isArray(out.firstMoves) || out.firstMoves.length === 0) {
      errors.push(`${pid} [${mode}]: solved missing non-empty firstMoves`);
    }
    if (out.solution && out.mateIn !== undefined && out.solution.length !== out.mateIn) {
      errors.push(
        `${pid} [${mode}]: solution length ${out.solution.length} != mateIn ${out.mateIn}`,
      );
    }
    return { verified: Boolean(out.verification.shortestVerified) };
  }
  if (out.status === "no-mate") {
    if (breakdown) {
      breakdown.expectedNoMateTotal++;
      if (out.verification.noMateProven) breakdown.noMateProven++;
      else breakdown.unverified++;
    }
    return { verified: Boolean(out.verification.noMateProven) };
  }
  if (breakdown) breakdown.unverified++;
  return { verified: false };
}

export function validateDatasetsDir(
  datasetsDir: string,
  options: {
    skipEngine?: boolean;
    verifySolutions?: boolean;
    reverifyAll?: boolean;
    reverifyGroundTruth?: boolean;
  } = {},
): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const breakdown: VerificationStateBreakdown = {
    sfenSyntaxValid: 0,
    expectedSolvedTotal: 0,
    forcedMateProven: 0,
    shortestVerified: 0,
    firstMovesVerified: 0,
    expectedNoMateTotal: 0,
    noMateProven: 0,
    unverified: 0,
  };
  const reverification: ReverificationBreakdown = {
    mode: "none",
    checkedSolutions: 0,
    representativeLineLegal: 0,
    terminalCheckmate: 0,
    intermediateOptimalityVerified: 0,
    intermediateOptimalityUnverified: 0,
    intermediateOptimalityMismatch: 0,
    groundTruthRecomputed: false,
    forcedMateProven: 0,
    shortestVerified: 0,
    firstMovesVerified: 0,
    noMateReverified: 0,
    noMateProven: 0,
    unverified: 0,
    guaranteedChecks: [],
    notGuaranteedChecks: [
      "representative-line-legality",
      "terminal-checkmate",
      "intermediate-minimax-optimality",
      "forced-mate-recomputation",
      "shortest-mateIn-recomputation",
      "all-shortest-firstMoves-recomputation",
      "no-mate-recomputation",
    ],
    optimalityUnverifiedItems: [],
  };
  const stats = {
    splits: {} as Record<string, number>,
    totalProblems: 0,
    rulesCount: 0,
    verifiedShortestCount: 0,
    unverifiedCount: 0,
    breakdown,
    reverification,
    engineChecked: false,
    reverifiedSolutionsCount: 0,
    reverifiedGroundTruthCount: 0,
  };

  const manifestPath = path.join(datasetsDir, "manifest.json");
  if (!fs.existsSync(manifestPath)) {
    errors.push(`Missing manifest.json at ${manifestPath}`);
    return { ok: false, errors, warnings, stats };
  }

  let manifest: DatasetManifest;
  try {
    manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8")) as DatasetManifest;
  } catch (e) {
    errors.push(`Failed to parse manifest.json: ${(e as Error).message}`);
    return { ok: false, errors, warnings, stats };
  }

  const requiredSplits: Exclude<DatasetSplitName, "rules">[] = [
    "smoke",
    "development",
    "evaluation",
    "stress",
  ];
  const optionalSplits: Exclude<DatasetSplitName, "rules">[] = ["standard-dev", "standard-eval"];
  const problemSplits: Exclude<DatasetSplitName, "rules">[] = [
    ...requiredSplits,
    ...optionalSplits.filter((s) => Boolean(manifest.splits?.[s])),
  ];

  const allIds = new Set<string>();
  const splitProblems: Record<string, DatasetProblem[]> = {};

  for (const split of problemSplits) {
    const meta = manifest.splits?.[split];
    if (!meta) {
      errors.push(`manifest.json missing split entry: ${split}`);
      continue;
    }
    const fpath = path.join(datasetsDir, meta.file);
    if (!fs.existsSync(fpath)) {
      errors.push(`Missing split file: ${fpath}`);
      continue;
    }
    const actualHash = sha256File(fpath);
    if (actualHash !== meta.sha256) {
      errors.push(
        `SHA-256 mismatch for ${meta.file}: manifest=${meta.sha256.slice(0, 12)}, actual=${actualHash.slice(0, 12)}`,
      );
    }

    let items: DatasetProblem[];
    try {
      items = JSON.parse(fs.readFileSync(fpath, "utf8")) as DatasetProblem[];
    } catch (e) {
      errors.push(`Failed to parse ${meta.file}: ${(e as Error).message}`);
      continue;
    }
    if (!Array.isArray(items)) {
      errors.push(`${meta.file} must be a JSON array`);
      continue;
    }
    if (items.length !== meta.count) {
      errors.push(`Count mismatch for ${meta.file}: manifest=${meta.count}, actual=${items.length}`);
    }

    splitProblems[split] = items;
    stats.splits[split] = items.length;
    stats.totalProblems += items.length;

    const isStandardSplit = split.startsWith("standard-");
    for (const p of items) {
      if (!p.id || typeof p.id !== "string") {
        errors.push(`${split}: problem missing string id`);
        continue;
      }
      if (allIds.has(p.id)) {
        errors.push(`Duplicate problem id across datasets: ${p.id}`);
      }
      allIds.add(p.id);

      if (!p.sfen || !parseSfenBoard(p.sfen)) {
        errors.push(`${p.id}: invalid SFEN syntax: ${p.sfen}`);
      } else {
        breakdown.sfenSyntaxValid++;
      }
      if (!Array.isArray(p.tags) || p.tags.length === 0) {
        errors.push(`${p.id}: tags must be non-empty array`);
      }
      if (!p.source?.name || !p.source?.license) {
        errors.push(`${p.id}: missing source.name or source.license`);
      }

      const probFill = p.fillDefenderHand ?? true;
      if (isStandardSplit && probFill !== true) {
        errors.push(`${p.id}: standard tsume dataset must use fillDefenderHand=true`);
      }

      const primaryMode = isStandardSplit && p.expected?.tsume ? "tsume" : "all-defenses";
      const primaryOutcome = p.expected?.[primaryMode];
      if (!primaryOutcome) {
        errors.push(`${p.id}: missing primary expected["${primaryMode}"]`);
      } else {
        const res = validateOutcome(p.id, primaryMode, primaryOutcome, probFill, errors, breakdown);
        if (res.verified) stats.verifiedShortestCount++;
        else stats.unverifiedCount++;
      }
      const secondaryMode = primaryMode === "tsume" ? "all-defenses" : "tsume";
      if (p.expected?.[secondaryMode]) {
        validateOutcome(p.id, secondaryMode, p.expected[secondaryMode]!, probFill, errors);
      }
    }
  }

  // Validate rules.json
  const rulesMeta = manifest.splits?.rules;
  if (!rulesMeta) {
    errors.push(`manifest.json missing split entry: rules`);
  } else {
    const rpath = path.join(datasetsDir, rulesMeta.file);
    if (!fs.existsSync(rpath)) {
      errors.push(`Missing rules file: ${rpath}`);
    } else {
      const actualHash = sha256File(rpath);
      if (actualHash !== rulesMeta.sha256) {
        errors.push(`SHA-256 mismatch for ${rulesMeta.file}`);
      }
      const ritems = JSON.parse(fs.readFileSync(rpath, "utf8")) as RuleVerificationItem[];
      stats.rulesCount = ritems.length;
      stats.splits["rules"] = ritems.length;
      if (ritems.length !== rulesMeta.count) {
        errors.push(`Count mismatch for rules.json: manifest=${rulesMeta.count}, actual=${ritems.length}`);
      }
      const ruleIds = new Set<string>();
      for (const r of ritems) {
        if (!r.id || ruleIds.has(r.id)) {
          errors.push(`rules.json: missing or duplicate id ${r.id}`);
        }
        ruleIds.add(r.id);
        if (!r.sfen || !parseSfenBoard(r.sfen)) {
          errors.push(`rules.json ${r.id}: invalid SFEN syntax: ${r.sfen}`);
        }
      }
    }
  }

  // Strict disjointness: development vs evaluation AND standard-dev vs standard-eval
  const checkDisjoint = (splitA: string, splitB: string, checkTemplateDisjoint = false) => {
    const keysA = new Map<string, string>();
    const templatesA = new Set<string>();
    for (const p of splitProblems[splitA] ?? []) {
      const ck = canonicalPositionKey(p.sfen, p.fillDefenderHand ?? true);
      if (ck) keysA.set(ck, p.id);
      if (p.template) templatesA.add(p.template);
    }
    for (const p of splitProblems[splitB] ?? []) {
      const ck = canonicalPositionKey(p.sfen, p.fillDefenderHand ?? true);
      if (ck && keysA.has(ck)) {
        errors.push(`Canonical overlap between ${splitA} (${keysA.get(ck)}) and ${splitB} (${p.id})`);
      }
      if (checkTemplateDisjoint && p.template && templatesA.has(p.template)) {
        errors.push(`Template overlap between ${splitA} and ${splitB}: '${p.template}' (${p.id})`);
      }
    }
  };

  checkDisjoint("development", "evaluation", false);
  if (splitProblems["standard-dev"] && splitProblems["standard-eval"]) {
    checkDisjoint("standard-dev", "standard-eval", true);
  }

  // Optional external engine checks (cshogi)
  if (!options.skipEngine) {
    let engineAvailable = false;
    try {
      getEngineInfo();
      engineAvailable = true;
    } catch {
      warnings.push("External shogi engine (cshogi) unavailable; skipping engine-level SFEN/solution checks");
    }

    if (engineAvailable) {
      stats.engineChecked = true;
      const allProblems = problemSplits.flatMap((s) => splitProblems[s] ?? []);
      const sfenCheck = analyzePositionsExternal(
        allProblems.map((p) => ({ sfen: p.sfen })),
        false,
      );
      for (let i = 0; i < allProblems.length; i++) {
        if (!sfenCheck[i]?.isOk) {
          errors.push(`${allProblems[i].id}: cshogi rejected SFEN (${allProblems[i].sfen})`);
        }
      }

      if (options.reverifyAll || options.reverifyGroundTruth) {
        reverification.mode = options.reverifyGroundTruth ? "full-ground-truth" : "all-solutions";
        reverification.groundTruthRecomputed = Boolean(options.reverifyGroundTruth);
        reverification.guaranteedChecks = [
          "sfen-syntax-cshogi",
          "representative-line-legality",
          "continuous-check",
          "terminal-checkmate",
          "intermediate-minimax-optimality (counted only when optimalityStatus==='verified')",
          "no-mate-proof (all-defenses)",
          ...(options.reverifyGroundTruth
            ? [
                "independent-forced-mate-recomputation",
                "independent-shortest-mateIn-recomputation",
                "independent-all-shortest-firstMoves-recomputation",
              ]
            : []),
        ];
        reverification.notGuaranteedChecks = options.reverifyGroundTruth
          ? ["intermediate-optimality-when-engine-budget-exceeded (listed in optimalityUnverifiedItems)"]
          : [
              "independent-forced-mate-recomputation (use --reverify-ground-truth)",
              "independent-shortest-mateIn-recomputation (use --reverify-ground-truth)",
              "independent-all-shortest-firstMoves-recomputation (use --reverify-ground-truth)",
              "intermediate-optimality-when-engine-budget-exceeded (listed in optimalityUnverifiedItems)",
            ];

        // External re-verification of EVERY problem's representative solution
        const solBatchItems: Array<{
          pid: string;
          mode: "all-defenses" | "tsume";
          expectedMateIn: number;
          expectedFirstMoves: string[];
          payload: {
            sfen: string;
            answer: { status: "solved"; mateIn: number; solution: string[]; firstMoves?: string[] };
            fillDefenderHand: boolean;
            rules: "all-defenses" | "tsume";
          };
        }> = [];
        for (const p of allProblems) {
          for (const mode of ["all-defenses", "tsume"] as const) {
            const exp = p.expected[mode];
            if (exp?.status === "solved" && exp.solution && exp.mateIn !== undefined) {
              solBatchItems.push({
                pid: p.id,
                mode,
                expectedMateIn: exp.mateIn,
                expectedFirstMoves: exp.firstMoves ?? [],
                payload: {
                  sfen: p.sfen,
                  answer: {
                    status: "solved",
                    mateIn: exp.mateIn,
                    solution: exp.solution,
                    firstMoves: exp.firstMoves,
                  },
                  fillDefenderHand: p.fillDefenderHand ?? true,
                  rules: mode,
                },
              });
            }
          }
        }
        // Validate in chunks of 40 to keep adapter responsive
        for (let off = 0; off < solBatchItems.length; off += 40) {
          const chunk = solBatchItems.slice(off, off + 40);
          const vals = validateSolutionsExternal(chunk.map((c) => c.payload));
          for (let j = 0; j < chunk.length; j++) {
            const v = vals[j];
            stats.reverifiedSolutionsCount++;
            reverification.checkedSolutions++;
            if (!v?.valid) {
              if (v?.optimalityStatus === "mismatch") {
                reverification.intermediateOptimalityMismatch++;
              }
              errors.push(
                `${chunk[j].pid} [${chunk[j].mode}]: solution re-verification failed: ${v?.issues?.join("; ")}`,
              );
            } else {
              reverification.representativeLineLegal++;
              reverification.terminalCheckmate++;
              if (v.optimalityStatus === "verified") {
                reverification.intermediateOptimalityVerified++;
              } else if (v.optimalityStatus === "mismatch") {
                reverification.intermediateOptimalityMismatch++;
                errors.push(
                  `${chunk[j].pid} [${chunk[j].mode}]: intermediate optimality mismatch: ${v.issues?.join("; ")}`,
                );
              } else {
                // NEVER count optimalityStatus === "unverified" as fully verified!
                reverification.intermediateOptimalityUnverified++;
                reverification.unverified++;
                const reasons = v.optimalityUnverifiedReasons ?? ["optimality check unverified"];
                reverification.optimalityUnverifiedItems.push({
                  id: chunk[j].pid,
                  mode: chunk[j].mode,
                  reasons,
                });
                warnings.push(
                  `${chunk[j].pid} [${chunk[j].mode}]: representative line legal & checkmate, but intermediate optimality is unverified (${reasons.join("; ")})`,
                );
              }
            }
          }
        }

        // Optional full ground-truth recomputation (--reverify-ground-truth):
        // independently re-proves forced mate, shortest mateIn, and all shortest firstMoves.
        if (options.reverifyGroundTruth) {
          for (let off = 0; off < solBatchItems.length; off += 20) {
            const chunk = solBatchItems.slice(off, off + 20);
            const gtRes = verifyTsumeExternal(
              chunk.map((c) => ({
                sfen: c.payload.sfen,
                rules: c.mode,
                fillDefenderHand: c.payload.fillDefenderHand,
                maxDepth: c.expectedMateIn,
                maxNodes: 200_000,
              })),
            );
            for (let j = 0; j < chunk.length; j++) {
              const r = gtRes[j];
              stats.reverifiedGroundTruthCount++;
              if (r?.status === "solved" && r.verification) {
                if (r.verification.forcedMateProven ?? r.verification.shortestVerified) {
                  reverification.forcedMateProven++;
                }
                if (r.verification.shortestVerified) {
                  reverification.shortestVerified++;
                } else {
                  reverification.unverified++;
                }
                if (r.verification.firstMovesVerified) {
                  reverification.firstMovesVerified++;
                }
                if (r.mateIn !== chunk[j].expectedMateIn) {
                  errors.push(
                    `${chunk[j].pid} [${chunk[j].mode}]: recomputed mateIn=${r.mateIn} !== saved mateIn=${chunk[j].expectedMateIn}`,
                  );
                }
                if (
                  r.verification.firstMovesVerified &&
                  r.firstMoves &&
                  chunk[j].expectedFirstMoves.length > 0 &&
                  JSON.stringify([...r.firstMoves].sort()) !==
                    JSON.stringify([...chunk[j].expectedFirstMoves].sort())
                ) {
                  errors.push(
                    `${chunk[j].pid} [${chunk[j].mode}]: recomputed firstMoves=${JSON.stringify(r.firstMoves)} !== saved=${JSON.stringify(chunk[j].expectedFirstMoves)}`,
                  );
                }
              } else {
                reverification.unverified++;
                warnings.push(
                  `${chunk[j].pid} [${chunk[j].mode}]: full ground-truth recomputation did not complete (status=${r?.status ?? "unknown"})`,
                );
              }
            }
          }
        }

        // Re-verify no-mate proofs on all expected no-mate problems
        const nomateProbs = allProblems.filter(
          (p) => p.expected["all-defenses"]?.status === "no-mate",
        );
        if (nomateProbs.length > 0) {
          const reverified = verifyTsumeExternal(
            nomateProbs.map((p) => ({
              sfen: p.sfen,
              rules: "all-defenses" as const,
              fillDefenderHand: p.fillDefenderHand ?? true,
              maxDepth: 25,
              maxNodes: 200_000,
            })),
          );
          for (let j = 0; j < nomateProbs.length; j++) {
            stats.reverifiedGroundTruthCount++;
            reverification.noMateReverified++;
            if (reverified[j]?.status !== "no-mate" || !reverified[j]?.verification?.noMateProven) {
              errors.push(
                `${nomateProbs[j].id}: no-mate re-verification failed (got status=${reverified[j]?.status})`,
              );
            } else {
              reverification.noMateProven++;
            }
          }
        }
      } else if (options.verifySolutions !== false) {
        // Lightweight mode: validate all smoke solutions in both modes
        reverification.mode = "smoke-solutions";
        reverification.guaranteedChecks = [
          "sfen-syntax-cshogi (all splits)",
          "smoke representative-line-legality",
          "smoke continuous-check",
          "smoke terminal-checkmate",
          "smoke intermediate-minimax-optimality (when optimalityStatus==='verified')",
        ];
        reverification.notGuaranteedChecks = [
          "non-smoke representative-line re-verification (use --reverify-all)",
          "independent-forced-mate/shortest/firstMoves-recomputation (use --reverify-ground-truth)",
          "no-mate re-verification (use --reverify-all)",
        ];
        const smokeProbs = splitProblems.smoke ?? [];
        const batch: Array<{
          pid: string;
          mode: "all-defenses" | "tsume";
          payload: {
            sfen: string;
            answer: { status: "solved"; mateIn: number; solution: string[]; firstMoves?: string[] };
            fillDefenderHand: boolean;
            rules: "all-defenses" | "tsume";
          };
        }> = [];
        for (const p of smokeProbs) {
          for (const mode of ["all-defenses", "tsume"] as const) {
            const exp = p.expected[mode];
            if (exp?.status === "solved" && exp.solution && exp.mateIn !== undefined) {
              batch.push({
                pid: p.id,
                mode,
                payload: {
                  sfen: p.sfen,
                  answer: {
                    status: "solved",
                    mateIn: exp.mateIn,
                    solution: exp.solution,
                    firstMoves: exp.firstMoves,
                  },
                  fillDefenderHand: p.fillDefenderHand ?? true,
                  rules: mode,
                },
              });
            }
          }
        }
        if (batch.length > 0) {
          const vals = validateSolutionsExternal(batch.map((b) => b.payload));
          for (let j = 0; j < batch.length; j++) {
            const v = vals[j];
            stats.reverifiedSolutionsCount++;
            reverification.checkedSolutions++;
            if (!v?.valid) {
              if (v?.optimalityStatus === "mismatch") {
                reverification.intermediateOptimalityMismatch++;
              }
              errors.push(
                `${batch[j].pid} [${batch[j].mode}]: solution failed cshogi validation: ${v?.issues?.join("; ")}`,
              );
            } else {
              reverification.representativeLineLegal++;
              reverification.terminalCheckmate++;
              if (v.optimalityStatus === "verified") {
                reverification.intermediateOptimalityVerified++;
              } else {
                reverification.intermediateOptimalityUnverified++;
                reverification.unverified++;
                reverification.optimalityUnverifiedItems.push({
                  id: batch[j].pid,
                  mode: batch[j].mode,
                  reasons: v.optimalityUnverifiedReasons ?? ["optimality check unverified"],
                });
              }
            }
          }
        }
      }
    }
  }

  return {
    ok: errors.length === 0,
    errors,
    warnings,
    stats,
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  let dir = DEFAULT_DATASETS_DIR;
  let skipEngine = false;
  let reverifyAll = false;
  let reverifyGroundTruth = false;
  let outReport = "";
  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--dir") dir = path.resolve(args[++i]);
    else if (args[i] === "--skip-engine") skipEngine = true;
    else if (args[i] === "--reverify-all") reverifyAll = true;
    else if (args[i] === "--reverify-ground-truth") reverifyGroundTruth = true;
    else if (args[i] === "--out") outReport = path.resolve(args[++i]);
  }
  const res = validateDatasetsDir(dir, { skipEngine, reverifyAll, reverifyGroundTruth });
  if (outReport) {
    fs.mkdirSync(path.dirname(outReport), { recursive: true });
    fs.writeFileSync(outReport, JSON.stringify(res, null, 2) + "\n", "utf8");
  }
  for (const w of res.warnings) {
    console.warn(`[bench:validate] WARN: ${w}`);
  }
  if (!res.ok) {
    for (const e of res.errors) {
      console.error(`[bench:validate] ERROR: ${e}`);
    }
    process.exit(1);
  }
  console.log(
    `[bench:validate] OK: ${res.stats.totalProblems} tsume problems (${res.stats.verifiedShortestCount} verified, ${res.stats.unverifiedCount} unverified) + ${res.stats.rulesCount} rule positions (engineChecked=${res.stats.engineChecked}, mode=${res.stats.reverification.mode}, checkedSolutions=${res.stats.reverification.checkedSolutions}, optVerified=${res.stats.reverification.intermediateOptimalityVerified}, optUnverified=${res.stats.reverification.intermediateOptimalityUnverified}, noMateProven=${res.stats.reverification.noMateProven})`,
  );
  console.log(`[bench:validate] Splits: ${JSON.stringify(res.stats.splits)}`);
  console.log(`[bench:validate] DatasetMetadataBreakdown: ${JSON.stringify(res.stats.breakdown)}`);
  console.log(`[bench:validate] ReverificationBreakdown: ${JSON.stringify(res.stats.reverification)}`);
}
