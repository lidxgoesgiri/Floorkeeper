import { loans, type Loan } from '@/lib/results';
import { SIDE } from './plot';

/** The rows of the wall. */
export const COINS = ['BTC', 'ETH', 'BNB', 'SOL', 'XRP', 'DOGE', 'ADA', 'LINK', 'LTC', 'AVAX'];
/** The columns: February 2020 to December 2025. */
export const MONTHS = 71;

const DAY = 86_400_000;
const START = Date.UTC(2020, 1, 1);
const dayOf = (time: string) => (Date.parse(time) - START) / DAY;
const column = (month: string) => (Number(month.slice(0, 4)) - 2020) * 12 + Number(month.slice(5)) - 2;

export interface Block {
  loan: Loan;
  row: number;
  column: number;
}

export const blocks: readonly Block[] = loans.map((loan) => ({ loan, row: COINS.indexOf(loan.coin), column: column(loan.opened) }));

/** The first column of every year. */
export const years = [2020, 2021, 2022, 2023, 2024, 2025].map((year) => ({ year, column: Math.max(0, column(`${year}-01`)) }));

export type State = 'open' | 'saved' | 'sold';

/** How a loan ended, with or without the guard. */
export const stateOf = ({ without, guarded }: Loan, guard: boolean): State => ((guard ? guarded : without).sold ? 'sold' : guard && without.sold ? 'saved' : 'open');

/** All blocks of one state at the end of the years. A sold one has fallen to a fifth of its height. */
export function wallOf(state: State) {
  const [w, h] = [SIDE / MONTHS, SIDE / COINS.length];
  return blocks
    .filter(({ loan }) => stateOf(loan, true) === state)
    .map(({ row, column: at }) => {
      const high = h * (state === 'sold' ? 0.17 : 0.85);
      return `M${Math.round(at * w)} ${Math.round((row + 1) * h - high)}h${Math.round(w)}v${Math.round(high)}h${-Math.round(w)}z`;
    })
    .join('');
}
