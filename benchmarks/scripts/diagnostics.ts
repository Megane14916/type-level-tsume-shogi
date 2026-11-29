import type {
  BenchmarkCategory,
  ExtractedSolveAnswer,
  RuleExpectedOutcome,
  TscDiagnostics,
} from "./types.ts";

const COMPILER_LIMIT_CODES = new Set(["TS2589", "TS2590", "TS2799", "TS2615"]);

export function emptyDiagnostics(): TscDiagnostics {
  return {
    files: null,
    lines: null,
    identifiers: null,
    symbols: null,
    types: null,
    instantiations: null,
    memoryUsedKB: null,
    memoryAllocs: null,
    configTimeSec: null,
    parseTimeSec: null,
    bindTimeSec: null,
    checkTimeSec: null,
    emitTimeSec: null,
    totalTimeSec: null,
  };
}

/**
 * `tsc --noEmit --extendedDiagnostics` の出力をパースする。
 * 取得できない指標は null として扱い、推定値で埋めない。
 */
export function parseExtendedDiagnostics(output: string): TscDiagnostics {
  const diag = emptyDiagnostics();
  const intMatch = (label: string): number | null => {
    const m = output.match(new RegExp(`^\\s*${label}:\\s*([0-9]+)\\s*$`, "m"));
    return m ? Number.parseInt(m[1], 10) : null;
  };
  const memMatch = (label: string): number | null => {
    const m = output.match(new RegExp(`^\\s*${label}:\\s*([0-9]+)K\\s*$`, "m"));
    return m ? Number.parseInt(m[1], 10) : null;
  };
  const secMatch = (label: string): number | null => {
    const m = output.match(
      new RegExp(`^\\s*${label}:\\s*([0-9]+(?:\\.[0-9]+)?)s\\s*$`, "m"),
    );
    return m ? Number.parseFloat(m[1]) : null;
  };

  diag.files = intMatch("Files");
  diag.lines = intMatch("Lines");
  diag.identifiers = intMatch("Identifiers");
  diag.symbols = intMatch("Symbols");
  diag.types = intMatch("Types");
  diag.instantiations = intMatch("Instantiations");
  diag.memoryUsedKB = memMatch("Memory used");
  diag.memoryAllocs = intMatch("Memory allocs");
  diag.configTimeSec = secMatch("Config time");
  diag.parseTimeSec = secMatch("Parse time");
  diag.bindTimeSec = secMatch("Bind time");
  diag.checkTimeSec = secMatch("Check time");
  diag.emitTimeSec = secMatch("Emit time");
  diag.totalTimeSec = secMatch("Total time");

  return diag;
}

/**
 * コンパイラ出力から TS エラーコード（重複除去・出現順）を抽出する。
 */
export function extractErrorCodes(output: string): string[] {
  const found: string[] = [];
  const seen = new Set<string>();
  const re = /\berror\s+(TS\d+)\b/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(output)) !== null) {
    if (!seen.has(m[1])) {
      seen.add(m[1]);
      found.push(m[1]);
    }
  }
  return found;
}

/**
 * OOM（メモリ不足）の明確な出力兆候を検出する（Section 8）。
 * SIGKILL や終了コード 137 を根拠なく一律に OOM 扱いしない。
 */
export function detectOutOfMemory(
  output: string,
  _exitCode: number | null = null,
  _signal: string | null = null,
): boolean {
  return /out of memory|heap out of memory|fatal error:.*allocation|runtime: out of memory|cannot allocate memory|std::bad_alloc/i.test(
    output,
  );
}

/**
 * `tsc --declaration --emitDeclarationOnly` が出力した
 * `export declare const __RESULT__: <TypeLiteral>;` を JSON 互換オブジェクトへ厳密パースする。
 */
export function parseEmittedTypeLiteral(dtsContent: string): unknown {
  const marker = "export declare const __RESULT__:";
  const idx = dtsContent.indexOf(marker);
  if (idx === -1) {
    throw new Error("Marker '__RESULT__' not found in emitted .d.ts");
  }
  let body = dtsContent.slice(idx + marker.length).trim();
  // Strip trailing `export {};` or `;`
  body = body.replace(/\bexport\s*\{\s*\}\s*;?\s*$/, "").trim();
  if (body.endsWith(";")) {
    body = body.slice(0, -1).trim();
  }
  return parseTsLiteralExpr(body);
}

class TsTypeParser {
  private pos = 0;
  private readonly src: string;
  constructor(src: string) {
    this.src = src;
  }

  private skipWs(): void {
    while (this.pos < this.src.length) {
      const ch = this.src[this.pos];
      if (ch === " " || ch === "\t" || ch === "\r" || ch === "\n") {
        this.pos++;
      } else {
        break;
      }
    }
  }

  private peek(): string {
    this.skipWs();
    return this.src[this.pos] ?? "";
  }

