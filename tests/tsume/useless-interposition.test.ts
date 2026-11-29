import type { CreatePosition } from "../../src/position/position";
import type { GenerateDefenseMovesTuple } from "../../src/tsume/defense-moves";
import type {
  FilterUselessInterpositions,
  IsUselessDropInterposition,
} from "../../src/tsume/useless-interposition";
import type { Equal, Expect, IsFalse, IsTrue } from "../helpers";

// 1. 典型的な無駄合: 5a玉・4a/6a香壁・4c/6c角・3c/7c金（4b/5b/6b完全封鎖）に 5d飛王手
// 玉方が P*5b と合駒しても 5d5b+ で持ち駒を使わず即詰み → 無駄合 (true)
type ClassicUselessPos = CreatePosition<
  {
    "5a": "wK";
    "4a": "wL";
    "6a": "wL";
    "4c": "bB";
    "6c": "bB";
    "3c": "bG";
    "7c": "bG";
    "5d": "bR";
  },
  { w: { P: 1; S: 1 } },
  "w"
>;
type _Useless5b = Expect<IsTrue<
  IsUselessDropInterposition<ClassicUselessPos, { kind: "drop"; piece: "P"; to: "5b" }>
>>;
type _Useless5c = Expect<IsTrue<
  IsUselessDropInterposition<ClassicUselessPos, { kind: "drop"; piece: "P"; to: "5c" }>
>>;
type _FilteredEmpty = Expect<
  Equal<
    FilterUselessInterpositions<
      ClassicUselessPos,
      GenerateDefenseMovesTuple<ClassicUselessPos>
    >,
    []
  >
>;

// 2. 有効合（紐付き合駒）: 4b に後手金がいて 5b に利いているため 5d5b+ としても 4b5b で取り返せる → 無駄合ではない (false)
type DefendedInterposePos = CreatePosition<
  {
    "5a": "wK";
    "4a": "wL";
    "6a": "wL";
    "4b": "wG";
    "4c": "bB";
    "6c": "bB";
    "7c": "bG";
    "5d": "bR";
  },
  { w: { P: 1 } },
  "w"
>;
type _NotUselessDefended = Expect<IsFalse<
  IsUselessDropInterposition<DefendedInterposePos, { kind: "drop"; piece: "P"; to: "5b" }>
>>;
// 移動合（4b5b）は常に除外されない
type _NotUselessMoveInterpose = Expect<IsFalse<
  IsUselessDropInterposition<
    DefendedInterposePos,
    { kind: "move"; from: "4b"; to: "5b"; promote: false }
  >
>>;

// 3. 有効合（中合で王手駒の利きが逸れて玉逃げが生じるケース）:
// 5a玉・4a/6a香・3c/7c金（4b/6b支配）・5d飛王手で 5b/5c に合駒しても、5b に紐がない場合は玉が5bを取れる → 有効合！
type UndefendedCapturePos = CreatePosition<
  {
    "5a": "wK";
    "4a": "wL";
    "6a": "wL";
    "3c": "bG";
    "7c": "bG";
    "5d": "bR";
  },
  { w: { P: 1 } },
  "w"
>;
// 5b に紐がないので 5d5b+ とすると 5a5b で同玉と取れる → P*5b は有効合（無駄合ではない）
type _NotUselessKingCap = Expect<IsFalse<
  IsUselessDropInterposition<UndefendedCapturePos, { kind: "drop"; piece: "P"; to: "5b" }>
>>;

// 4. 双玉で逆王手になる合駒は有効合として保護される
type ReverseCheckInterposePos = CreatePosition<
  {
    "5a": "wK";
    "4a": "wL";
    "6a": "wL";
    "4c": "bB";
    "6c": "bB";
    "3c": "bG";
    "7c": "bG";
    "5d": "bR";
    "2b": "bK"; // 5b に後手飛を合駒すると 2b 先手玉へ逆王手！
  },
  { w: { R: 1 } },
  "w"
>;
type _NotUselessReverseCheck = Expect<IsFalse<
  IsUselessDropInterposition<
    ReverseCheckInterposePos,
    { kind: "drop"; piece: "R"; to: "5b" }
  >
>>;

// 5. 双玉で王手駒がピンされており合駒を直接取れない場合は有効合
type PinnedCheckerInterposePos = CreatePosition<
  {
    "5a": "wK";
    "4a": "wL";
    "6a": "wL";
    "4c": "bB";
    "6c": "bB";
    "3c": "bG";
    "7c": "bG";
    "5d": "bR";
    "1d": "bK";
    "9d": "wR"; // 5d飛を横ピンしているため 5d5b+ が違法！
  },
  { w: { P: 1 } },
  "w"
>;
type _NotUselessPinnedChecker = Expect<IsFalse<
  IsUselessDropInterposition<
    PinnedCheckerInterposePos,
    { kind: "drop"; piece: "P"; to: "5b" }
  >
>>;

// 6. 利き遮断型の有効合: 5g飛が5eの合駒を取ると 3g角→6d桂 の紐を遮ってしまい玉が6d桂を取れる → 有効合 (false)
type RayInterceptionEffectivePos = CreatePosition<
  {
    "5d": "wK";
    "4c": "wL";
    "5c": "wP";
    "6c": "wL";
    "4d": "wP";
    "6d": "bN";
    "4e": "wL";
    "6e": "wL";
    "3g": "bB";
    "5g": "bR";
  },
  { w: { S: 1 } },
  "w"
>;
type _NotUselessRayIntercept = Expect<IsFalse<
  IsUselessDropInterposition<
    RayInterceptionEffectivePos,
    { kind: "drop"; piece: "S"; to: "5e" }
  >
>>;

// 7. 公開 FilterUselessInterpositions のタプル Union・占有マス・Union 要素ガード
type _FilterUnionTuple = Expect<
  Equal<
    FilterUselessInterpositions<
      ClassicUselessPos,
      | readonly [{ kind: "drop"; piece: "P"; to: "5b" }]
      | readonly [{ kind: "drop"; piece: "S"; to: "5b" }]
    >,
    never
  >
>;
type _FilterOccupiedKept = Expect<
  Equal<
    FilterUselessInterpositions<
      ClassicUselessPos,
      readonly [{ kind: "drop"; piece: "P"; to: "5a" }]
    >,
    [{ kind: "drop"; piece: "P"; to: "5a" }]
  >
>;
