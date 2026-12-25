# 695 treasuries: what the guard brings, what it costs, and how it was set

The [README](README.md) is about a treasury in ether. Here the same treasury is opened in every month from February 2020 to December 2025, for ten coins, without the guard → with it. SOL starts in September 2020 and AVAX in October, the first whole month in which they have prices. The treasury starts with 1.25 times the wages of its year, as in `backtest.json`, and then again with 1.50 and 2.00 times. *Below zero* counts the treasuries that ran out of money before the last wage. Money left is a share of the 150,000 USDT.

| Group | Setting | Runs | Below zero | Mean | Median | Worst tenth | Better off percent | File |
|---|---|---|---|---|---|---|---|---|
| ETH | 1.25 times the wages | 71 | 20 → 0 | 1.27 → 0.79 | 0.43 → 0.23 | -0.22 → 0.04 | 33.8 | `tables/payrolls-125-summary.csv` |
| BTC ETH BNB SOL | 1.25 times the wages | 277 | 73 → 0 | 2.61 → 1.61 | 0.38 → 0.23 | -0.22 → 0.03 | 33.2 | `tables/payrolls-125-summary.csv` |
| other coins | 1.25 times the wages | 418 | 155 → 0 | 2.47 → 1.51 | 0.18 → 0.11 | -0.26 → 0.02 | 45.5 | `tables/payrolls-125-summary.csv` |
| all coins | 1.25 times the wages | 695 | 228 → 0 | 2.52 → 1.55 | 0.26 → 0.15 | -0.24 → 0.02 | 40.6 | `tables/payrolls-125-summary.csv` |
| all coins since 2023 | 1.25 times the wages | 360 | 99 → 0 | 0.53 → 0.38 | 0.28 → 0.18 | -0.17 → 0.03 | 38.6 | `tables/payrolls-125-summary.csv` |
| all coins | 1.50 times the wages | 695 | 152 → 0 | 2.80 → 2.31 | 0.40 → 0.31 | -0.14 → 0.03 | 34.1 | `tables/payrolls-150-summary.csv` |
| all coins | 2.00 times the wages | 695 | 66 → 0 | 3.14 → 2.99 | 0.58 → 0.53 | 0.00 → 0.04 | 19.9 | `tables/payrolls-200-summary.csv` |

A tenth of the treasuries ended at or below the worst tenth. The last column is the share of treasuries that the guard left with more money. With 1.25 times the wages 59% ended with less than they had without it, with 2.00 times 79%. Every coin has its own row in the summaries, and every run in the tables they were made from.

## Other settings

The same 71 ether treasuries, with the guard set for other falls than 50%:

| Group | Setting | Below zero | Mean | Median | Worst tenth | File |
|---|---|---|---|---|---|---|
| ETH | set for a fall of 40% | 20 → 2 | 1.27 → 0.89 | 0.43 → 0.17 | -0.22 → 0.02 | `tables/eth-worst-drop-40-summary.csv` |
| ETH | set for a fall of 50% | 20 → 0 | 1.27 → 0.79 | 0.43 → 0.23 | -0.22 → 0.04 | `tables/payrolls-125-summary.csv` |
| ETH | set for a fall of 60% | 20 → 0 | 1.27 → 0.71 | 0.43 → 0.21 | -0.22 → 0.06 | `tables/eth-worst-drop-60-summary.csv` |
| ETH | set for a fall of 100% | 20 → 0 | 1.27 → 0.46 | 0.43 → 0.24 | -0.22 → 0.10 | `tables/eth-worst-drop-100-summary.csv` |
| ETH since 2023 | set for a fall of 50% | 10 → 0 | 0.32 → 0.25 | 0.40 → 0.25 | -0.09 → 0.05 | `tables/payrolls-125-summary.csv` |
| ETH since 2023 | set for a fall of 100% | 10 → 0 | 0.32 → 0.23 | 0.40 → 0.23 | -0.09 → 0.12 | `tables/eth-worst-drop-100-summary.csv` |

Set for 40%, the treasuries opened in February and March 2020 ran out of money. Set for 100%, the guard holds every wage in dollars from the first day: the last column of the README.

These commands repeat the ether rows of the first table (82 files, 3 MB):

