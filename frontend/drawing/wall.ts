import { date, month, number } from '@/lib/format';
import { loans, type Loan, type Outcome } from '@/lib/results';
import type { Picture } from './picture';
import { at, clamp, SIDE } from './plot';

/** The rows of the wall. */
export const COINS = ['BTC', 'ETH', 'BNB', 'SOL', 'XRP', 'DOGE', 'ADA', 'LINK', 'LTC', 'AVAX'];
/** The columns: February 2020 to December 2025. */
export const MONTHS = 71;

const DAY = 86_400_000;
const START = Date.UTC(2020, 1, 1);
const dayOf = (time: string) => (Date.parse(time) - START) / DAY;
const columnOf = (opened: string) => (Number(opened.slice(0, 4)) - 2020) * 12 + Number(opened.slice(5)) - 2;
/** The first column of every year. */
export const years = [2020, 2021, 2022, 2023, 2024, 2025].map((year) => ({ year, column: Math.max(0, columnOf(`${year}-01`)) }));

/*
 * The scroll is a clock. The six years go by, and every loan falls when its lender really sold it. Then the guard passes along the wall.
 * A sale takes six days of the clock for itself, so that a crash, in which many loans are sold within hours, can be watched.
 */
const SALE = 6;
const order = (loan: Loan) => loan.without.sold + loan.opened;
const sales = loans.filter((loan) => loan.without.sold).toSorted((a, b) => (order(a) < order(b) ? -1 : Number(order(a) > order(b))));
const saleDays = sales.map((loan) => dayOf(loan.without.sold));
/** When each of them falls, on this clock. */
const due = saleDays.map((day, n) => day + n * SALE);
/** The last sale was in June 2026. */
const LAST = dayOf('2026-07-01') + sales.length * SALE;

export interface Block {
  loan: Loan;
  row: number;
  column: number;
  /** When it is opened, and when it falls without the guard, on the clock of the scene. */
  opens: number;
  falls: number;
}

export const blocks: readonly Block[] = loans.map((loan) => {
  const opened = dayOf(loan.opened);
  return {
    loan,
    row: COINS.indexOf(loan.coin),
    column: columnOf(loan.opened),
    opens: opened + saleDays.filter((day) => day < opened).length * SALE,
    falls: due[sales.indexOf(loan)] ?? Infinity,
  };
});
/** The blocks that fall, one after the other. */
const falling = sales.map((loan) => loans.indexOf(loan));
/** The loan of the first screen. The reading stays there after its sale, which shows that every block can be read. */
export const HOME = loans.findIndex(({ coin, opened }) => coin === 'BTC' && opened === '2025-10');

/** A moment of the scene: the day on its clock, and the column that the guard has reached, or -1 before it sets out. */
export interface Moment {
  day: number;
  guard: number;
}
/** The guard comes to each coin a little later than to the one above it, in columns. */
const LEAN = 0.12;
export const WITHOUT: Moment = { day: LAST, guard: -1 };
export const WITH: Moment = { day: LAST, guard: MONTHS + 2 };

/** Which parts of the scroll belong to the years and to the guard. */
const YEARS = [0.02, 0.56] as const;
const PASS = [0.65, 0.93] as const;
const share = (place: number, [from, to]: readonly [number, number]) => clamp((place - from) / (to - from), 0, 1);
export const momentAt = (place: number): Moment => ({ day: share(place, YEARS) * LAST, guard: place < PASS[0] ? -1 : share(place, PASS) * WITH.guard });

/** What a block shows: a loan that is not opened yet, one that is open, one that is open because of the guard, one that the lender has sold. */
export const STATES = ['ahead', 'open', 'saved', 'sold'] as const;
export type State = (typeof STATES)[number];

function stateOf({ loan, row, column, opens, falls }: Block, { day, guard }: Moment): State {
  if (day < opens) return 'ahead';
  if (column < guard - row * LEAN) return loan.guarded.sold ? 'sold' : loan.without.sold ? 'saved' : 'open';
  return day >= falls ? 'sold' : 'open';
}

