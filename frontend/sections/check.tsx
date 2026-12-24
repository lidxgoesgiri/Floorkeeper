'use client';

import { checkAt, figuresAt, FLOOR, PRICE_AT, y } from '@/drawing/check';
import { part } from '@/drawing/picture';
import { at, percent } from '@/drawing/plot';
import { useScene } from '@/lib/use-scene';
import { check } from '@/scenes/check';
import { Cross, Measure, Paths, standing, Title, Words } from './marks';
import './check.css';

/** The last of the four steps, in both cuts of the letters. */
const end = {
  ...checkAt(4, { w: 390, h: 300, tall: true }),
  ...checkAt(4, { w: 840, h: 756, tall: false }),
};

const figures = figuresAt(4);

/** A number that moves with the drawing. Whoever has it read out hears how it ends. */
const Figure = ({ name }: { name: keyof typeof figures }) => (
  <strong className="figure">
    <span className="sr">{figures[name]}</span>
    <span aria-hidden="true" data-read={name}>
      {figures[name]}
    </span>
  </strong>
);

export function Check() {
  return (
    <section ref={useScene(check)} className="check" id="check" aria-labelledby="check-h">
      <header>
        <Title id="check-h">What happens at one check</Title>
        <p>The loan from the first screen, on its first day: coins worth 20,000 USDT, with 10,000 of that borrowed.</p>
      </header>
      <ol className="steps">
        <li>
          <strong className="figure">
            <span {...standing(1)}>
              <Words>37.5%</Words>
            </span>
          </strong>
          <h3>Measure the room.</h3>
          <p>
            The lender sells when what you owe reaches 80% of what the coins are worth. You owe 10,000, so the floor is 12,500. The coins can lose 37.5% before they meet it.
          </p>
        </li>
        <li>
          <Figure name="supposed" />
          <h3>Suppose the worst.</h3>
          <p>The setting says 50%. If the coins halved before the next check, they would land at 10,000, under the floor. The lender would have sold them on the way down.</p>
        </li>
        <li>
          <Figure name="short" />
          <h3>Short just enough.</h3>
          <p>
            A short earns when the price falls. The rule sells 7,500 USDT of the perpetual contract: the floor times 0.60, which is{' '}
            <span className="formula">(1.10 − 1.60 × 0.50) ÷ 0.50</span>.
          </p>
        </li>
        <li>
          <Figure name="floor" />
          <h3>Let it fall.</h3>
          <p>The coins halve. The short has earned 3,750, so you owe 6,250 and the floor is 7,812. The loan is open, and the rule measures again.</p>
        </li>
      </ol>
      <div className="view">
        <div className="plot" role="img" aria-label="The coins fall from 20,000 to 10,000 USDT while the short lowers the floor from 12,500 to 7,812 USDT.">
          <Paths>
            <path className="pillar wide" {...part('wide', end)} />
            <path className="pillar tall" {...part('tall', end)} />
            <path className="paint" {...part('paint', end)} />
            <path className="edge" {...part('edge', end)} />
          </Paths>
          <p className="mark ground halo" {...part('ground', end)}>
            <span className="big" {...part('floor', end)} />
            <span className="note">
              <span className="full">the floor, </span>for <span {...part('owed', end)} /> owed
            </span>
          </p>

          <div className="supposed" {...part('supposed', end)}>
            <Paths>
              <path className="ghost" {...part('supposed-line', end)} />
            </Paths>
            <i className="mark landing" {...part('supposed-end', end)} />
            <div {...part('supposed-cross', end)}>
              <Cross style={{ transform: at(PRICE_AT, y(FLOOR)) }} />
            </div>
            <p className="mark landed wide halo" style={{ transform: at(PRICE_AT, y(10_000)) }}>
              <span {...part('supposed-text', end)}>
                <b className="tag">10,000</b>
                <span className="note">if they halve</span>
              </span>
            </p>
          </div>

          <div className="short" {...part('short', end)}>
            <i className="gain" {...part('gain', end)} />
            <p className="halo" {...part('short-text', end)}>
              <span className="tag">Short: 7,500</span>
              <span className="note" {...part('earned', end)} />
            </p>
          </div>

          <div className="coins mark" {...part('coins', end)}>
            <i className="shaft" style={{ width: percent(PRICE_AT) }} />
            <i className="head" style={{ left: percent(PRICE_AT) }} />
            <p className="halo">
              <span className="big" {...part('worth', end)} />
              <span className="note">
                <span className="full">USDT, </span>your coins
              </span>
            </p>
          </div>
          <Measure name="room" picture={end} />
        </div>
      </div>
    </section>
  );
}