```sh
entry=examples/community/lidxgoesgiri-floorkeeper-payroll
dotnet run --project $entry/Floorkeeper.Tool -- data --config $entry/backtest.json --table --to 2025-12 --symbols ETHUSDT
dotnet run --project $entry/Floorkeeper.Tool -- table --config $entry/backtest.json --to 2025-12 --symbols ETHUSDT --out ./reports/eth.csv
dotnet run --project $entry/Floorkeeper.Tool -- verify --expected $entry/tables/payrolls-125.csv --actual ./reports/eth.csv
```

Without `--symbols` they take all ten coins (30 MB). For the other tables add one of these options to the `table` command, and compare with the table of that name:

| Table | Option |
|---|---|
| `payrolls-150`, `payrolls-200` | `--set strategy.wage=8333.33,charge.amount=8333.33`, or `6250` in both places |
| `eth-worst-drop-40`, `-60`, `-100` | `--set strategy.worstDrop=0.40`, `0.60` or `1` |
| `eth-no-wages` | `--set strategy.wage=0.01,charge.amount=0.01`: the treasury without wages, which grows as ether does |

## The other Octobers

The first table of the README, year by year:

| What | Value | File | Field |
|---|---|---|---|
| 2020, without the guard | 936,410.72 USDT | `tables/payrolls-125.csv` | `ETH 2020-10 none ending_balance` |
| 2020, with it | 626,751.73 USDT | `tables/payrolls-125.csv` | `ETH 2020-10 guard ending_balance` |
| 2020, all wages in dollars | 229,038.73 USDT | `tables/eth-worst-drop-100.csv` | `ETH 2020-10 guard ending_balance` |
| 2021, without the guard | -7,850.61 USDT | `tables/payrolls-125.csv` | `ETH 2021-10 none ending_balance` |
| 2021, with it | 3,220.33 USDT | `tables/payrolls-125.csv` | `ETH 2021-10 guard ending_balance` |
| 2021, all wages in dollars | 13,573.22 USDT | `tables/eth-worst-drop-100.csv` | `ETH 2021-10 guard ending_balance` |
| 2022, without the guard | 63,922.72 USDT | `tables/payrolls-125.csv` | `ETH 2022-10 none ending_balance` |
| 2022, with it | 37,258.79 USDT | `tables/payrolls-125.csv` | `ETH 2022-10 guard ending_balance` |
| 2022, all wages in dollars | 36,289.28 USDT | `tables/eth-worst-drop-100.csv` | `ETH 2022-10 guard ending_balance` |
| 2023, without the guard | 116,075.89 USDT | `tables/payrolls-125.csv` | `ETH 2023-10 none ending_balance` |
| 2023, with it | 69,736.70 USDT | `tables/payrolls-125.csv` | `ETH 2023-10 guard ending_balance` |
| 2023, all wages in dollars | 44,051.72 USDT | `tables/eth-worst-drop-100.csv` | `ETH 2023-10 guard ending_balance` |
| 2024, without the guard | 56,470.35 USDT | `tables/payrolls-125.csv` | `ETH 2024-10 none ending_balance` |
| 2024, with it | 46,433.90 USDT | `tables/payrolls-125.csv` | `ETH 2024-10 guard ending_balance` |
| 2024, all wages in dollars | 45,485.48 USDT | `tables/eth-worst-drop-100.csv` | `ETH 2024-10 guard ending_balance` |

The commands above make the first two rows of every year, and with `--set strategy.worstDrop=1` the third. The run of 2025 without the guard also has a config of its own. It uses the prices of step 1 in the README, in a shell such as bash:

```sh
entry=examples/community/lidxgoesgiri-floorkeeper-payroll
dotnet run --project src/Bytex.Cli -- --plugins ./plugins/floorkeeper-payroll backtest --config $entry/compare/eth-no-guard/backtest.json --output ./reports
dotnet run --project $entry/Floorkeeper.Tool -- verify --expected $entry/compare/eth-no-guard/result.json --actual ./reports/floorkeeper-payroll-eth-no-guard/result.json
```

## How the settings were chosen

