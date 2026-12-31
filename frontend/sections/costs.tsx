import { facts } from '@/lib/results';
import { number } from '@/lib/format';
import { Falls } from './falls';
import { standing, Title, Words } from './marks';
import { Pairs } from './pairs';
import './costs.css';

const table = [
  ['Sold by the lender', [...facts.worth.sold.map(String), 'no lender']],
  ['A tenth ended at or below', facts.worth.tenth.map((value) => number(value))],
  ['Half ended at or below', facts.worth.half.map((value) => number(value))],
  ['Average', facts.worth.average.map((value) => number(value))],
] as const;

export function Costs() {
  return (
    <section className="costs" id="costs" aria-labelledby="costs-h">
      <Title id="costs-h">What it costs, and where it breaks</Title>
      <div className="cost">
        <header>
          <h3>A rising coin costs you money.</h3>
          <p>
            The short loses when the price climbs. Of {facts.bitcoin} bitcoin loans, {facts.less} ended with less because of Floorkeeper and {facts.more} with more.
          </p>
        </header>
        <Pairs />
      </div>
      <div className="cost">
        <header>
          <h3>A fall past your setting breaks the loan.</h3>
          <p>
            On 10 October 2025 six coins lost more than half of their price between two checks. Of the {facts.soldGuarded} loans that fell on the wall above, {facts.soldInOctober} fell
            in that hour, and {facts.belowZeroInOctober} of them ended below zero.
          </p>
        </header>
        <Falls />
        <p className="fine">Lowest spot price after the check at 20:00 UTC, against the price at that check.</p>
      </div>
      <div className="worth">
        <header>
          <h3>Without a loan you risk less.</h3>
          <p>Floorkeeper keeps a loan open. It does not make borrowing safer than not borrowing.</p>
        </header>
        <table {...standing(table.length * 3)}>
          <caption>USDT left from 10,000 of your own in bitcoin after a year, started in each of {facts.bitcoin} months. Rounded to 100.</caption>
          <thead>
            <tr>
              <td />
              <th scope="col">Loan with Floorkeeper</th>
              <th scope="col">Loan without it</th>
              <th scope="col">No loan</th>
            </tr>
          </thead>
          <tbody>
            {table.map(([name, values], row) => (
              <tr key={name}>
                <th scope="row">{name}</th>
                {values.map((value, column) => (
                  <td key={column}>
                    <Words from={row * 3 + column}>{value}</Words>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
