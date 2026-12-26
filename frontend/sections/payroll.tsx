'use client';

import { empty, months, payrollAt, readingAt, spokenAt, WAGES, x, y, year } from '@/drawing/payroll';
import { part } from '@/drawing/picture';
import { at, percent } from '@/drawing/plot';
import { dayOfYear, number } from '@/lib/format';
import { facts, payroll } from '@/lib/results';
import { useScene } from '@/lib/use-scene';
import { payroll as scene } from '@/scenes/payroll';
import { Cross, Paths, Title } from './marks';
import './payroll.css';

const end = payrollAt(payroll.last);
const mark = readingAt(payroll.last);
const treasuries = [
  { name: 'With', more: ' Floorkeeper', paid: WAGES, read: 'paid-kept' },
  { name: 'Without', more: '', paid: facts.wagesPaidWithout, read: 'paid-bare' },
];

export function Payroll() {
  const { day, text } = spokenAt(payroll.last);
  return (
    <section ref={useScene(scene)} className="payroll" id="payroll" aria-labelledby="payroll-h" {...part('payroll', end)}>
      <div className="payroll-head">
        <Title id="payroll-h">The same idea pays the wages</Title>
        <p>
          A team puts 150,000 USDT into ether and owes {number(payroll.wage)} USDT of wages on the first of every month. Here the floor is the wages still to pay, and each payday takes
          one step off it. Once a day Floorkeeper keeps enough of the money in dollars to survive a fall of half. All twelve wages get paid. Without it the money runs out after the
          eighth. The code is in <a href="https://github.com/BYTEX-TRADE/bytex/pull/5471">a pull request of its own</a>.
        </p>
      </div>
      <div className="track">
        <div className="pin">
          <div
            className="treasury"
            role="slider"
            tabIndex={0}
            aria-label="A year of a payroll treasury in ether"
            aria-valuemin={0}
            aria-valuemax={payroll.last}
            aria-valuenow={payroll.last}
            aria-valuetext={`${day} ${text}`}
          >
            <div className="plot" aria-hidden="true">
              <Paths>
                {months.map(({ tall, wide }, month) => (
                  <g key={month}>
                    <g {...part(`month-${month}`, end)}>
                      {tall && <path className={`pillar${wide ? ' tall' : ''}`} d={tall} />}
                      {wide && <path className={`pillar${tall ? ' wide' : ''}`} d={wide} />}
                    </g>
                  </g>
                ))}
                <path className="paint" {...part('paint', end)} />
                <path className="edge" {...part('edge', end)} />
                <path className="edge" d={`M-600 ${y(0).toFixed()}H10600`} />
              </Paths>
              <Paths {...part('past', end)}>
                <path className="under" d={year.without} />
                <path className="price bare" d={year.without} />
                <path className="price" d={year.money} />
              </Paths>
              <div className="out">
                <Cross style={{ transform: at(x(empty), y(payroll.without[empty]!)) }} />
                <p className="mark tag" style={{ transform: at(x(empty), y(payroll.without[empty]!)) }}>
                  <span className="full">Without Floorkeeper: empty</span>
                  <span className="brief">Empty</span> on {dayOfYear(payroll.time(empty))}
                  <span className="full"> 2026</span>
                </p>
              </div>
              <p className="mark tag missing" style={{ transform: at(x(payroll.last), y(payroll.leftWithout)) }}>
                {number(-payroll.leftWithout)} short
              </p>
              <p className="mark tag halo left" style={{ transform: at(x(payroll.last), y(40_000)) }}>
                {number(payroll.left)} left
              </p>
              <i className="mark bar" {...part('bar', mark)} />
              <i className="mark head" {...part('bar-kept', mark)} />
              <i className="mark head hollow" {...part('bar-bare', mark)} />
            </div>
            <div className="wages" aria-hidden="true">
              {treasuries.map(({ name, more, paid, read }) => (
                <p key={name}>
                  <span className="note">
                    {name}
                    <span className="brief">
                      {more}: <span data-read={read}>{paid}</span> of {WAGES} wages paid
                    </span>
                  </span>
                  {payroll.due.map((payday, wage) => (
                    <i key={wage} className={`on ${wage < paid ? 'paid' : 'unpaid'}`} style={{ left: percent(x(payday)) }} />
                  ))}
                </p>
              ))}
            </div>
          </div>
          <div className="wall-foot">
            <p className="read">
              <b data-read="day">{day}</b> <span data-read="text">{text}</span>
            </p>
            <ul className="key">
              <li>
                <i className="kept" />
                with Floorkeeper
              </li>
              <li>
                <i className="bare" />
                without
              </li>
              <li>
                <i className="floor" />
                wages still to pay
              </li>
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
