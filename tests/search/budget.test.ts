import type {
  ConsumeNode,
  CreateBudget,
  IsBudgetExhausted,
  ZeroBudget,
} from "../../src/search/budget";
import type { Equal, Expect, IsFalse, IsTrue } from "../helpers";

// CreateBudget (supports large budgets like 10000 without TS2589!)
type _B0 = Expect<Equal<CreateBudget<0>, ZeroBudget>>;
type _B1 = Expect<Equal<CreateBudget<1>, ["1"]>>;
type _B10 = Expect<Equal<CreateBudget<10>, ["0", "1"]>>;
type _B10000 = Expect<Equal<CreateBudget<10000>, ["0", "0", "0", "0", "1"]>>;
type _BNeg = Expect<Equal<CreateBudget<-1>, never>>;
type _BWide = Expect<Equal<CreateBudget<number>, never>>;

// IsBudgetExhausted
type _Ex0 = Expect<IsTrue<IsBudgetExhausted<ZeroBudget>>>;
type _Ex1 = Expect<IsFalse<IsBudgetExhausted<CreateBudget<1>>>>;
type _ExBig = Expect<IsFalse<IsBudgetExhausted<CreateBudget<10000>>>>;

// ConsumeNode (including borrow across multiple zeros)
type _C1 = Expect<Equal<ConsumeNode<CreateBudget<1>>, ZeroBudget>>;
type _C0 = Expect<Equal<ConsumeNode<ZeroBudget>, ZeroBudget>>;
type _C10 = Expect<Equal<ConsumeNode<CreateBudget<10>>, ["9"]>>;
type _C100 = Expect<Equal<ConsumeNode<CreateBudget<100>>, ["9", "9"]>>;
type _C10000 = Expect<
  Equal<ConsumeNode<CreateBudget<10000>>, ["9", "9", "9", "9"]>
>;
type _C21 = Expect<Equal<ConsumeNode<CreateBudget<21>>, ["0", "2"]>>;
type _C20 = Expect<Equal<ConsumeNode<CreateBudget<20>>, ["9", "1"]>>;

// Union and non-normalized budget guards
type _ExUnion = Expect<IsTrue<IsBudgetExhausted<CreateBudget<0> | CreateBudget<1>>>>;
type _ExNonNormZero = Expect<IsTrue<IsBudgetExhausted<["0"]>>>;
type _CUnion = Expect<
  Equal<ConsumeNode<CreateBudget<0> | CreateBudget<1>>, ZeroBudget>
>;
type _CNonNormZero = Expect<Equal<ConsumeNode<["0"]>, ZeroBudget>>;