  parseValue(): unknown {
    this.skipWs();
    const first = this.parsePrimary();
    this.skipWs();
    // Handle union of string/primitive literals (e.g., `"7g7f" | "G*5b"` for move sets)
    if (this.src[this.pos] === "|") {
      const items = [first];
      while (this.peek() === "|") {
        this.pos++; // consume '|'
        items.push(this.parsePrimary());
      }
      return { __union__: items };
    }
    return first;
  }

  private parsePrimary(): unknown {
    this.skipWs();
    if (this.src.startsWith("readonly ", this.pos)) {
      this.pos += "readonly ".length;
      this.skipWs();
    }
    const ch = this.src[this.pos];
    if (ch === "{") return this.parseObject();
    if (ch === "[") return this.parseArray();
    if (ch === '"') return this.parseString();
    if (ch === "(") {
      this.pos++;
      const v = this.parseValue();
      this.skipWs();
      if (this.src[this.pos] === ")") this.pos++;
      return v;
    }
    if (this.src.startsWith("true", this.pos) && !this.isIdentChar(this.src[this.pos + 4])) {
      this.pos += 4;
      return true;
    }
    if (this.src.startsWith("false", this.pos) && !this.isIdentChar(this.src[this.pos + 5])) {
      this.pos += 5;
      return false;
    }
    if (this.src.startsWith("never", this.pos) && !this.isIdentChar(this.src[this.pos + 5])) {
      this.pos += 5;
      return { __never__: true };
    }
    if (this.src.startsWith("undefined", this.pos) && !this.isIdentChar(this.src[this.pos + 9])) {
      this.pos += 9;
      return undefined;
    }
    if (ch === "-" || (ch >= "0" && ch <= "9")) {
      return this.parseNumber();
    }
    throw new Error(
      `Unexpected token at pos ${this.pos}: ${this.src.slice(this.pos, this.pos + 40)}`,
    );
  }

  private isIdentChar(ch: string | undefined): boolean {
    return ch !== undefined && /[A-Za-z0-9_$]/.test(ch);
  }

  private parseString(): string {
    this.pos++; // opening '"'
    let out = "";
    while (this.pos < this.src.length) {
      const ch = this.src[this.pos++];
      if (ch === '"') return out;
      if (ch === "\\") {
        const esc = this.src[this.pos++];
        if (esc === "n") out += "\n";
        else if (esc === "r") out += "\r";
        else if (esc === "t") out += "\t";
        else if (esc === '"') out += '"';
        else if (esc === "\\") out += "\\";
        else out += esc;
      } else {
        out += ch;
      }
    }
    throw new Error("Unterminated string literal");
  }

  private parseNumber(): number {
    const start = this.pos;
    if (this.src[this.pos] === "-") this.pos++;
    while (this.pos < this.src.length && /[0-9.]/.test(this.src[this.pos])) {
      this.pos++;
    }
    return Number(this.src.slice(start, this.pos));
  }

  private parseArray(): unknown[] {
    this.pos++; // '['
    const arr: unknown[] = [];
    while (this.pos < this.src.length) {
      this.skipWs();
      if (this.src[this.pos] === "]") {
        this.pos++;
        return arr;
      }
      arr.push(this.parseValue());
      this.skipWs();
      if (this.src[this.pos] === ",") this.pos++;
    }
    throw new Error("Unterminated array literal");
  }

  private parseObject(): Record<string, unknown> {
    this.pos++; // '{'
    const obj: Record<string, unknown> = {};
    while (this.pos < this.src.length) {
      this.skipWs();
      if (this.src[this.pos] === "}") {
        this.pos++;
        return obj;
      }
      if (this.src.startsWith("readonly ", this.pos)) {
        this.pos += "readonly ".length;
        this.skipWs();
      }
      let key: string;
      if (this.src[this.pos] === '"') {
        key = this.parseString();
      } else {
        const start = this.pos;
        while (this.pos < this.src.length && /[A-Za-z0-9_$]/.test(this.src[this.pos])) {
          this.pos++;
        }
        key = this.src.slice(start, this.pos);
      }
      this.skipWs();
      if (this.src[this.pos] === "?") this.pos++;
      this.skipWs();
      if (this.src[this.pos] !== ":") {
        throw new Error(`Expected ':' after key '${key}' at pos ${this.pos}`);
      }
      this.pos++; // ':'
      const val = this.parseValue();
      obj[key] = val;
      this.skipWs();
      if (this.src[this.pos] === ";" || this.src[this.pos] === ",") {
        this.pos++;
      }
    }
    throw new Error("Unterminated object literal");
  }
}

export function parseTsLiteralExpr(expr: string): unknown {
  const parser = new TsTypeParser(expr);
  return parser.parseValue();
}

export function isCompilerLimitError(errorCodes: string[]): boolean {
  return errorCodes.some((c) => COMPILER_LIMIT_CODES.has(c));
}

