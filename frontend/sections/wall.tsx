'use client';

import { part } from '@/drawing/picture';
import { COINS, frameAt, HOME, MONTHS, pathOf, spokenAt, wallAt, WITH, years } from '@/drawing/wall';
import { facts } from '@/lib/results';
import { useScene } from '@/lib/use-scene';
import { wall as scene } from '@/scenes/wall';
import { Digits, Paths, Title } from './marks';
import './wall.css';

const { texts, picture } = wallAt(WITH);
const end = { ...picture, ...frameAt(HOME) };
const home = spokenAt(HOME);

export const Wall = () => (
  <section ref={useScene(scene)} className="wall" aria-labelledby="loans-h" data-part="wall">
    <div className="track">
      <span className="landing" id="loans" />
      <div className="pin">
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
          <p className="count">
            <b>
              <Digits name="sold" text={texts.sold!} />
            </b>{' '}
            <span>
              of {facts.loans} loans
              <br />
              sold by the lender
              <br />
              <i data-read="by">{texts.by}</i>
            </span>
          </p>
        </div>
        <div className="facade">
          <ul className="shelves">
            {COINS.map((coin, row) => (
              <li key={coin}>
                <span className="tag">{coin}</span>{' '}
                <span>
                  <b data-read={`sold-${row}`}>{texts[`sold-${row}`]}</b>
                  <span className="sr"> sold</span>
                </span>
              </li>
            ))}
          </ul>
          <span className="axis sum" aria-hidden="true">
            sold
          </span>
          <div className="plot" role="application" tabIndex={0} aria-label={`${facts.loans} loans. Use the arrow keys to read them one by one.`}>
            {years.map(({ year, column }) => (
              <span key={year} className="axis" style={{ left: `${(column / MONTHS) * 100}%` }} aria-hidden="true">
                {year}
              </span>
            ))}
            <Paths>
              {(['open', 'saved', 'sold'] as const).map((state) => (
                <path key={state} className="block" d={pathOf(state)} fill={`var(--${state})`} />
              ))}
            </Paths>
            <canvas aria-hidden="true" />
            <i className="scan" {...part('scan', end)} />
            <i className="cursor" {...part('cursor', end)} />
          </div>
        </div>
        <div className="wall-foot">
          <p className="loan">
            <b data-read="loan">{home.loan}</b> Without Floorkeeper: <span data-read="bare">{home.bare}</span>
            <br />
            With it: <span data-read="kept">{home.kept}</span>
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
      </div>
    </div>
    <p className="sr" role="status" />
  </section>
);
