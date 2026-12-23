# Floorkeeper: keep a crypto treasury able to pay its wages

Your team keeps its money in ether and pays wages in dollars on the first of every month. If ether falls far enough, the money is gone before the year is over. This strategy looks at the treasury once a day. It holds just enough dollars that the coin could fall by half before the next look and every wage still to come could be paid.

One year of real prices, with 150,000 USDT and twelve wages of 10,000 USDT:

| Ether treasury, opened on 1 October 2025 | Without the guard | With the guard |
|---|---|---|
| Wages paid in full | 8 of 12 | 12 of 12 |
| After the twelfth payday | 34,235 USDT short | 13,195 USDT left |

Ether cost 4,150 USDT on the first day and 2,685 USDT on the last. Without the guard the team keeps everything in ether and sells enough for the next wage the day before it is due. The run with the guard is `backtest.json`, the other one is in `compare/`. [Further down](#a-treasury-opened-in-every-month) the same treasury is opened in every month since 2020, for ten coins, and you can see what the protection costs when the coin rises.

## Run it

You need the .NET 10 SDK and a connection to `data.binance.vision`, Binance's public archive. There is no account, no key and no seed. From the root of the repository:

```sh
# 1. Prices: 12 files, 0.5 MB. Each must match its SHA-256 in checksums.csv.
dotnet run --project examples/community/lidxgoesgiri-floorkeeper-payroll/Floorkeeper.Tool -- data --config examples/community/lidxgoesgiri-floorkeeper-payroll/backtest.json
# 2. The strategy
dotnet build examples/community/lidxgoesgiri-floorkeeper-payroll/Floorkeeper.Strategies -c Release -o ./plugins/floorkeeper-payroll
# 3. The backtest
dotnet run --project src/Bytex.Cli -- --plugins ./plugins/floorkeeper-payroll backtest --config examples/community/lidxgoesgiri-floorkeeper-payroll/backtest.json --output ./reports
# 4. Is it the submitted result?
dotnet run --project examples/community/lidxgoesgiri-floorkeeper-payroll/Floorkeeper.Tool -- verify --expected examples/community/lidxgoesgiri-floorkeeper-payroll/result.json --actual ./reports/floorkeeper-payroll-eth/result.json
```

The last command prints `match`, or names the first order, fill, payment or balance that differs. If step 3 stops with `No venue behaviour called 'floorkeeper.monthlyCharge'`, step 2 has not been run.

The results come from Engine commit `0cc833dadc17d5e616a2109f1c7f184541184ab8`, release 1.0.1. If the Engine has changed since, `git restore --source 0cc833dadc17d5e616a2109f1c7f184541184ab8 -- src` brings that version back.

## What to check

| What | Value | File | Field |
|---|---|---|---|
| Money at the start | 150,000 USDT | `result.json` | `currencies[0].startingBalance` |
| What a payday takes | -10,000 USDT | `result.json` | `moduleCharges[0].amount` |
| Paydays | 12 | `result.json` | `moduleCharges` |
| Money left after the last one, everything sold | 13,195.33 USDT | `result.json` | `currencies[0].endingBalance` |
| Maximum drawdown, with the wages counted as a loss | 91.64% | `result.json` | `currencies[0].maxDrawdownPercent` |
| Orders | 20 | `result.json` | `totalOrders` |
| Fills | 20 | `result.json` | `fills` |
| Trading fees | 295.60 USDT | `result.json` | `currencies[0].totalCommissions` |
| Price of the first order | 4,150.41 USDT | `result.json` | `orders[0].avgPx` |
| Price of the last order | 2,685.26 USDT | `result.json` | `orders[19].avgPx` |
| The same treasury without the guard | -34,234.87 USDT | `compare/eth-no-guard/result.json` | `currencies[0].endingBalance` |
| Its maximum drawdown | 119.99% | `compare/eth-no-guard/result.json` | `currencies[0].maxDrawdownPercent` |
| Its orders | 10 | `compare/eth-no-guard/result.json` | `totalOrders` |

The run without the guard uses the same prices. In a shell such as bash:

```sh
entry=examples/community/lidxgoesgiri-floorkeeper-payroll
dotnet run --project src/Bytex.Cli -- --plugins ./plugins/floorkeeper-payroll backtest --config $entry/compare/eth-no-guard/backtest.json --output ./reports
dotnet run --project $entry/Floorkeeper.Tool -- verify --expected $entry/compare/eth-no-guard/result.json --actual ./reports/floorkeeper-payroll-eth-no-guard/result.json
```

## The strategy

**Market and candles.** The spot market of one coin at Binance, in candles of one hour. It holds the coin and dollars, nothing else. A run opens on the first of a month and ends on the twelfth payday.

**Entry.** In the first hour it buys coin with 99% of the money. That stands for a treasury that is in the coin already.

**Position size.** In the second hour, and after that in the first hour of every day (UTC), it sizes its cash from the last close:

```
cushion = (coin x close x 0.998 + cash) / wages left          1.25 when the treasury is opened
needed  = (1.02 - cushion x (1 - 0.50)) / 0.50 x wages left   not below 0 and not above 1.02 x wages left,
                                                              the day before a payday at least 1.02 wages
```

If the coin then falls by 50%, the coin and the cash are together worth 1.02 times the wages left. With a cushion of 2.04 or more it holds no cash beyond the next wage. It ignores a gap of less than 1% of the wages left, unless a payday is a day away or the cash is below zero. The log shows the numbers behind every order: `check 2025-10-01T02:00Z coin 35.7965 cash 1281.28 wages left 120000 cushion 1.2525 cash needed 94498.35: sell 22.3919 coin, buy 0 coin`.

**Risk rules,** each with an order that shows it:

| Rule | Example (UTC) | File | Field |
|---|---|---|---|
| Buy the coin | 2025-10-01 01:00 | `result.json` | `orders[0]` |
| Sell what the first check finds too much | 2025-10-01 02:00 | `result.json` | `orders[1]` |
| The coin fell and the cash is more than 1% of the wages left too small: sell coin | 2025-10-11 00:00 | `result.json` | `orders[2]` |
| A payday is a day away: close a smaller gap as well | 2025-10-31 00:00 | `result.json` | `orders[3]` |
| The coin rose and the cash is more than 10% of the wages left too large: buy coin back | 2026-08-01 00:00 | `result.json` | `orders[13]` |
| A payday is a day away and there are less than 1.02 wages in cash: sell coin for them | 2026-09-30 00:00 | `result.json` | `orders[18]` |
| Without the guard: sell coin for the next wage, the day before, and nothing else | 2025-10-31 00:00 | `compare/eth-no-guard/result.json` | `orders[1]` |
| Without the guard: the last coin is sold | 2026-06-30 00:00 | `compare/eth-no-guard/result.json` | `orders[9]` |

**Exit.** The run sells what is left after the twelfth payday. All settings are in the `payload` of `backtest.json`.

## A treasury opened in every month

One example can be picked to look good. So the treasury of `backtest.json` is also opened in every month from February 2020 to December 2025, for ten coins, without the guard and with it. It starts with 1.25 times the wages of its year, as above, and then again with 1.50 and 2.00 times. *Below zero* counts the treasuries that ran out of money before the last wage was paid. Money left is a share of the 150,000 USDT.

| Group | Treasury | Runs | Below zero | Mean | Median | Worst tenth | Better off percent | File |
|---|---|---|---|---|---|---|---|---|
| ETH | 1.25 | 71 | 20 → 0 | 1.28 → 0.79 | 0.43 → 0.23 | -0.23 → 0.04 | 33.8 | `tables/payrolls-125-summary.csv` |
| BTC ETH BNB SOL | 1.25 | 277 | 73 → 0 | 2.63 → 1.62 | 0.37 → 0.22 | -0.23 → 0.03 | 33.6 | `tables/payrolls-125-summary.csv` |
| other coins | 1.25 | 418 | 156 → 0 | 2.48 → 1.51 | 0.19 → 0.11 | -0.26 → 0.02 | 45.9 | `tables/payrolls-125-summary.csv` |
| all coins | 1.25 | 695 | 229 → 0 | 2.54 → 1.55 | 0.26 → 0.15 | -0.24 → 0.02 | 41.0 | `tables/payrolls-125-summary.csv` |
| all coins since 2023 | 1.25 | 360 | 98 → 0 | 0.53 → 0.38 | 0.28 → 0.18 | -0.18 → 0.03 | 39.4 | `tables/payrolls-125-summary.csv` |
| all coins | 1.50 | 695 | 153 → 0 | 2.81 → 2.31 | 0.40 → 0.31 | -0.13 → 0.03 | 34.0 | `tables/payrolls-150-summary.csv` |
| all coins | 2.00 | 695 | 65 → 0 | 3.15 → 2.99 | 0.58 → 0.53 | 0.00 → 0.04 | 19.9 | `tables/payrolls-200-summary.csv` |

A tenth of the treasuries end at or below the worst tenth. The last column is the share of treasuries that the guard left with more money. Every run is a row of `tables/payrolls-125.csv`, `tables/payrolls-150.csv` or `tables/payrolls-200.csv`.

**What it costs.** With the guard every wage was paid, in all 695 treasuries of each size. The guard holds dollars while the coin rises, so the average goes down. With 1.25 times the wages 59% of the treasuries ended with less than they had without it, with 2.00 times 79%.

To repeat the Ether rows of the smallest treasury (82 files, 3 MB):

```sh
entry=examples/community/lidxgoesgiri-floorkeeper-payroll
dotnet run --project $entry/Floorkeeper.Tool -- data --config $entry/backtest.json --table --to 2025-12 --symbols ETHUSDT
dotnet run --project $entry/Floorkeeper.Tool -- table --config $entry/backtest.json --to 2025-12 --symbols ETHUSDT --out ./reports/eth.csv
dotnet run --project $entry/Floorkeeper.Tool -- verify --expected $entry/tables/payrolls-125.csv --actual ./reports/eth.csv
```

For the larger ones, add `--set strategy.wage=8333.33,charge.amount=8333.33` or `--set strategy.wage=6250,charge.amount=6250` to the `table` command.

## Assumptions

- **Wages are due at 00:00 UTC on the first of the month.** The venue module `floorkeeper.monthlyCharge` in this folder takes them, also when the money is gone. A balance below zero is what is missing.
- **The account is the Engine's margin account, and the strategy is not meant to borrow.** It raises 2% more than the next wage because a sale can fill below its price. When a fill is worse than that, the account lends the rest until the check of the next day.
- **Dollars earn nothing** while they wait for a payday, and 1 USDT counts as one dollar.
- **Fees are 0.1%.** Every order is a market order.
- **Fills follow the path of every hourly candle** (`barExecution: ohlcPath`), and an order takes at most a tenth of the hour's volume (`barVolumeShare: 0.10`).
- Price and size steps are those of today for all years.

## Limits

- From one daily check to the next no coin in the table fell by more than 48% (LINK, 13 March 2020). So the table does not show a fall beyond the 50% the guard is set for. By the formula, a treasury with a cushion of 1.25 could still pay 97% of the wages left after a fall of 60%.
- All ten coins still trade today. Of a coin that dies in a day only the cash remains: in the run above it covers 79% of the wages after the first check.
- The guard cannot create money. With less than 1.02 times the wages it sells all of the coin at the first check.
- After a deep fall most of the treasury is cash, and a recovery comes too late for the coin that was sold.
- Some treasuries grew too large to be sold within a tenth of the last hour's volume: 67, 83 and 109 in the three tables. They count at the last price and are marked `open_at_end`.

## Where the idea comes from

Portfolio insurance: in 1987 Black and Jones described how to hold a multiple of the cushion above a floor, so that the floor survives a fall of a given size. Here the floor is the wages still to pay, and it gets lower with every payday.

## Tests

`dotnet test examples/community/lidxgoesgiri-floorkeeper-payroll/Floorkeeper.Tests` needs no download. The tests cover the formula, the module, the strategy on made-up prices inside the Engine, the tool, and the figures in the tables above.
