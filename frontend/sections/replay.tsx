'use client';

import type { ReactNode } from 'react';
import { part } from '@/drawing/picture';
import { floorOf, kept, months, old, orders, peak, readingsAt, replayAt, roomiest, spokenAt, x, y, year } from '@/drawing/replay';
import { at, percent } from '@/drawing/plot';
import { dayOfYear, month, number } from '@/lib/format';
import { SAFETY } from '@/lib/guard';
import { loan } from '@/lib/results';
import { useScene } from '@/lib/use-scene';
import { measure } from '@/drawing/measure';
import { replay } from '@/scenes/replay';
import { Cross, Digits, Measure, Paths } from './marks';
import './replay.css';

/** The end of the year in both cuts of the letters. The stylesheet shows the one that fits, and a script puts the real size in. */
const end = {
  ...replayAt(loan.last, { w: 390, h: 470, tall: true }),
  ...replayAt(loan.last, { w: 1440, h: 640, tall: false }),
};
const born = measure('born', x(0), y(loan.price[0]!), y(floorOf(0) * SAFETY), '');
const letters = Array.from('FLOORKEEPER');

const Label = ({ name, place, big, small }: { name: string; place: string; big: string; small: ReactNode }) => (
  <p className={`mark ${name}`} style={{ transform: place }}>
    <span className="level">{big}</span>
    <span className="note">{small}</span>
  </p>
);

