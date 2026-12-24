'use client';

import { DEEPEST, fallsAt } from '@/drawing/pairs';
import { part } from '@/drawing/picture';
import { percent, SIDE } from '@/drawing/plot';
import { falls } from '@/lib/results';
import { useScene } from '@/lib/use-scene';
import { falls as scene } from '@/scenes/falls';

const names: Record<string, string> = {
  BTC: 'bitcoin',
  ETH: 'ether',
  SOL: 'Solana',
  XRP: 'XRP',
  BNB: 'BNB',
  LTC: 'Litecoin',
  DOGE: 'Dogecoin',
  LINK: 'Chainlink',
  ADA: 'Cardano',
  AVAX: 'Avalanche',
};
const end = fallsAt(1);

/** How deep ten coins fell between two checks. The bars hang from the price at the last check. */
export function Falls() {
  return (
    <div
      ref={useScene(scene)}
      className="falls"
      role="img"
      aria-label={`Fall between two checks on 10 October 2025: ${falls.map(([coin, deep]) => `${names[coin]} ${Math.round(deep)}%`).join(', ')}. The loans were set to survive 50%.`}
    >
      {falls.map(([coin, deep]) => (
        <div key={coin}>
          <span className="axis">{coin}</span>
          <i {...part(coin, end)}>
            <span className="axis halo">{`${Math.round(deep)}%`}</span>
          </i>
        </div>
      ))}
      <p className="tag halo" style={{ top: percent((50 / DEEPEST) * SIDE) }}>
        <span className="full">Set to survive 50%</span>
        <span className="brief">Setting: 50%</span>
      </p>
    </div>
  );
}
