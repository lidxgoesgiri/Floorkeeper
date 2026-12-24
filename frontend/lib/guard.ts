/*
 * The loan rule of backend/src/Floorkeeper.Strategies/Loan/LoanGuard.cs, for prices drawn in the browser.
 * Left out are fees, funding, and the two rules that sell coins: when funding is too high and when the account has too little margin.
 */

/** The Engine sells the coins when what is owed reaches this share of their worth. */
const SELL_AT = 0.8;
/** The safety line, as a multiple of the floor. */
export const SAFETY = 1.1;
/** Changes smaller than these shares of the floor are not worth an order. */
const ADD = 0.01;
const TRIM = 0.09;

/** How large the short has to be, as a multiple of the floor, so that a fall of `drop` ends on the safety line. */
export const hedgeFor = (cushion: number, drop: number) => Math.min(SAFETY, Math.max(0, (SAFETY - cushion * (1 - drop)) / drop));

/** One loan at one price. */
export interface Moment {
  price: number;
  /** The price at which the lender sells. */
  floor: number;
  money: number;
  sold: boolean;
}

interface Options {
  guard?: boolean;
  /** The fall to survive between two checks. */
  drop?: number;
  own?: number;
  borrowed?: number;
  /** How many prices there are from one check to the next. */
  every?: number;
  cost?: (i: number) => number;
}

/** Runs a loan over prices, up to the one at which the lender sells the coins. */
export function runLoan(
  prices: readonly number[],
  { guard = true, drop = 0.5, own = 10_000, borrowed = 10_000, every = 4, cost = () => 0 }: Options = {},
) {
  const moments: Moment[] = [];
  let last = prices[0]!;
  const coins = (own + borrowed) / last;
  let owed = borrowed;
  let short = 0;
  for (const [i, price] of prices.entries()) {
    owed -= short * (last - price) - cost(i);
    last = price;
    const worth = coins * price;
    const floor = owed / SELL_AT;
    // The short needs a margin of 1% of its size.
    const sold = worth - owed < (1 - SELL_AT) * worth + 0.01 * short * price;
    if (guard && !sold && i % every === 0) {
      const wanted = owed > 0 ? Math.min((hedgeFor(worth / floor, drop) * floor) / price, coins) : 0;
      const missing = (wanted - short) * price;
      if (missing > ADD * floor || -missing > TRIM * floor) short = wanted;
    }
    moments.push({ price, floor: floor / coins, money: worth - owed, sold });
    if (sold) break;
  }
  return moments;
}
