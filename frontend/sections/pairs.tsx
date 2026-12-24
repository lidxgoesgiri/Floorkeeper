'use client';

import { glassAt, HOME, pairsAt, rings, spokenAt, x, y } from '@/drawing/pairs';
import { part } from '@/drawing/picture';
import { percent } from '@/drawing/plot';
import { number } from '@/lib/format';
import { bitcoin } from '@/lib/results';
import { useScene } from '@/lib/use-scene';
import { pairs as scene } from '@/scenes/pairs';
import { Paths } from './marks';

const end = { ...pairsAt(1), ...glassAt(HOME) };

/** Every bitcoin loan twice: a ring without the guard, a dot with it. */
export function Pairs() {
  const { money, verdict } = spokenAt(HOME);
  const years = bitcoin.flatMap(({ opened }, loan) => (!loan || opened.endsWith('-01') ? [[opened.slice(0, 4), loan] as const] : []));
  return (
    <div ref={useScene(scene)} style={{ display: 'contents' }}>
      <div
        className="pairs"
        role="slider"
        tabIndex={0}
        aria-label={`${bitcoin.length} bitcoin loans by the month they were opened`}
        aria-valuemin={0}
        aria-valuemax={bitcoin.length - 1}
        aria-valuenow={HOME}
        aria-valuetext={`${money} ${verdict}`}
      >
        <div className="plot" aria-hidden="true">
          {[100_000, 10_000, 1_000].map((value) => (
            <i key={value} className={`rule${value === 10_000 ? ' own' : ''}`} style={{ top: percent(y(value)) }} />
          ))}
          <i className="glass" {...part('glass', end)} />
          <Paths>
            <path className="stem" {...part('stems', end)} />
            <path className="ring" d={rings} />
            <path className="ring-hole" d={rings} />
            <path className="dot" {...part('dots', end)} />
          </Paths>
          {years.map(([year, loan]) => (
            <span key={year} className="axis year" style={{ left: percent(x(loan)) }}>
              {year}
            </span>
          ))}
          {[100_000, 10_000, 1_000].map((value) => (
            <span key={value} className={`axis halo money${value === 10_000 ? ' own' : ''}`} style={{ top: percent(y(value)) }}>
              {number(value)}
              {value === 10_000 && <span> put in</span>}
            </span>
          ))}
        </div>
      </div>
      <p className="read">
        <span data-read="money">{money}</span> <b data-read="verdict">{verdict}</b>
      </p>
      <ul className="key">
        <li>
          <i className="dot" />
          with Floorkeeper
        </li>
        <li>
          <i className="ring" />
          without
        </li>
        <li>USDT left after a year. The bold line is the 10,000 put in, and each line is ten times the one below.</li>
      </ul>
    </div>
  );
}