export function Replay() {
  const now = readingsAt(loan.last);
  const { price: first } = readingsAt(0);
  return (
    <section ref={useScene(replay)} className="replay" id="replay" aria-label="A year of one loan" {...part('replay', end)}>
      <div className="track">
        <div className="screen pin">
          <div className="drawing">
            <div
              className="plot"
              role="img"
              aria-label={`The price of bitcoin from October 2025 to October 2026 and the price at which the lender sells the coins. Without Floorkeeper that floor stays at about 73,000 USDT and the price breaks it on ${dayOfYear(loan.time(loan.soldAt))} 2026. With Floorkeeper the floor falls together with the price and is never reached.`}
            >
              <Paths className="paths plank">
                {['rim', 'face'].map((side) => (
                  <path key={side} className={`plank-${side}`} d={`M0 ${old.start.toFixed()}L${old.x.toFixed()} ${old.y.toFixed()}`} />
                ))}
              </Paths>
              {[0, 1, 2, 3, 4].map((n) => (
                <i key={n} className="piece" {...part(`piece-${n}`, end)} />
              ))}
              <svg className="mark torn" viewBox="-10 0 10 22" style={{ transform: at(old.x, old.y) }} aria-hidden="true">
                <path d="M0 0l-8 7.5l7 6.600l-9 7.900" />
              </svg>
              <p className="mark spare tag beside" style={{ transform: at(old.x, old.y) }}>
                The floor without Floorkeeper
              </p>

              <Paths>
                {['wide', 'tall'].map((cut) => (
                  <g key={cut} className={cut === 'wide' ? 'beside' : 'stacked'}>
                    {letters.map((_, n) => (
                      <path key={n} className="pillar" {...part(`${cut}-${n}`, end)} />
                    ))}
                  </g>
                ))}
                <path className="paint" {...part('ahead-paint', end)} />
                <path className="edge" {...part('ahead-edge', end)} />
              </Paths>
              <Paths {...part('past', end)}>
                <path className="paint done" d={year.paint} />
                <path className="edge done" d={year.edge} />
                <path className="price" d={year.price} />
              </Paths>

              <div className="sale">
                <Cross style={{ transform: at(old.x, old.y) }} />
                <Label name="sold beside" place={at(old.x, old.y)} big="Sold" small={`on ${dayOfYear(loan.time(loan.soldAt))}, ${number(loan.without.left)} USDT left`} />
                <Label
                  name="sold stacked"
                  place={at(old.x, old.y)}
                  big="Sold"
                  small={
                    <>
                      without <span className="full">Floorkeeper</span>
                      <span className="brief">it</span>
                    </>
                  }
                />
              </div>
              <Label name="kept beside" place={at(kept.x, kept.y)} big="Still open" small={`after a year, ${number(loan.left)} USDT left`} />
              <Label name="kept stacked" place={at(kept.x, kept.y)} big="Still open" small="with Floorkeeper" />
              <p className="mark peak tag" style={{ transform: at(x(peak), y(loan.price[peak]!)) }}>
                Price of one bitcoin
              </p>
              <p className="mark ask note live" style={{ transform: at(x(peak), y(loan.price[peak]!)) }}>
                Scroll, and a year goes by
              </p>
              <Measure name="born" picture={born} />
              <p className="mark opened beside" style={{ transform: at(x(0), (y(loan.price[0]!) + old.start) / 2) }}>
                <span className="tag">Loan opened</span>
                <span className="note">at {first}</span>
              </p>
              <p className="mark name tag beside" style={{ transform: at(roomiest.x, roomiest.y) }}>
                The floor with Floorkeeper
              </p>
              <Measure name="room" picture={end} />
              <i className="mark head" {...part('head', end)} />
            </div>
            <div className="words">
              <h1>When the price falls, Floorkeeper lowers the floor under your loan.</h1>
              <p>
                If you borrow dollars against bitcoin, the lender sells your coins once the price drops to a floor. Floorkeeper holds a short, which gains as the price falls and takes
                the floor down too. It checks the size every four hours.
              </p>
            </div>
          </div>

          <div className="panel">
            <div className="rounds" aria-hidden="true">
              {months.map((check, n) => (
                <span key={check} className={n % 3 || n === months.length - 1 ? 'beside' : undefined} style={{ left: percent(x(check)) }}>
                  {month(loan.time(check)).slice(0, n === 0 || n === 3 ? undefined : -5)}
                </span>
              ))}
              {orders.map((check, n) => (
                <i key={n} className="on" style={{ left: percent(x(check)) }} />
              ))}
            </div>
            <input className="time live" type="range" min={0} max={loan.last} defaultValue={loan.last} aria-label="Move through the year of the loan" aria-valuetext={spokenAt(loan.last)} />
            <div className="reads">
              <button className="play live" type="button" data-playing="false">
                <svg viewBox="0 0 18 18" aria-hidden="true">
                  <path className="go" d="M3 1.500v15l13-7.500z" fill="currentColor" />
                  <path className="wait" d="M3 2h4v14H3zM11 2h4v14h-4z" fill="currentColor" />
                </svg>
                <span>Play the year</span>
              </button>
              <dl className="when">
                <dt data-read="hour">{now.hour}</dt>
                <dd data-read="day">{now.day}</dd>
              </dl>
              <dl className="group">
                <div>
                  <dt>One bitcoin</dt>
                  <dd>
                    <Digits name="price" text={now.price} />
                  </dd>
                </div>
                <div>
                  <dt>The floor</dt>
                  <dd>
                    <Digits name="floor" text={now.floor} />
                  </dd>
                </div>
                <div>
                  <dt>Sold short</dt>
                  <dd>
                    <Digits name="short" text={now.short} /> <small>BTC</small>
                  </dd>
                </div>
              </dl>
              <dl className="money keep">
                <dt>
                  With Floorkeeper: Open<span className="more ends"> all year</span>
                </dt>
                <dd>
                  <Digits name="kept" text={now.kept} /> <small>of 10,000 USDT</small>
                </dd>
              </dl>
              <dl className="money bare">
                <dt>
                  Without:{' '}
                  <span className="until">Open</span>
                  <span className="since">
                    Sold<span className="more"> by the lender</span>
                  </span>
                </dt>
                <dd>
                  <Digits name="bare" text={now.bare} /> <small>of 10,000 USDT</small>
                </dd>
              </dl>
            </div>
          </div>
        </div>
      </div>
      <dl className="titleblock">
        <div>
          <dt>Loan</dt>
          <dd>10,000 USDT of your own and 10,000 borrowed, all in bitcoin</dd>
        </div>
        <div>
          <dt>Prices</dt>
          <dd>Binance, every hour, in USDT</dd>
        </div>
        <div>
          <dt>Backtest</dt>
          <dd>Bytex Engine 1.0.3</dd>
        </div>
        <div>
          <dt>Orders</dt>
          <dd>{orders.length}, marked above the numbers</dd>
        </div>
        <div>
          <dt>Yellow line</dt>
          <dd>a margin of 10% above the floor</dd>
        </div>
      </dl>
    </section>
  );
}
