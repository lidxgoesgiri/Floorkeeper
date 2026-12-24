'use client';

import { pairsAt, rings, x, y } from '@/drawing/pairs';
import { part } from '@/drawing/picture';
import { percent } from '@/drawing/plot';
import { number, wholeMonth } from '@/lib/format';
import { bitcoin } from '@/lib/results';
import { Paths } from './marks';

const end = pairsAt(1);
/** The loan that is read until somebody points at another. */
const home = bitcoin.findIndex((loan) => loan.opened === '2020-12');

function readingOf(loan: number) {
  const { opened, without, guarded } = bitcoin[loan]!;
  const gain = guarded.left - without.left;
  return {
    money: `Opened in ${wholeMonth(opened)}: ${number(guarded.left)} USDT left with Floorkeeper, ${number(without.left)} without.`,
    verdict: `It ${gain < 0 ? 'cost' : 'saved'} ${number(Math.abs(gain))}.`,
  };
}

/** Every bitcoin loan twice: a ring without the guard, a dot with it. */
export function Pairs() {
  const { money, verdict } = readingOf(home);
  const years = bitcoin.flatMap(({ opened }, loan) => (!loan || opened.endsWith('-01') ? [[opened.slice(0, 4), loan] as const] : []));
  return (
    <>
      <div
        className="pairs"
        role="slider"
        tabIndex={0}
        aria-label={`${bitcoin.length} bitcoin loans by the month they were opened`}
        aria-valuemin={0}
        aria-valuemax={bitcoin.length - 1}
        aria-valuenow={home}
        aria-valuetext={`${money} ${verdict}`}
      >
        <div className="plot" aria-hidden="true">
          {[100_000, 10_000, 1_000].map((value) => (
            <i key={value} className={`rule${value === 10_000 ? ' own' : ''}`} style={{ top: percent(y(value)) }} />
          ))}
          <i className="glass" style={{ left: percent(x(home)) }} />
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
        {money} <b>{verdict}</b>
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
    </>
  );
}