/**
 * コンパイル結果・抽出された解答・期待値・外部検証結果から
 * Section 6.4 の 11 分類へ厳密に分類する。
 */
export function classifyBenchmarkOutcome(params: {
  timedOut: boolean;
  outOfMemory: boolean;
  exitCode: number | null;
  errorCodes: string[];
  actual: ExtractedSolveAnswer | null;
  expected: RuleExpectedOutcome | null;
  externalValidation: { valid: boolean; checked: boolean; issues?: string[] } | null;
  skipExtract?: boolean;
}): { category: BenchmarkCategory; reason: string } {
  const {
    timedOut,
    outOfMemory,
    exitCode,
    errorCodes,
    actual,
    expected,
    externalValidation,
    skipExtract,
  } = params;

  if (timedOut) {
    return { category: "timeout", reason: "tsc process exceeded timeout" };
  }
  if (outOfMemory) {
    return { category: "out-of-memory", reason: "tsc process ran out of memory" };
  }
  if (exitCode !== 0 || errorCodes.length > 0) {
    if (isCompilerLimitError(errorCodes)) {
      return {
        category: "compiler-limit",
        reason: `TypeScript compiler limit reached (${errorCodes.join(", ")})`,
      };
    }
    return {
      category: "compiler-error",
      reason: `TypeScript compilation failed (${errorCodes.join(", ") || `exit=${exitCode}`})`,
    };
  }
  if (!actual) {
    if (skipExtract) {
      return {
        category: "unverified",
        reason: "Declaration extraction skipped (--skip-extract)",
      };
    }
    return {
      category: "compiler-error",
      reason: "Failed to extract Solve result type from emitted declaration",
    };
  }

  switch (actual.status) {
    case "depth-limit":
      return { category: "depth-limit", reason: "Solver reached maxDepth" };
    case "node-limit":
      return { category: "node-limit", reason: "Solver reached maxNodes" };
    case "invalid-position":
      return {
        category: "invalid-position",
        reason: `Solver rejected position (${actual.reason ?? "unknown"})`,
      };
    case "internal-error":
      return {
        category: "internal-error",
        reason: `Solver internal error (${actual.reason ?? "unknown"})`,
      };
    case "solved": {
      if (externalValidation && externalValidation.checked && !externalValidation.valid) {
        return {
          category: "incorrect",
          reason: `External validation failed: ${(externalValidation.issues ?? []).join("; ")}`,
        };
      }
      if (!expected || expected.status === "unverified" || expected.status === "depth-limit") {
        return {
          category: "unverified",
          reason: "No verified expected ground truth for this rule mode",
        };
      }
      if (expected.status === "no-mate") {
        if (expected.verification.noMateProven) {
          return {
            category: "incorrect",
            reason: `Expected proven no-mate, but solver returned solved in ${actual.mateIn}`,
          };
        }
        return {
          category: "unverified",
          reason: "Expected no-mate was not proven",
        };
      }
      if (!expected.verification.shortestVerified) {
        return {
          category: "unverified",
          reason: "Expected shortest mateIn is not verified",
        };
      }
      if (actual.mateIn !== expected.mateIn) {
        return {
          category: "incorrect",
          reason: `Expected mateIn=${expected.mateIn}, got mateIn=${actual.mateIn}`,
        };
      }
      if (expected.verification.firstMovesVerified && expected.firstMoves) {
        if (!actual.firstMoves) {
          return {
            category: "incorrect",
            reason: `firstMoves missing in solver output (expected ${JSON.stringify(expected.firstMoves)})`,
          };
        }
        const expFM = [...expected.firstMoves].sort();
        const actFM = [...actual.firstMoves].sort();
        if (JSON.stringify(expFM) !== JSON.stringify(actFM)) {
          return {
            category: "incorrect",
            reason: `firstMoves mismatch: expected ${JSON.stringify(expFM)}, got ${JSON.stringify(actFM)}`,
          };
        }
      }
      return {
        category: "correct",
        reason: `Verified shortest mateIn=${actual.mateIn}`,
      };
    }
    case "no-mate": {
      if (!expected || expected.status === "unverified" || expected.status === "depth-limit") {
        return {
          category: "unverified",
          reason: "No verified expected ground truth for no-mate comparison",
        };
      }
      if (expected.status === "solved") {
        return {
          category: "incorrect",
          reason: `Expected solved (mateIn=${expected.mateIn}), but solver returned no-mate`,
        };
      }
      if (expected.status === "no-mate") {
        if (expected.verification.noMateProven) {
          return {
            category: "correct",
            reason: "Verified proven no-mate",
          };
        }
        return {
          category: "unverified",
          reason: "Expected no-mate was only depth-bounded, not proven",
        };
      }
      return { category: "unverified", reason: "Unhandled expected status" };
    }
    default:
      return {
        category: "compiler-error",
        reason: `Unexpected solver status: ${String(actual.status)}`,
      };
  }
}
