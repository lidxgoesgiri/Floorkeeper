'use client';

import { blocks, COINS, MONTHS, stateOf, wallOf, years } from '@/drawing/wall';
import { date, month, number } from '@/lib/format';
import { facts, type Loan, type Outcome } from '@/lib/results';
import { Digits, Paths, Title } from './marks';
import './wall.css';

/** The loan of the first screen. */
const first = blocks.findIndex(({ loan }) => loan.coin === 'BTC' && loan.opened === '2025-10');

const outcome = ({ sold, left }: Outcome) => `${sold ? `sold on ${date(sold)}` : 'open all year'}, ${number(Math.abs(left))} USDT ${left < 0 ? 'still owed' : 'left'}`;

const Reading = ({ loan }: { loan: Loan }) => (
  <>
    <b>
      {loan.coin}, opened {month(loan.opened)}.
    </b>{' '}
    Without Floorkeeper: {outcome(loan.without)}.<br />
    With it: {outcome(loan.guarded)}.
  </>
);

export function Wall() {
  const { loan, row, column } = blocks[first]!;
  return (
    <section className="wall" id="loans" aria-labelledby="loans-h">
      <div className="wall-head">
        <Title id="loans-h">{`${facts.loans} loans, one a month in ten coins`}</Title>
        <p>
          Each block is a loan like the first one, opened between February 2020 and December 2025 and run for a year in the Engine. A block that has dropped is a loan the lender sold.
        </p>
        <fieldset className="switch live">
          <legend className="sr">Which loans to show</legend>
          <label>
            <input type="radio" name="guard" value="without" />
            <span>Without Floorkeeper</span>
          </label>
          <label>
            <input type="radio" name="guard" value="with" defaultChecked />
            <span>With Floorkeeper</span>
          </label>
        </fieldset>
        <p className="count" aria-live="polite">
          <b>
            <Digits text={String(facts.soldGuarded)} />
          </b>{' '}
          <span>
            of {facts.loans} loans
            <br />
            sold by the lender
            <br />
            <i>with Floorkeeper</i>
          </span>
        </p>
      </div>
      <div className="facade" tabIndex={0} role="group" aria-label={`${facts.loans} loans. Use the arrow keys to read them one by one.`}>
        <div className="shelves" aria-hidden="true">
          {COINS.map((coin, at) => (
            <p key={coin}>
              <span className="tag">{coin}</span>
              <b>{blocks.filter((block) => block.row === at && stateOf(block.loan, true) === 'sold').length}</b>
            </p>
          ))}
        </div>
        <span className="axis sum" aria-hidden="true">
          sold
        </span>
        <div className="plot" aria-hidden="true">
          {years.map(({ year, column }) => (
            <span key={year} className="axis" style={{ left: `${(column / MONTHS) * 100}%` }}>
              {year}
            </span>
          ))}
          <Paths>
            {(['open', 'saved', 'sold'] as const).map((state) => (
              <path key={state} className={`block ${state}`} d={wallOf(state)} />
            ))}
          </Paths>
          <i className="cursor" style={{ left: `${(column / MONTHS) * 100}%`, top: `${row * 10}%` }} />
        </div>
      </div>
      <div className="wall-foot">
        <p className="loan" role="status">
          <Reading loan={loan} />
        </p>
        <ul className="key">
          <li>
            <i className="saved" />
            {facts.saved} sold without Floorkeeper, open with it
          </li>
          <li>
            <i className="sold" />
            sold by the lender
          </li>
          <li>
            <i className="open" />
            open either way
          </li>
        </ul>
      </div>
    </section>
  );
}
