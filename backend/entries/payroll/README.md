# Floorkeeper: keep a crypto treasury able to pay its wages

Your team keeps its money in ether and pays wages in dollars on the first of every month. If ether falls far enough, the money is gone before the year is over. This strategy looks at the treasury once a day. It holds just enough dollars that the coin could fall by half before the next look and every wage still to come could be paid.

One year of real prices, with 150,000 USDT and twelve wages of 10,000 USDT:

| Ether treasury, opened on 1 October 2025 | Without the guard | With the guard |
|---|---|---|
| Wages paid in full | 8 of 12 | 12 of 12 |
| After the twelfth payday | 33,737 USDT short | 13,242 USDT left |

Ether cost 4,150 USDT on the first day and 2,685 USDT on the last. Without the guard the team keeps everything in ether and sells enough for the next wage two days before it is due. The run with the guard is `backtest.json`, the other one is in `compare/`. [Further down](#a-treasury-opened-in-every-month) the same treasury is opened in every month since 2020, for ten coins, and you can see what the protection costs when the coin rises.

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

The last command prints `match`, or names the first order, fill, payment or balance that differs. If step 3 stops with `No venue behaviour called 'floorkeeper.monthlyCharge'`, step 2 has not been run. After a step 3 that stopped, `verify` reads the report of an earlier run, if there is one. `--plugins` wants the folder of one entry: with two of them in `./plugins`, the Engine finds the module twice and stops.

The results come from Engine commit `0cc833dadc17d5e616a2109f1c7f184541184ab8`, release 1.0.1. If the Engine has changed since, `git restore --source 0cc833dadc17d5e616a2109f1c7f184541184ab8 -- src` brings that version back.

## What to check

| What | Value | File | Field |
|---|---|---|---|
| Money at the start | 150,000 USDT | `result.json` | `currencies[0].startingBalance` |
| What a payday takes | -10,000 USDT | `result.json` | `moduleCharges[0].amount` |
| Paydays | 12 | `result.json` | `moduleCharges` |
| Money left after the last one, everything sold | 13,242.15 USDT | `result.json` | `currencies[0].endingBalance` |
| Maximum drawdown, with the wages counted as a loss | 91.61% | `result.json` | `currencies[0].maxDrawdownPercent` |
| Orders | 20 | `result.json` | `totalOrders` |
| Fills | 20 | `result.json` | `fills` |
| Trading fees | 295.65 USDT | `result.json` | `currencies[0].totalCommissions` |
| Price of the first order | 4,150.41 USDT | `result.json` | `orders[0].avgPx` |
| Price of the last order | 2,685.26 USDT | `result.json` | `orders[19].avgPx` |
| The same treasury without the guard | -33,737.45 USDT | `compare/eth-no-guard/result.json` | `currencies[0].endingBalance` |
| Its maximum drawdown | 119.70% | `compare/eth-no-guard/result.json` | `currencies[0].maxDrawdownPercent` |

The run without the guard uses the same prices. In a shell such as bash:

```sh
entry=examples/community/lidxgoesgiri-floorkeeper-payroll
dotnet run --project src/Bytex.Cli -- --plugins ./plugins/floorkeeper-payroll backtest --config $entry/compare/eth-no-guard/backtest.json --output ./reports
dotnet run --project $entry/Floorkeeper.Tool -- verify --expected $entry/compare/eth-no-guard/result.json --actual ./reports/floorkeeper-payroll-eth-no-guard/result.json
```

## The strategy

**The idea** is portfolio insurance: in 1987 Black and Jones described how to hold a multiple of the cushion above a floor, so that the floor survives a fall of a given size. Here the floor is the wages still to pay, and it gets lower with every payday.

**Market and candles.** The spot market of one coin at Binance, in candles of one hour. It holds the coin and dollars, nothing else. A run opens on the first of a month and ends on the twelfth payday.

**Entry.** In the first hour it buys coin with 99% of the money. That stands for a treasury that is in the coin already.

**Position size.** In the second hour, and after that in the first hour of every day (UTC), it sizes its cash from the last close:

```
cushion = (coin x close x 0.998 + cash) / wages left          1.25 when the treasury is opened
needed  = (1.02 - cushion x (1 - 0.50)) / 0.50 x wages left   not below 0 and not above 1.02 x wages left,
                                                              in the two days before a payday at least 1.02 wages
```

If the coin then falls by 50%, the coin and the cash are together worth 1.02 times the wages left. With a cushion of 2.04 or more it holds no cash beyond the next wage. It ignores a gap of less than 1% of the wages left, unless the next payday is within two days or the cash is below zero. In those two days it buys no coin back. The log shows the numbers behind every order: `check 2025-10-01T02:00Z coin 35.7965 cash 1281.28 wages left 120000 cushion 1.2525 cash needed 94498.35: sell 22.3919 coin, buy 0 coin`.

**Risk rules,** each with an order that shows it:

| Rule | Example (UTC) | File | Field |
|---|---|---|---|
| Buy the coin | 2025-10-01 01:00 | `result.json` | `orders[0]` |
| Sell what the first check finds too much | 2025-10-01 02:00 | `result.json` | `orders[1]` |
| The coin fell and the cash is more than 1% of the wages left too small: sell coin | 2025-10-11 00:00 | `result.json` | `orders[2]` |
| A payday is within two days: close a smaller gap as well | 2025-10-31 00:00 | `result.json` | `orders[3]` |
| The coin rose and the cash is more than 10% of the wages left too large: buy coin back | 2026-08-01 00:00 | `result.json` | `orders[13]` |
| A payday is within two days and there are less than 1.02 wages in cash: sell coin for them | 2026-09-29 00:00 | `result.json` | `orders[18]` |
| Without the guard: sell coin for the next wage two days before it is due, and what is missing on the next day | 2025-10-30 00:00 | `compare/eth-no-guard/result.json` | `orders[1]` |
| Without the guard: the last coin is sold | 2026-06-29 00:00 | `compare/eth-no-guard/result.json` | `orders[14]` |

**Exit.** The run sells what is left after the twelfth payday.

**Settings.** The strategy takes its own from the `payload` in `backtest.json`. The wages stand in two places: `wage` and `months` tell the strategy what to save for, `amount` and `months` of the venue module are what is taken. Change both. After a change of the coin, `start` or `end`, run step 1 again with `--record`, which adds the checksums of the new files. A longer run without that step goes on after the last price, and does not say so.

## A treasury opened in every month

One example can be picked to look good. So the treasury of `backtest.json` is also opened in every month from February 2020 to December 2025, for ten coins, without the guard and with it. It starts with 1.25 times the wages of its year, as above, and then again with 1.50 and 2.00 times. *Below zero* counts the treasuries that ran out of money before the last wage was paid. Money left is a share of the 150,000 USDT.

| Group | Setting | Runs | Below zero | Mean | Median | Worst tenth | Better off percent | File |
|---|---|---|---|---|---|---|---|---|
| ETH | 1.25 times the wages | 71 | 20 → 0 | 1.27 → 0.79 | 0.43 → 0.23 | -0.22 → 0.04 | 33.8 | `tables/payrolls-125-summary.csv` |
| BTC ETH BNB SOL | 1.25 times the wages | 277 | 73 → 0 | 2.61 → 1.61 | 0.38 → 0.23 | -0.22 → 0.03 | 33.2 | `tables/payrolls-125-summary.csv` |
| other coins | 1.25 times the wages | 418 | 155 → 0 | 2.47 → 1.51 | 0.18 → 0.11 | -0.26 → 0.02 | 45.5 | `tables/payrolls-125-summary.csv` |
| all coins | 1.25 times the wages | 695 | 228 → 0 | 2.52 → 1.55 | 0.26 → 0.15 | -0.24 → 0.02 | 40.6 | `tables/payrolls-125-summary.csv` |
| all coins since 2023 | 1.25 times the wages | 360 | 99 → 0 | 0.53 → 0.38 | 0.28 → 0.18 | -0.17 → 0.03 | 38.6 | `tables/payrolls-125-summary.csv` |
| all coins | 1.50 times the wages | 695 | 152 → 0 | 2.80 → 2.31 | 0.40 → 0.31 | -0.14 → 0.03 | 34.1 | `tables/payrolls-150-summary.csv` |
| all coins | 2.00 times the wages | 695 | 66 → 0 | 3.14 → 2.99 | 0.58 → 0.53 | 0.00 → 0.04 | 19.9 | `tables/payrolls-200-summary.csv` |

A tenth of the treasuries end at or below the worst tenth. The last column is the share of treasuries that the guard left with more money. Every run is a row of `tables/payrolls-125.csv`, `tables/payrolls-150.csv` or `tables/payrolls-200.csv`.

**What it costs.** With the guard every wage was paid, in all 695 treasuries of each size. The guard holds dollars while the coin rises, so the average goes down. With 1.25 times the wages 59% of the treasuries ended with less than they had without it, with 2.00 times 79%.

**Is it the setting?** The same 71 Ether treasuries, with the guard set for other falls than 50%:

| Group | Setting | Below zero | Mean | Median | Worst tenth | File |
|---|---|---|---|---|---|---|
| ETH | set for a fall of 40% | 20 → 2 | 1.27 → 0.89 | 0.43 → 0.17 | -0.22 → 0.02 | `tables/eth-worst-drop-40-summary.csv` |
| ETH | set for a fall of 50% | 20 → 0 | 1.27 → 0.79 | 0.43 → 0.23 | -0.22 → 0.04 | `tables/payrolls-125-summary.csv` |
| ETH | set for a fall of 60% | 20 → 0 | 1.27 → 0.71 | 0.43 → 0.21 | -0.22 → 0.06 | `tables/eth-worst-drop-60-summary.csv` |
| ETH | set for a fall of 100% | 20 → 0 | 1.27 → 0.46 | 0.43 → 0.24 | -0.22 → 0.10 | `tables/eth-worst-drop-100-summary.csv` |

Set for 40%, the treasuries opened in February and March 2020 ran out of money. Set for 100%, it is the simplest plan there is: hold every wage in dollars from the first day. That plan left more in the worst tenth and as much in the middle. The guard at 50% left more in 32 of the 71, and most of its higher average comes from treasuries opened in 2020, before ether rose. For those opened since 2023 the averages are 0.25 and 0.23.

These commands repeat the Ether rows of the smallest treasury (82 files, 3 MB). For another fall, add `--set strategy.worstDrop=0.40` to the `table` command; for a larger treasury, `--set strategy.wage=8333.33,charge.amount=8333.33` or `6250` in both places. Then compare with the table of that name.

```sh
entry=examples/community/lidxgoesgiri-floorkeeper-payroll
dotnet run --project $entry/Floorkeeper.Tool -- data --config $entry/backtest.json --table --to 2025-12 --symbols ETHUSDT
dotnet run --project $entry/Floorkeeper.Tool -- table --config $entry/backtest.json --to 2025-12 --symbols ETHUSDT --out ./reports/eth.csv
dotnet run --project $entry/Floorkeeper.Tool -- verify --expected $entry/tables/payrolls-125.csv --actual ./reports/eth.csv
```

## Assumptions

- **Wages are due at 00:00 UTC on the first of the month.** The venue module `floorkeeper.monthlyCharge` in this folder takes them, also when the money is gone. A balance below zero is what is missing.
- **The account is the Engine's margin account, and the strategy is not meant to borrow.** A sale can fill below its price. So it raises 2% more than the next wage, two days ahead, and the check of the next day sells what is still missing.
- **Dollars earn nothing** while they wait for a payday, and 1 USDT counts as one dollar.
- **Fees are 0.1%** and every order is a market order. Price and size steps are those of today for all years.
- **Fills follow the path of every hourly candle** (`barExecution: ohlcPath`). A sale fills halfway between the close and the low of the hour that has just ended, a purchase halfway between the close and the high. An order takes at most a tenth of the hour's volume (`barVolumeShare: 0.10`).

## Limits

- 50% is the first round number above the deepest fall from one daily check to the next: 48%, LINK on 13 March 2020. Since 2023 the deepest was 27%. So the table does not show a fall beyond 50%. By the formula, a treasury with a cushion of 1.25 could still pay 97% of the wages left after a fall of 60%.
- Between two checks coins fell further and came back, AVAX by 70% on 10 October 2025. That costs nothing here: an account without debt is not liquidated.
- The table helped to make the rule. The check in the second hour, the 2% on top of the next wage and the two days before a payday came after treasuries in it had fallen short. There are no unseen prices left to try them on.
- All ten coins still trade today. Of a coin that dies in a day only the cash remains: in the run above it covers 79% of the wages after the first check.
- The guard cannot create money. With less than 1.02 times the wages it sells all of the coin at the first check. After a deep fall most of the treasury is cash, and a recovery comes too late for the coin that was sold.
- Some treasuries grew too large to be sold within a tenth of the last hour's volume: 67, 82 and 107 in the three tables. They count at the last price and are marked `open_at_end`.

## Tests

`dotnet test examples/community/lidxgoesgiri-floorkeeper-payroll/Floorkeeper.Tests` needs no download. The tests cover the formula, the module, the strategy on made-up prices inside the Engine, the tool, and the figures in the tables above.
