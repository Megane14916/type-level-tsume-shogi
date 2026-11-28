import type {
  DirDown,
  DirDownLeft,
  DirDownRight,
  DirLeft,
  DirRight,
  DirUp,
  DirUpLeft,
  DirUpRight,
  Direction,
  OffsetSquare,
  Square,
  StepSquare,
} from "../core/coordinate";
import type { IsUnion } from "../core/types";
import type { Board } from "../position/board";
import type { Piece, Side } from "../position/piece";
import type { Position } from "../position/position";

// 対象マスから「攻撃側にとっての前方（攻撃駒がそこから前進して対象マスへ届く方向）」を見たときの駒種
type ForwardStepAttacker<S extends Side> =
  | `${S}P`
  | `${S}L`
  | `${S}S`
  | `${S}G`
  | `${S}R`
  | `${S}K`
  | `${S}+P`
  | `${S}+L`
  | `${S}+N`
  | `${S}+S`
  | `${S}+B`
  | `${S}+R`;

// 攻撃駒が後退して対象マスへ届く方向
type BackwardStepAttacker<S extends Side> =
  | `${S}G`
  | `${S}R`
  | `${S}K`
  | `${S}+P`
  | `${S}+L`
  | `${S}+N`
  | `${S}+S`
  | `${S}+B`
  | `${S}+R`;

// 攻撃駒が横移動して対象マスへ届く方向
type SideStepAttacker<S extends Side> =
  | `${S}G`
  | `${S}R`
  | `${S}K`
  | `${S}+P`
  | `${S}+L`
  | `${S}+N`
  | `${S}+S`
  | `${S}+B`
  | `${S}+R`;

// 攻撃駒が斜め前に動いて対象マスへ届く方向
type DiagForwardStepAttacker<S extends Side> =
  | `${S}S`
  | `${S}G`
  | `${S}B`
  | `${S}K`
  | `${S}+P`
  | `${S}+L`
  | `${S}+N`
  | `${S}+S`
  | `${S}+B`
  | `${S}+R`;

// 攻撃駒が斜め後ろに動いて対象マスへ届く方向
type DiagBackwardStepAttacker<S extends Side> =
  | `${S}S`
  | `${S}B`
  | `${S}K`
  | `${S}+B`
  | `${S}+R`;

type ForwardRayAttacker<S extends Side> = `${S}L` | `${S}R` | `${S}+R`;
type OrthoRayAttacker<S extends Side> = `${S}R` | `${S}+R`;
type DiagRayAttacker<S extends Side> = `${S}B` | `${S}+B`;

/**
 * 2マス目以降で最初に出会う駒が指定の飛び駒集合に属する場合、そのマスを返す。
 */
type RaySlideAttacker<
  B extends Board,
  Curr extends Square,
  Dir extends Direction,
  SlideMatchers extends Piece,
> = StepSquare<Curr, Dir> extends infer Next extends Square
  ? [Next] extends [never]
    ? never
    : Next extends keyof B
      ? [B[Next]] extends [never]
        ? RaySlideAttacker<B, Next, Dir, SlideMatchers>
        : [B[Next]] extends [Piece]
          ? [B[Next]] extends [SlideMatchers]
            ? Next
            : never
          : RaySlideAttacker<B, Next, Dir, SlideMatchers>
      : RaySlideAttacker<B, Next, Dir, SlideMatchers>
  : never;

/**
 * Target から Dir 方向を逆走査し、1マス目は StepMatchers、空きなら2マス目以降は SlideMatchers に一致する攻撃駒マスを返す。
 */
type RayAttackerInDir<
  B extends Board,
  Target extends Square,
  Dir extends Direction,
  StepMatchers extends Piece,
  SlideMatchers extends Piece,
> = StepSquare<Target, Dir> extends infer First extends Square
  ? [First] extends [never]
    ? never
    : First extends keyof B
      ? [B[First]] extends [never]
        ? RaySlideAttacker<B, First, Dir, SlideMatchers>
        : [B[First]] extends [Piece]
          ? [B[First]] extends [StepMatchers]
            ? First
            : never
          : RaySlideAttacker<B, First, Dir, SlideMatchers>
      : RaySlideAttacker<B, First, Dir, SlideMatchers>
  : never;

type KnightAttackerAt<
  B extends Board,
  Sq extends Square,
  By extends Side,
> = [Sq] extends [never]
  ? never
  : Sq extends keyof B
    ? [B[Sq]] extends [never]
      ? never
      : [B[Sq]] extends [`${By}N`]
        ? Sq
        : never
    : never;

