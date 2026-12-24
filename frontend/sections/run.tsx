import { number } from '@/lib/format';
import { loan } from '@/lib/results';
import { commands } from './commands';
import './run.css';

const results = [
  ['Money left after the year', `${number(loan.left, 2)} USDT`],
  ['Loans sold by the lender', '0'],
  ['Deepest fall of your money on the way', `${loan.drawdownPercent}%`],
  ['Orders', String(loan.orders.length)],
  ['Trading fees', `${number(loan.fees, 2)} USDT`],
  ['Interest, twelve payments', `${number(loan.interest, 2)} USDT`],
];

export function Run() {
  return (
    <section className="run" id="run" aria-labelledby="run-h">
      <h2 id="run-h">Run it and get the same numbers</h2>
      <div className="run-head">
        <p>You need the .NET 10 SDK and a connection to Binance’s public archive. There is no account and no key.</p>
        <dl>
          {results.map(([name, value]) => (
            <div key={name}>
              <dt>{name}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </div>
      <ol className="commands">
        {commands.map(({ title, note, code }) => (
          <li key={title}>
            <div>
              <h3>{title}</h3>
              {note && <p>{note}</p>}
            </div>
            <pre>
              <code>{code}</code>
            </pre>
            <button className="copy live" type="button" aria-label={`Copy the command: ${title}`}>
              Copy
            </button>
          </li>
        ))}
      </ol>
    </section>
  );
}
