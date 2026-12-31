import { number } from '@/lib/format';
import { facts } from '@/lib/results';
import { Check } from '@/sections/check';
import { Costs } from '@/sections/costs';
import { Crash } from '@/sections/crash';
import { Payroll } from '@/sections/payroll';
import { Replay } from '@/sections/replay';
import { Run } from '@/sections/run';
import { Wall } from '@/sections/wall';

const PULL_REQUEST = 'https://github.com/BYTEX-TRADE/bytex/pull/3724';
const ENTRY = 'https://github.com/lidxgoesgiri/bytex/blob/feat/floorkeeper-loan/examples/community/lidxgoesgiri-floorkeeper-loan';

export default function Page() {
  return (
    <>
      <header className="top">
        <a className="brand" href="#replay">
          <svg viewBox="0 0 26 26" aria-hidden="true">
            <path d="M0 0h26v6H0z" fill="var(--paint)" />
            <path d="M0 6h26v2H0zM2 10h22v5H10v3h11v4H10v4H2z" fill="var(--ink)" />
          </svg>
          Floorkeeper
        </a>
        <nav aria-label="On this page">
          <a href="#draw">Draw a crash</a>
          <a href="#check">How it works</a>
          <a href="#loans">{facts.loans} loans tested</a>
          <a href="#costs">The cost</a>
          <a href="#payroll">Payroll</a>
          <a href="#run">Run it</a>
        </nav>
        <a href={PULL_REQUEST}>Code on GitHub</a>
      </header>
      <main>
        <Replay />
        <Crash />
        <Check />
        <Wall />
        <Costs />
        <Payroll />
        <Run />
      </main>
      <footer className="foot">
        <p>
          The results on this page come from backtests in Bytex Engine 1.0.3 on public Binance prices. No real money was traded, and nothing here is investment advice.
        </p>
        <ul>
          <li>
            <a href={PULL_REQUEST}>The pull request</a>
          </li>
          <li>
            <a href={`${ENTRY}/README.md`}>Rules, assumptions and limits</a>
          </li>
          <li>
            <a href={`${ENTRY}/tables/loans.csv`}>All {number(2 * facts.loans)} runs as a table</a>
          </li>
        </ul>
      </footer>
    </>
  );
}