type BlackAttackersOnBoard<B extends Board, Target extends Square> =
  // 先手の前進 (dRank=-1) は Target の下側 (DirDown) から来る
  | RayAttackerInDir<
      B,
      Target,
      DirDown,
      ForwardStepAttacker<"b">,
      ForwardRayAttacker<"b">
    >
  | RayAttackerInDir<
      B,
      Target,
      DirUp,
      BackwardStepAttacker<"b">,
      OrthoRayAttacker<"b">
    >
  | RayAttackerInDir<
      B,
      Target,
      DirLeft,
      SideStepAttacker<"b">,
      OrthoRayAttacker<"b">
    >
  | RayAttackerInDir<
      B,
      Target,
      DirRight,
      SideStepAttacker<"b">,
      OrthoRayAttacker<"b">
    >
  | RayAttackerInDir<
      B,
      Target,
      DirDownLeft,
      DiagForwardStepAttacker<"b">,
      DiagRayAttacker<"b">
    >
  | RayAttackerInDir<
      B,
      Target,
      DirDownRight,
      DiagForwardStepAttacker<"b">,
      DiagRayAttacker<"b">
    >
  | RayAttackerInDir<
      B,
      Target,
      DirUpLeft,
      DiagBackwardStepAttacker<"b">,
      DiagRayAttacker<"b">
    >
  | RayAttackerInDir<
      B,
      Target,
      DirUpRight,
      DiagBackwardStepAttacker<"b">,
      DiagRayAttacker<"b">
    >
  | KnightAttackerAt<B, OffsetSquare<Target, -1, 2>, "b">
  | KnightAttackerAt<B, OffsetSquare<Target, 1, 2>, "b">;

type WhiteAttackersOnBoard<B extends Board, Target extends Square> =
  // 後手の前進 (dRank=+1) は Target の上側 (DirUp) から来る
  | RayAttackerInDir<
      B,
      Target,
      DirUp,
      ForwardStepAttacker<"w">,
      ForwardRayAttacker<"w">
    >
  | RayAttackerInDir<
      B,
      Target,
      DirDown,
      BackwardStepAttacker<"w">,
      OrthoRayAttacker<"w">
    >
  | RayAttackerInDir<
      B,
      Target,
      DirLeft,
      SideStepAttacker<"w">,
      OrthoRayAttacker<"w">
    >
  | RayAttackerInDir<
      B,
      Target,
      DirRight,
      SideStepAttacker<"w">,
      OrthoRayAttacker<"w">
    >
  | RayAttackerInDir<
      B,
      Target,
      DirUpLeft,
      DiagForwardStepAttacker<"w">,
      DiagRayAttacker<"w">
    >
  | RayAttackerInDir<
      B,
      Target,
      DirUpRight,
      DiagForwardStepAttacker<"w">,
      DiagRayAttacker<"w">
    >
  | RayAttackerInDir<
      B,
      Target,
      DirDownLeft,
      DiagBackwardStepAttacker<"w">,
      DiagRayAttacker<"w">
    >
  | RayAttackerInDir<
      B,
      Target,
      DirDownRight,
      DiagBackwardStepAttacker<"w">,
      DiagRayAttacker<"w">
    >
  | KnightAttackerAt<B, OffsetSquare<Target, -1, -2>, "w">
  | KnightAttackerAt<B, OffsetSquare<Target, 1, -2>, "w">;

/**
 * 構造検証済みの単一盤面・単一マス・単一手番に対する内部用高速攻撃駒検出。
 */
export type AttackersOfSquareUnchecked<
  B extends Board,
  Target extends Square,
  By extends Side,
> = [By] extends ["b"]
  ? BlackAttackersOnBoard<B, Target>
  : WhiteAttackersOnBoard<B, Target>;

/**
 * 構造検証済みの単一盤面・単一マス・単一手番に対する内部用高速利き判定。
 */
export type IsSquareAttackedUnchecked<
  B extends Board,
  Target extends Square,
  By extends Side,
> = [AttackersOfSquareUnchecked<B, Target, By>] extends [never] ? false : true;

/**
 * 単一盤面上で、指定マス `Target` に利きを及ぼしている `By` 側の駒のマスをすべて Union で返す。
 * 逆方向レイ探索により盤面全体の走査を避けて高速に判定する。
 */
export type AttackersOfSquareOnBoard<
  B extends Board,
  Target extends Square,
  By extends Side,
> = [B] extends [never]
  ? never
  : [Target] extends [never]
    ? never
    : [By] extends [never]
      ? never
      : IsUnion<B> extends true
        ? never
        : IsUnion<Target> extends true
          ? never
          : IsUnion<By> extends true
            ? never
            : AttackersOfSquareUnchecked<B, Target, By>;

/**
 * 単一盤面上で、指定マス `Target` が `By` 側の駒から攻撃されているかを判定する。
 */
export type IsSquareAttackedOnBoard<
  B extends Board,
  Target extends Square,
  By extends Side,
> = [B] extends [never]
  ? false
  : [Target] extends [never]
    ? false
    : [By] extends [never]
      ? false
      : IsUnion<B> extends true
        ? false
        : IsUnion<Target> extends true
          ? false
          : IsUnion<By> extends true
            ? false
            : IsSquareAttackedUnchecked<B, Target, By>;

/**
 * 単一局面上で、指定マス `Target` に利きを及ぼしている `By` 側の駒のマスを Union で返す。
 */
export type AttackersOfSquare<
  P extends Position,
  Target extends Square,
  By extends Side,
> = [P] extends [never]
  ? never
  : IsUnion<P> extends true
    ? never
    : AttackersOfSquareOnBoard<P["board"], Target, By>;

/**
 * 単一局面上で、指定マス `Target` が `By` 側の駒から攻撃されているかを判定する。
 */
export type IsSquareAttacked<
  P extends Position,
  Target extends Square,
  By extends Side,
> = [P] extends [never]
  ? false
  : IsUnion<P> extends true
    ? false
    : IsSquareAttackedOnBoard<P["board"], Target, By>;
