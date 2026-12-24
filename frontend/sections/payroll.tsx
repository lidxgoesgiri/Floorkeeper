'use client';

import { empty, months, payrollAt, readingAt, WAGES, x, y, year } from '@/drawing/payroll';
import { part } from '@/drawing/picture';
import { at, percent } from '@/drawing/plot';
import { date, dayOfYear, number } from '@/lib/format';
import { facts, payroll } from '@/lib/results';
import { Cross, Paths } from './marks';
import './payroll.css';

const end = payrollAt(payroll.last);
const mark = readingAt(payroll.last);
const treasuries = [
  ['With Floorkeeper', WAGES],
  ['Without', facts.wagesPaidWithout],
] as const;

function readingOf(day: number) {
  const wages = WAGES - payroll.due.filter((payday) => payday <= day).length;
  const owed = wages ? `${wages} ${wages === 1 ? 'wage' : 'wages'} to pay, ${number(wages * payroll.wage)} USDT.` : 'No wage is left to pay.';
  const without = payroll.without[day]!;
  return {
    day: `${date(payroll.time(day))}.`,
    text: `${owed} The team has ${number(payroll.money[day]!)} with Floorkeeper. Without it, ${without < 0 ? `${number(-without)} is missing` : `the team has ${number(without)}`}.`,
  };
}

export function Payroll() {
  const { day, text } = readingOf(payroll.last);
  return (
    <section className="payroll" id="payroll" aria-labelledby="payroll-h" {...part('payroll', end)}>
      <div className="payroll-head">
        <h2 id="payroll-h">The same idea pays the wages</h2>
        <p>
          A team puts 150,000 USDT into ether and owes {number(payroll.wage)} USDT of wages on the first of every month. Here the floor is the wages still to pay, and each payday takes
          one step off it. Once a day Floorkeeper keeps enough of the money in dollars to survive a fall of half. All twelve wages get paid. Without it the money runs out after the
          eighth.
        </p>
      </div>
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
          {treasuries.map(([name, paid]) => (
            <p key={name}>
              <span className="note">
                {name === 'Without' ? 'Without' : 'With'}
                <span className="brief">
                  {name === 'Without' ? '' : ' Floorkeeper'}: <span data-paid={paid}>{paid}</span> of {WAGES} wages paid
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
          <b>{day}</b> {text}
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
    </section>
  );
}
