/**
 * 手番・駒の所有者（b: 先手 / w: 後手）。
 */
export type Side = "b" | "w";

/**
 * 成りを含まない基本駒種。
 */
export type BaseKind = "P" | "L" | "N" | "S" | "G" | "B" | "R" | "K";

/**
 * 成ることができる駒種。
 */
export type PromotableKind = "P" | "L" | "N" | "S" | "B" | "R";

/**
 * 持ち駒にできる駒種（玉を除く基本駒種）。
 */
export type HandKind = Exclude<BaseKind, "K">;

/**
 * 成駒の駒種。
 */
export type PromotedKind = `+${PromotableKind}`;

/**
 * 盤上に存在し得るすべての駒種。
 */
export type PieceKind = BaseKind | PromotedKind;

/**
 * 所有者付きの駒表現（例: "bP", "w+R", "wK"）。
 */
export type Piece = `${Side}${PieceKind}`;

/**
 * 全基本駒種の順序付きタプル。
 */
export type BaseKinds = readonly ["P", "L", "N", "S", "G", "B", "R", "K"];

/**
 * 持ち駒種の順序付きタプル。
 */
export type HandKinds = readonly ["P", "L", "N", "S", "G", "B", "R"];

/**
 * 相手側の手番を取得する。
 */
export type Opponent<S extends Side> = [S] extends [never]
  ? never
  : S extends "b"
    ? "w"
    : "b";

/**
 * 駒の所有者を取得する。
 */
export type PieceSide<P extends Piece> = P extends `b${string}`
  ? "b"
  : P extends `w${string}`
    ? "w"
    : never;

/**
 * 駒の種類（成り状態を含む）を取得する。
 */
export type PieceKindOf<P extends Piece> =
  P extends `b${infer K extends PieceKind}`
    ? K
    : P extends `w${infer K extends PieceKind}`
      ? K
      : never;

/**
 * 駒種が成駒であるかを判定する。
 */
export type IsPromotedKind<K extends PieceKind> = [K] extends [never]
  ? false
  : K extends PromotedKind
    ? true
    : false;

/**
 * 駒または駒種が成り状態であるかを判定する。
 */
export type IsPromoted<P extends Piece | PieceKind> = [P] extends [never]
  ? false
  : P extends Piece
    ? IsPromotedKind<PieceKindOf<P>>
    : P extends PieceKind
      ? IsPromotedKind<P>
      : false;

/**
 * 駒種が成れるかを判定する（金・玉・既に成っている駒は false）。
 */
export type CanPromoteKind<K extends PieceKind> = [K] extends [never]
  ? false
  : K extends PromotableKind
    ? true
    : false;

/**
 * 駒が成れるかを判定する。
 */
export type CanPromote<P extends Piece> = [P] extends [never]
  ? false
  : CanPromoteKind<PieceKindOf<P>>;

/**
 * 駒種を成らせる。成れない場合は never。
 */
export type PromoteKind<K extends PieceKind> = K extends PromotableKind
  ? `+${K}`
  : never;

/**
 * 成駒を元の基本駒種に戻す。未成駒はそのまま返す。
 */
export type DemoteKind<K extends PieceKind> =
  K extends `+${infer Base extends PromotableKind}` ? Base : K;

/**
 * 駒を成らせる。成れない駒の場合は never。
 */
export type PromotePiece<P extends Piece> =
  P extends `${infer S extends Side}${infer K extends PromotableKind}`
    ? `${S}+${K}`
    : never;

/**
 * 駒の成り状態を解除する。
 */
export type DemotePiece<P extends Piece> =
  P extends `${infer S extends Side}${infer K extends PieceKind}`
    ? `${S}${DemoteKind<K>}`
    : never;

/**
 * 捕獲した駒を持ち駒種へ変換する（玉は never）。
 */
export type ToHandKind<P extends Piece> =
  DemoteKind<PieceKindOf<P>> extends infer Base extends HandKind ? Base : never;

/**
 * 所有者と駒種から駒を生成する。
 */
export type MakePiece<S extends Side, K extends PieceKind> = [S] extends [never]
  ? never
  : [K] extends [never]
    ? never
    : `${S}${K}`;

/**
 * 駒が玉であるかを判定する。
 */
export type IsKing<P extends Piece> = [P] extends [never]
  ? false
  : [PieceKindOf<P>] extends ["K"]
    ? true
    : false;

/**
 * 指定した所有者の駒であるかを判定する。
 */
export type IsSidePiece<P, S extends Side> = [P] extends [never]
  ? false
  : [P] extends [Piece]
    ? [PieceSide<P>] extends [S]
      ? true
      : false
    : false;
