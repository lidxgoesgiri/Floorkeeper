import { number, wholeMonth } from '@/lib/format';
import { bitcoin, falls } from '@/lib/results';
import type { Picture } from './picture';
import { at, clamp, percent, SIDE, soft } from './plot';

const [LOW, HIGH] = [Math.log10(170), Math.log10(230_000)];
export const x = (loan: number) => ((loan + 0.5) / bitcoin.length) * SIDE;
export const y = (money: number) => ((HIGH - Math.log10(money)) / (HIGH - LOW)) * SIDE;

const pairs = bitcoin.map(({ without, guarded }, loan) => ({ x: Math.round(x(loan)), from: Math.round(y(without.left)), to: y(guarded.left) }));
// A line of no length with round ends is a dot.
export const rings = pairs.map((pair) => `M${pair.x} ${pair.from}h1`).join('');

/** Every dot starts on its ring, without the guard, and travels to where the guard took that loan, one after the other. */
export function pairsAt(grown: number): Picture {
  const now = pairs.map((pair, loan) => ({ ...pair, now: Math.round(pair.from + (pair.to - pair.from) * soft(clamp(grown * 1.8 - (loan / pairs.length) * 0.8, 0, 1))) }));
  return {
    stems: { d: now.map((pair) => `M${pair.x} ${pair.from}V${pair.now}`).join('') },
    dots: { d: now.map((pair) => `M${pair.x} ${pair.now}h1`).join('') },
  };
}

/** The loan that is read until somebody points at another. */
export const HOME = bitcoin.findIndex((loan) => loan.opened === '2020-12');
/** The loan whose dot is halfway: the reading goes along with it and stops at home, which shows that the others can be read too. */
export const frontAt = (grown: number) => clamp(Math.floor(((grown * 1.8 - 0.5) / 0.8) * pairs.length), 0, HOME);

export const glassAt = (loan: number): Picture => ({ glass: { transform: at(x(loan), 0) } });
export function spokenAt(loan: number) {
  const { opened, without, guarded } = bitcoin[loan]!;
  const gain = guarded.left - without.left;
  return {
    money: `Opened in ${wholeMonth(opened)}: ${number(guarded.left)} USDT left with Floorkeeper, ${number(without.left)} without.`,
    verdict: `It ${gain < 0 ? 'cost' : 'saved'} ${number(Math.abs(gain))}.`,
  };
}

/** The height of the drawing of 10 October 2025, in percent of the price. */
export const DEEPEST = 76;

/** All coins fall at the same speed, and a bar gets its number where it stops. */
export function fallsAt(fallen: number): Picture {
  return Object.fromEntries(
    falls.map(([coin, deep]) => {
      const now = Math.min(deep, fallen * 72);
      return [coin, { height: percent((now / DEEPEST) * SIDE), 'data-broke': now > 50, 'data-done': now === deep }];
    }),
  );
}