- **On these same prices.** So none of these tables is a test on prices that the rules had not seen.
- **50%.** A first model on daily closes compared falls from 20% to 70%. On bitcoin with 1.25 times the wages, a guard set for 20% ran out of money in 5 of 71 treasuries, one set for 30% in 3, and from 40% on in none. The model then took fourteen coins. There a guard set for 50% ran out of money only in years with a day that was worse than that. Three coins had one: MATIC on 12 March 2020 (52%), LUNA in May 2022 (all of its value) and FTT on 8 November 2022 (75%). With 1.50 times the wages that was 21 of 883 treasuries, and 222 without a guard. These three coins are not in the tables here.
- **50% is also the first round number** above the deepest fall between two checks that the ten coins had: 48%, LINK, from 3.82 USDT on 12 March 2020 to 1.99 USDT a day later. Ether fell by 45% on the same day, from 194.61 to 107.82 USDT. Since 2023 the deepest was 27%, AVAX on 11 October 2025.
- **1.02.** The first model had no margin. The rule leaves gaps of up to 1% of the wages left alone, and with a low setting that was enough to miss a wage. 1.02 was tried next, and no other value.
- **The first check** an hour after the purchase came in because of one treasury out of 695, XRP from February 2021. By the first midnight the price was 21% below the purchase, and the treasury did not recover from that.
- **Two days before a payday.** At first the strategy raised one wage, one day ahead. Sales fill a little below the close, so 632 of 695 treasuries were short of cash on some payday. With 1.02 wages it was still 60 of all the treasuries in the three tables, by at most an eighth of a wage. Two days ahead, with nothing bought back in those days, it was none.
- **One check a day.** A check once a week, and one that acts a day late, were tried on bitcoin only. They paid every wage as well.
- **The bands** of 1% and 10% were not compared with others.

## On live prices

A node of the Engine can run the strategy on live prices with simulated fills. It needs no account and no key. Save this as `node.json`:

```json
{
  "tradingRuntime": { "moduleHostId": "SANDBOX-001", "environment": "sandbox" },
  "dataClients": [
    { "factory": "GATE", "clientId": "GATE", "config": { "productType": "Spot", "instrumentProvider": { "loadIds": ["bx-market:v2/GATE/ETH_USDT"] } } }
  ],
  "executionClients": [
    { "factory": "SANDBOX", "clientId": "GATE-SANDBOX", "config": { "venue": "GATE", "accountType": "cash", "startingBalances": ["10 ETH"] } }
  ],
  "strategies": [
    {
      "providerId": "bytex.importable", "name": "Floorkeeper.Strategies.Payroll.PayrollGuard",
      "payload": { "strategyId": "PayrollGuard-001", "bars": "bx-candle:v2/GATE/ETH_USDT/minute/1/last/provider", "wage": 1000, "months": 12 }
    }
  ]
}
```

After step 2 of the README, this runs it until you press Ctrl+C:

```
dotnet run --project src/Bytex.Cli -- --plugins ./plugins/floorkeeper-payroll run --config node.json
```

With candles of one minute the first check comes with the second candle, and the next one at midnight UTC. The account starts with 10 ETH, so the strategy buys nothing. On 25 December 2026 it logged `check 2026-12-25T21:23Z coin 10 cash 0.00 wages left 12000 cushion 1.3106 cash needed 8752.52: sell 5.5652 coin, buy 0 coin`. The simulated venue filled that sale in six parts from Gate's order book, between 1575.63 and 1575.89 USDT.

Another run started with 150,000 USDT and no coin. The purchase filled only 39.858 ETH, because the simulated venue takes what the order book shows and cancels the rest. The check a minute later found 87055.86 USDT in cash, counted them, and sold 5.0975 ETH more.

A node on a real account needs a Redis store to remember the month it began in ([Persistence](../../../docs/getting-started/first-live-node.md#persistence)), and somebody who takes the wages out.

## Notes

- If the backtest stops with `No venue behaviour called 'floorkeeper.monthlyCharge'`, the plugin has not been built: step 2 of the README.
- The strategy takes all of the coin and all of the USDT in its account for the treasury. Give it an account of its own.
- The log shows the numbers behind every order, in a backtest too: `check 2025-10-01T02:00Z coin 35.7965 cash 1281.28 wages left 120000 cushion 1.2525 cash needed 94498.35: sell 22.3919 coin, buy 0 coin`.
- Between two checks coins fell further and came back, AVAX by 70% on 10 October 2025.
- Of a coin that dies in a day only the cash remains. In the run of 2025 it covers 79% of the wages after the first check.
- Some treasuries grew too large to be sold within a tenth of the last hour's volume: 67, 82 and 107 in the three tables. They count at the last price and are marked `open_at_end`.
- Price and size steps are those of today for all years.
- After a change of the coin, `start` or `end`, run the `data` command again with `--record`, which adds the checksums of the new files. A longer run without that step goes on after the last price, and does not say so.
- After a backtest that stopped, `verify` reads the report of an earlier run, if there is one.
- `--plugins` wants the folder of one entry. With two of them in `./plugins`, the Engine finds the module twice and stops.
