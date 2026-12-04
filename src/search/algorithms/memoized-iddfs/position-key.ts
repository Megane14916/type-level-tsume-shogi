import type { File, Files, Rank, Ranks, Square } from "../../../core/coordinate";
import type { Board } from "../../../position/board";
import type { Hand, Hands } from "../../../position/hand";
import type { Position } from "../../../position/position";
import type { SearchRulesMode } from "../../types";

/**
 * 各段に属する 9 マスの静的ユニオン（空き段を O(1) でスキップするために使用）。
 */
type RankSquaresMap = {
  a: "1a" | "2a" | "3a" | "4a" | "5a" | "6a" | "7a" | "8a" | "9a";
  b: "1b" | "2b" | "3b" | "4b" | "5b" | "6b" | "7b" | "8b" | "9b";
  c: "1c" | "2c" | "3c" | "4c" | "5c" | "6c" | "7c" | "8c" | "9c";
  d: "1d" | "2d" | "3d" | "4d" | "5d" | "6d" | "7d" | "8d" | "9d";
  e: "1e" | "2e" | "3e" | "4e" | "5e" | "6e" | "7e" | "8e" | "9e";
  f: "1f" | "2f" | "3f" | "4f" | "5f" | "6f" | "7f" | "8f" | "9f";
  g: "1g" | "2g" | "3g" | "4g" | "5g" | "6g" | "7g" | "8g" | "9g";
  h: "1h" | "2h" | "3h" | "4h" | "5h" | "6h" | "7h" | "8h" | "9h";
  i: "1i" | "2i" | "3i" | "4i" | "5i" | "6i" | "7i" | "8i" | "9i";
};

type AppendRankCells<
  B extends Board,
  R extends Rank,
  Fs extends readonly File[],
  Acc extends string,
> = Fs extends readonly [infer F extends File, ...infer Rest extends readonly File[]]
  ? `${F}${R}` extends infer Sq extends Square
    ? Sq extends keyof B
      ? B[Sq] extends infer Pc extends string
        ? AppendRankCells<B, R, Rest, `${Acc}${Sq}${Pc}`>
        : AppendRankCells<B, R, Rest, Acc>
      : AppendRankCells<B, R, Rest, Acc>
    : Acc
  : Acc;

type AppendBoardRanks<
  B extends Board,
  Rs extends readonly Rank[],
  Acc extends string = "",
> = Rs extends readonly [infer R extends Rank, ...infer Rest extends readonly Rank[]]
  ? [Extract<keyof B, RankSquaresMap[R]>] extends [never]
    ? AppendBoardRanks<B, Rest, Acc>
    : AppendRankCells<B, R, Files, Acc> extends infer NextAcc extends string
      ? AppendBoardRanks<B, Rest, NextAcc>
      : Acc
  : Acc;

/**
 * 盤面（駒配置・先後・成生）を決定的かつ単射（衝突なし）な文字列キーへ変換する。
 * - 空き段は `RankSquaresMap` により O(1) でスキップし、駒が存在する段のみ末尾再帰で走査する。
 * - 各トークンは `[1-9][a-i](\+?[bw][PLNSGBRK])` 形式であり、数字で始まり大文字で終わるため一意に復号可能。
 */
export type BoardKey<B extends Board> = AppendBoardRanks<B, Ranks>;

/**
 * 片方の持ち駒（7駒種）を O(1) の単一テンプレートリテラルで正規化文字列へ変換する。
 */
export type HandKey<H extends Hand> =
  `${H["P"]},${H["L"]},${H["N"]},${H["S"]},${H["G"]},${H["B"]},${H["R"]}`;

/**
 * 双方の持ち駒を正規化文字列へ変換する。
 */
export type HandsKey<Hs extends Hands> = `${HandKey<Hs["b"]>}|${HandKey<Hs["w"]>}`;

type RulesCode<Rules extends SearchRulesMode> = [Rules] extends ["tsume"]
  ? "t"
  : "a";

/**
 * 局面（盤面・先後・双方持ち駒・手番）およびルールモードを一意に識別する正規化キー。
 * 残り探索深さはキーに含めずエントリ側で保持することで、異なる探索深さ間の安全な再利用を可能にする。
 */
export type PositionKey<
  P extends Position,
  Rules extends SearchRulesMode = "tsume",
> = BoardKey<P["board"]> extends infer BK extends string
  ? HandsKey<P["hands"]> extends infer HK extends string
    ? `${RulesCode<Rules>}:${P["turn"]}:${BK}:${HK}`
    : never
  : never;

/**
 * 履歴非依存グローバルキャッシュ用キー（`"G:"` プレフィックス）。
 */
export type GlobalCacheKey<PosKey extends string> = `G:${PosKey}`;

/**
 * 経路履歴依存キャッシュ用キー（`"H:"` プレフィックス）。
 * 同一探索経路（特に反復深化の深さ 1 → 3 → 5 → 7 間）を厳密に区別・一致させる。
 */
export type ScopedCacheKey<
  HistoryKey extends string,
  PosKey extends string,
> = `H:${HistoryKey}@${PosKey}`;

/**
 * 探索経路の履歴キーを O(1) で 1 局面ぶん延長する。
 */
export type ExtendHistoryKey<
  HistoryKey extends string,
  PosKey extends string,
> = HistoryKey extends "" ? PosKey : `${HistoryKey}>${PosKey}`;
