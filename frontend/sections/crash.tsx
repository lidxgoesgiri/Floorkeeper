'use client';

import { CHECKS, crashAt, pricesOf, spokenAt, TOP, verdictsAt, x, y } from '@/drawing/crash';
import { part } from '@/drawing/picture';
import { percent } from '@/drawing/plot';
import { useScene } from '@/lib/use-scene';
import { crash } from '@/scenes/crash';
import { Cross, Digits, Measure, Paths, Title } from './marks';
import './crash.css';

const DROP = 0.5;
const night = pricesOf('night');
const end = {
  ...crashAt(night, DROP, { w: 308, h: 372, tall: true }),
  ...crashAt(night, DROP, { w: 848, h: 659, tall: false }),
};

const crashes = [
  ['slide', 'Slow slide'],
  ['night', 'Overnight crash'],
  ['bounce', 'Crash and recovery'],
  ['cliff', 'Straight down'],
] as const;

const verdicts = verdictsAt(night, DROP);
const Verdict = ({ loan, name }: { loan: 'kept' | 'bare'; name: string }) => (
  <div className={loan}>
    <dt>{name}</dt>
    <dd>
      <Digits name={`${loan}-left`} text={verdicts[`${loan}-left`]} />
      <small data-read={`${loan}-how`}>{verdicts[`${loan}-how`]}</small>
    </dd>
  </div>
);

export function Crash() {
  return (
    <section ref={useScene(crash)} className="crash" id="draw" aria-labelledby="draw-h" {...part('crash', end)}>
      <Title id="draw-h">Draw a crash. Try to break it.</Title>
      <p className="lead">
        Drag the pen and you decide what the price does next. Each mark on the ruler is one check, four hours after the last. The strategy’s own formula answers as you draw.
      </p>
      <div className="sheet">
        <div className="plot">
          <div aria-hidden="true">
            <i className="old" {...part('old', end)} />
            <i className="old gone" {...part('gone', end)} />
            <svg className="mark torn" viewBox="-10 0 10 22" {...part('torn', end)}>
              <path d="M0 0l-8 7.500l7 6.600l-9 7.900" />
            </svg>
            <Paths>
              <path className="pillar wide" {...part('wide', end)} />
              <path className="pillar tall" {...part('tall', end)} />
              <path className="paint" {...part('paint', end)} />
              <path className="edge" {...part('edge', end)} />
            </Paths>
            <div className="ruler">
              <svg viewBox="0 0 10000 16" preserveAspectRatio="none">
                <path d={Array.from({ length: CHECKS + 1 }, (_, check) => `M${Math.round(x(check * 4))} 0v${check % 6 ? 8 : 16}`).join('')} />
              </svg>
              {Array.from({ length: CHECKS / 6 + 1 }, (_, day) => (
                <span key={day} className={`axis halo${day % 2 ? ' odd' : ''}`} style={{ left: percent(x(day * 24)) }}>
                  {day ? `day ${day}` : 'open'}
                </span>
              ))}
            </div>
            {[1.25, 1, 0.75, 0.5, 0.25].map((price) => (
              <span key={price} className="axis halo share" style={{ top: percent(y(price)) }}>
                {`${price * 100}%`}
              </span>
            ))}
            <Paths>
              <path className="price" {...part('price', end)} />
              <path className="ghost" {...part('after', end)} />
            </Paths>
            <Cross {...part('cross-bare', end)} />
            <Cross {...part('cross-kept', end)} />
            <Measure name="room" picture={end} />
            <p className="mark hint level halo live" {...part('hint', end)} />
            <p className="mark lost tag halo" {...part('lost', end)}>
              Sold without <span>Floorkeeper</span>
            </p>
          </div>
          <div
            className="pen live"
            role="slider"
            tabIndex={0}
            aria-label="The pen. Left and right arrows move it by one check, up and down arrows change the price."
            aria-valuemin={0}
            aria-valuemax={TOP * 100}
            aria-valuenow={Math.round(night.at(-1)! * 100)}
            aria-valuetext={spokenAt(night)}
            {...part('pen', end)}
          />
        </div>
      </div>
      <div className="controls">
        <div className="chips live" role="group" aria-label="Ready-made crashes">
          {crashes.map(([name, text]) => (
            <button key={name} className="chip" type="button" value={name} aria-pressed={name === 'night'}>
              {text}
            </button>
          ))}
        </div>
        <div className="setting live">
          <label htmlFor="drop">
            <span>The one setting: the fall it must survive between two checks</span>
            <output htmlFor="drop" data-read="drop" aria-live="off">
              {`${DROP * 100}%`}
            </output>
          </label>
          <input id="drop" type="range" min={20} max={70} step={5} defaultValue={DROP * 100} aria-valuetext={`${DROP * 100}%`} />
        </div>
        <dl className="verdict">
          <Verdict loan="kept" name="With Floorkeeper" />
          <Verdict loan="bare" name="Without" />
        </dl>
        <p className="fine">
          Made-up prices, the real rule. Fees, funding and interest are left out, and so are the coins it sells when there is too little margin for a larger short. The coin and the
          short move together here. In the Engine they can move one after the other, which is how <a href="#costs">loans broke on 10 October 2025</a>.
        </p>
      </div>
      <p className="sr" role="status" />
    </section>
  );
}
