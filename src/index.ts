export type * from "./core/types";
export type * from "./core/boolean";
export type * from "./core/tuple";
export type * from "./core/arithmetic";
export type * from "./core/coordinate";

export type * from "./position/piece";
export type {
  Board,
  EmptyBoard,
  FindKing,
  FindPieces,
  FindSideSquares,
  GetPiece,
  IsEmptySquare,
  IsOccupiedSquare,
  IsValidBoardInput,
  MovePiece,
  NormalizeBoard,
  OccupiedSquares,
  PutPiece,
  RemovePiece,
} from "./position/board";
export type {
  AddToHand,
  AvailableHandKinds,
  CaptureToHand,
  EmptyHand,
  EmptyHands,
  GetHandCount,
  Hand,
  Hands,
  HasInHand,
  IsValidHandInput,
  IsValidPartialHandInput,
  NormalizeHand,
  RemoveFromHand,
  SetHandCount,
  TotalHandCount,
} from "./position/hand";
export type {
  AddPieceToHand,
  BoardMove,
  CreatePosition,
  DropMove,
  GetTurn,
  IsValidHandsStructure,
  IsValidPartialHandsInput,
  IsValidTurn,
  Move,
  NormalizePosition,
  Position,
  PositionsEqual,
  RemovePieceFromHand,
  SwitchTurn,
  UpdateBoard,
  UpdateHand,
} from "./position/position";
export type {
  ComputeRemainingHand,
  CountBaseKindOnBoard,
  CountBoardInventory,
  CountPositionInventory,
  FillDefenderHand,
  Inventory,
  IsInventoryWithinLimits,
  PieceLimits,
} from "./position/inventory";
export type * from "./position/validate";

export type * from "./rules/movement";
export type * from "./rules/promotion";
export type {
  AttackersOfSquare,
  AttackersOfSquareOnBoard,
  IsSquareAttacked,
  IsSquareAttackedOnBoard,
} from "./rules/attack";
export type {
  CheckingSquares,
  CheckingSquaresOnBoard,
  IsDoubleCheck,
  IsInCheck,
  IsInCheckOnBoard,
} from "./rules/check";
export type { ApplyMove } from "./rules/apply";
export type {
  CanLegalDrop,
  CanPseudoLegalDrop,
  HasUnpromotedPawnOnFile,
  ImmobileDropSquares,
  IsDoublePawnDrop,
  IsDropPawnMate,
  IsImmobileDrop,
} from "./rules/drop";
export type {
  GenerateLegalBoardMoves,
  GenerateLegalDropMoves,
  GenerateLegalMoves,
  GeneratePseudoLegalBoardMoves,
  GeneratePseudoLegalDropMoves,
  GeneratePseudoLegalMoves,
  HasLegalMoves,
  IsLegalMove,
} from "./rules/legal";
export type {
  CountPositionInHistory,
  HasPositionInHistory,
  IsFourfoldRepetition,
  IsPerpetualCheckRepetition,
  PositionHistory,
} from "./rules/repetition";

export type {
  GenerateAttackMoves,
  GenerateAttackMovesTuple,
} from "./tsume/attack-moves";
export type {
  GenerateDefenseMoves,
  GenerateDefenseMovesTuple,
} from "./tsume/defense-moves";
export type { IsCheckmate } from "./tsume/mate";
export type {
  FilterUselessInterpositions,
  IsUselessDropInterposition,
} from "./tsume/useless-interposition";

export type {
  ConsumeNode,
  CreateBudget,
  IsBudgetExhausted,
  NodeBudget,
  ZeroBudget,
} from "./search/budget";
export type {
  AlgorithmSearchInput,
  AlgorithmSearchResult,
  DefaultSearchAlgorithm,
  DefenseVariation,
  ForcedMateProofResult,
  InternalErrorReason,
  SearchAlgorithm,
  SearchOptions,
  SearchRulesMode,
  SearchStatus,
  SolutionEntry,
  SolvePositionResult,
  SolveResult,
  UnknownReason,
  USIDefenseVariation,
  USISolutionEntry,
} from "./search/types";
export type { IsValidSearchOptions, Solve, SolvePosition } from "./search/solve";

export type {
  IsValidPositionResolveOptions,
  ParseSFEN,
  ParseSFENOutcome,
  ParseSFENResult,
  ParseTsumeSFEN,
  PositionResolveOptions,
  ResolvePosition,
  ResolvePositionOutcome,
  SFENParseError,
} from "./notation/sfen";
export type {
  ApplyMoves,
  MovesToUSI,
  MoveToUSI,
  ParseUSIMove,
  USIMove,
} from "./notation/usi";
export type { Render, RenderAfterMoves } from "./notation/render";
