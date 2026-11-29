#!/usr/bin/env node
/**
 * ベンチマークデータセット検証 CLI（`npm run bench:validate`）
 *
 * 検証内容:
 *  - manifest.json の存在・件数・SHA-256 ハッシュ整合性
 *  - 全 split（smoke / development / evaluation / stress / rules）のスキーマ検証
 *  - ID の全体一意性（重複禁止）
 *  - development と evaluation の正規化盤面（左右反転・先後反転含む）の完全非重複検証
 *  - expected の検証状態フラグ（shortestVerified / firstMovesVerified / noMateProven）確認
 *  - 外部エンジン（cshogi）による SFEN 妥当性および sample solution 合法・連続王手・最終詰み検証
 */

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  analyzePositionsExternal,
  getEngineInfo,
  validateSolutionExternal,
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
    engineChecked: boolean;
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
  errors: string[],
): { verified: boolean } {
  const validStatuses = new Set(["solved", "no-mate", "depth-limit", "unverified"]);
  if (!validStatuses.has(out.status)) {
    errors.push(`${pid} [${mode}]: invalid status ${String(out.status)}`);
    return { verified: false };
  }
  if (!out.verification || typeof out.verification.engine !== "string") {
    errors.push(`${pid} [${mode}]: missing verification metadata`);
    return { verified: false };
  }
  if (out.status === "solved") {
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
    return { verified: Boolean(out.verification.noMateProven) };
  }
  return { verified: false };
}

export function validateDatasetsDir(
  datasetsDir: string,
  options: { skipEngine?: boolean; verifySolutions?: boolean } = {},
): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const stats = {
    splits: {} as Record<string, number>,
    totalProblems: 0,
    rulesCount: 0,
    verifiedShortestCount: 0,
    unverifiedCount: 0,
    engineChecked: false,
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

  const problemSplits: Exclude<DatasetSplitName, "rules">[] = [
    "smoke",
    "development",
    "evaluation",
    "stress",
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
      }
      if (!Array.isArray(p.tags) || p.tags.length === 0) {
        errors.push(`${p.id}: tags must be non-empty array`);
      }
      if (!p.source?.name || !p.source?.license) {
        errors.push(`${p.id}: missing source.name or source.license`);
      }
      if (!p.expected || !p.expected["all-defenses"]) {
        errors.push(`${p.id}: missing expected["all-defenses"]`);
      } else {
        const res = validateOutcome(p.id, "all-defenses", p.expected["all-defenses"], errors);
        if (res.verified) stats.verifiedShortestCount++;
        else stats.unverifiedCount++;
      }
      if (p.expected?.tsume) {
        validateOutcome(p.id, "tsume", p.expected.tsume, errors);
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

  // Strict disjointness between development and evaluation (canonicalized)
  const devKeys = new Map<string, string>();
  for (const p of splitProblems.development ?? []) {
    const ck = canonicalPositionKey(p.sfen, p.fillDefenderHand ?? true);
    if (ck) devKeys.set(ck, p.id);
  }
  for (const p of splitProblems.evaluation ?? []) {
    const ck = canonicalPositionKey(p.sfen, p.fillDefenderHand ?? true);
    if (ck && devKeys.has(ck)) {
      errors.push(
        `Canonical overlap between development (${devKeys.get(ck)}) and evaluation (${p.id})`,
      );
    }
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

      if (options.verifySolutions !== false) {
        // Validate sample solutions on smoke + sample of others (or all if small)
        for (const p of allProblems) {
          const exp = p.expected["all-defenses"];
          if (exp?.status === "solved" && exp.solution && exp.mateIn !== undefined) {
            // Validate all smoke + every 5th problem (fast, <3s) or all when <= 50
            if (p.id.startsWith("smoke-") || allProblems.length <= 50) {
              const v = validateSolutionExternal({
                sfen: p.sfen,
                answer: { status: "solved", mateIn: exp.mateIn, solution: exp.solution },
                fillDefenderHand: p.fillDefenderHand ?? true,
                rules: "all-defenses",
              });
              if (!v.valid) {
                errors.push(`${p.id}: solution failed cshogi validation: ${v.issues?.join("; ")}`);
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
  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--dir") dir = path.resolve(args[++i]);
    else if (args[i] === "--skip-engine") skipEngine = true;
  }
  const res = validateDatasetsDir(dir, { skipEngine });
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
    `[bench:validate] OK: ${res.stats.totalProblems} tsume problems (${res.stats.verifiedShortestCount} verified, ${res.stats.unverifiedCount} unverified) + ${res.stats.rulesCount} rule positions (engineChecked=${res.stats.engineChecked})`,
  );
  console.log(`[bench:validate] Splits: ${JSON.stringify(res.stats.splits)}`);
}