export function wallAt(moment: Moment) {
  const { day, guard } = moment;
  const sold = COINS.map(() => 0);
  const states = blocks.map((block) => {
    const state = stateOf(block, moment);
    if (state === 'sold') sold[block.row]!++;
    return state;
  });

  const gone = due.findLastIndex((time) => time <= day) + 1;
  const today = Math.max(gone && saleDays[gone - 1]!, day - gone * SALE);
  const whole = Math.ceil(guard - LEAN * (COINS.length - 1)) - 1; // the last month in which all ten coins have the guard
  const by =
    whole >= MONTHS - 1
      ? 'with Floorkeeper'
      : whole >= 0
        ? `with it to ${month(Date.UTC(2020, 1 + whole))}`
        : guard < 0 && day < LAST
          ? `by ${date(START + today * DAY)}`
          : 'without Floorkeeper';
  const texts: Record<string, string> = { sold: String(sold.reduce((sum, one) => sum + one)), by };
  for (const [row, one] of sold.entries()) texts[`sold-${row}`] = String(one);

  // A line goes along with the day, and then with the guard.
  const line = guard < 0 ? today / 30.44 : guard;
  const picture: Picture = { scan: { transform: at((Math.min(line, MONTHS) / MONTHS) * SIDE, 0), opacity: day > 0 && line < MONTHS + 1 ? 1 : 0 } };
  return { states, texts, picture, /** The block that was the last to fall. */ latest: falling[clamp(gone - 1, 0, falling.indexOf(HOME))]! };
}

/** The frame around the block that is read. */
export const frameAt = (block: number): Picture => ({ cursor: { transform: at((blocks[block]!.column / MONTHS) * SIDE, (blocks[block]!.row / COINS.length) * SIDE) } });

const ended = ({ sold, left }: Outcome) => `${sold ? `sold on ${date(sold)}` : 'open all year'}, ${number(Math.abs(left))} USDT ${left < 0 ? 'still owed' : 'left'}.`;
export function spokenAt(block: number) {
  const { coin, opened, without, guarded } = blocks[block]!.loan;
  return { loan: `${coin}, opened ${month(opened)}.`, bare: ended(without), kept: ended(guarded) };
}

/** The block at a place of the wall, from 0 to 1 each way, or the first one of its coin: some coins were listed later. */
export function blockAt(across: number, down: number) {
  const row = clamp(Math.floor(down * COINS.length), 0, COINS.length - 1);
  const column = clamp(Math.floor(across * MONTHS), 0, MONTHS - 1);
  return blocks.findIndex((block) => block.row === row && block.column >= column);
}

/** The block to which a key takes the reading from another one, or null when it is not a key of the wall. */
export function nextTo(block: number, key: string) {
  const { row, column } = blocks[block]!;
  const mine = blocks.flatMap((other, n) => (other.row === row ? [n] : []));
  const below = blocks.findIndex((other) => other.row > row && other.column === column);
  const above = blocks.findLastIndex((other) => other.row < row && other.column === column);
  const [first, last] = [mine[0]!, mine.at(-1)!];
  const to = {
    ArrowLeft: Math.max(first, block - 1),
    ArrowRight: Math.min(last, block + 1),
    ArrowUp: above < 0 ? block : above,
    ArrowDown: below < 0 ? block : below,
    Home: first,
    End: last,
  }[key];
  return to ?? null;
}

/** How high a block that has fallen still stands. */
export const FALLEN = 0.2;
/** The part of its row that a block fills. */
const HIGH = 0.85;

/** All blocks of one state at the end, as one path. */
export function pathOf(state: State) {
  const { states } = wallAt(WITH);
  const [w, h] = [SIDE / MONTHS, SIDE / COINS.length];
  const high = Math.round(h * HIGH * (state === 'sold' ? FALLEN + 0.04 : 1)); // the gap is drawn over the edges, which a low block feels most
  return blocks
    .filter((_, n) => states[n] === state)
    .map(({ row, column }) => `M${Math.round(column * w)} ${Math.round((row + 1) * h - high)}h${Math.round(w)}v${high}h${-Math.round(w)}z`)
    .join('');
}

/** The place of a block on a canvas, in whole pixels, so that it can be wiped without a trace. */
export function boxOf({ row, column }: Block, w: number, h: number, gap: number) {
  const [left, right] = [Math.round((column / MONTHS) * w + gap / 2), Math.round(((column + 1) / MONTHS) * w - gap / 2)];
  const [top, foot] = [Math.round(((row + 1 - HIGH) / COINS.length) * h + gap / 2), Math.round(((row + 1) / COINS.length) * h - gap / 2)];
  return [left, top, right - left, foot - top] as const;
}
