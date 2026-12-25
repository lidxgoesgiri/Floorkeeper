# Floorkeeper: keep a crypto treasury able to pay its wages

Your team keeps its money in ether and pays wages in dollars on the first of every month. If ether falls far enough, the money is gone before the year is over. This strategy checks the treasury once a day. It holds just enough dollars that ether could fall by half before the next check and every wage still to come could be paid. When ether rises again, it buys some back.

**Who it is for:** a team that stays in ether because it expects a rise of half or more in a year, and must not miss a wage if ether falls instead. Without such a rise, turning all the wages into dollars on the first day left more in 35 of the 41 treasuries below.

![150,000 USDT in ether from October 2025 to September 2026, and the wages still to pay. Without the guard it is worth less than those wages from 14 November 2025 and empty on 1 July 2026. With the guard it covers them on every day.](chart.svg)

Without the guard the treasury of the picture paid 8 of 12 wages in full, with it 12 of 12. It is the last row of this table, which has one treasury for every year since 2020. Each starts with 150,000 USDT in ether and has to pay twelve wages of 10,000 USDT. The table shows what is left after the last one and, in brackets, the maximum drawdown, which is the deepest fall from a peak. *Ether* is what one dollar in it came to in the same year.

| Opened | Ether | Without the guard | With the guard | All wages in dollars on the first day |
|---|---|---|---|---|
| 1 October 2020 | 8.24 | 936,411 (61%) | 626,752 (62%) | 229,039 (57%) |
| 1 October 2021 | 0.44 | 7,851 short (103%) | 3,220 (98%) | 13,573 (92%) |
| 1 October 2022 | 1.25 | 63,923 (65%) | 37,259 (77%) | 36,289 (77%) |
| 1 October 2023 | 1.54 | 116,076 (61%) | 69,737 (67%) | 44,052 (71%) |
| 1 October 2024 | 1.57 | 56,470 (76%) | 46,434 (71%) | 45,485 (70%) |
| 1 October 2025 | 0.65 | 33,737 short (120%) | 13,242 (92%) | 21,051 (86%) |

Without the guard, ether is sold only for the next wage, two days before it is due. A wage counts as a loss in the drawdown: if ether never moved, it would be 80%.

The last column is the simplest plan there is. It paid every wage too, and it left more than the guard in both years in which ether fell. The guard has a price of its own:

- **Dollars do not rise with ether.** In the first row that cost a third of the money.
- **It sells after a fall and buys back after a rise.** In the second row that left 3,220 USDT, a third of one wage.

October is one month of twelve, so the same treasury is also opened in every month from February 2020 to December 2025. They overlap: one crash counts in up to twelve of them. This table shows what was left as a share of the 150,000 USDT. Below zero is what was missing.

| 71 ether treasuries | Without the guard | With the guard | All wages in dollars on the first day |
|---|---|---|---|
| Ran out of money before the last wage | 20 | 0 | 0 |
| Median when ether rose by half or more (30 treasuries) | 0.85 | 0.51 | 0.38 |
| Median when it rose by less (11 treasuries) | 0.46 | 0.25 | 0.24 |
| Median when it fell (30 treasuries) | -0.05 | 0.06 | 0.12 |
| Median of all 71 | 0.43 | 0.23 | 0.24 |
| Mean | 1.27 | 0.79 | 0.46 |
| The worst tenth left at most | -0.22 | 0.04 | 0.10 |
| The worst treasury left | -0.32 | 0.02 | 0.06 |
| Maximum drawdown, median (deepest) | 75.4% (132.1%) | 82.7% (98.4%) | 77.5% (93.7%) |

When ether rose by half or more, the guard left more than the dollars in 26 of 30 treasuries, and less than no guard in all 30. When it fell, the guard left more than no guard in 22 of 30, and less than the dollars in all 30. Nearly all of its higher mean comes from the 11 treasuries opened in 2020; for those opened since 2023 the means are 0.25 and 0.23.

The settings were [chosen on these same prices](STUDY.md#how-the-settings-were-chosen), so this is not a test on unseen ones. The nearest thing to one: up to the end of 2022 ether fell by at most 45% from one daily check to the next, and 50% is the first round number above that. With it all 36 treasuries opened since 2023 paid every wage, and without a guard 10 of them ran out of money. It also left 23 of the 36 with less than no guard did. In those later years ether never fell by more than 15% between two checks, so they did not test the 50% itself.

On [ten coins](STUDY.md) the guard paid every wage in all 695 treasuries. Without it 228 of them ran out of money. All ten coins still trade today. When a coin dies in a day, only the cash is left, and the guard fails: a first model also had LUNA and FTT, and it lost treasuries in both.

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

The last command prints `match`, or names the first order, fill, payment or balance that differs.

If the Engine has changed since release 1.0.1, `git restore --source 0cc833dadc17d5e616a2109f1c7f184541184ab8 -- src` brings back the version of these results.

## What to check

| What | Value | File | Field |
|---|---|---|---|
| Money at the start | 150,000 USDT | `result.json` | `currencies[0].startingBalance` |
| What a payday takes | -10,000 USDT | `result.json` | `moduleCharges[0].amount` |
| Paydays | 12 | `result.json` | `moduleCharges` |
| Money left after the last one, everything sold | 13,242.15 USDT | `result.json` | `currencies[0].endingBalance` |
| Maximum drawdown | 91.61% | `result.json` | `currencies[0].maxDrawdownPercent` |
| Orders | 20 | `result.json` | `totalOrders` |
| Trading fees | 295.65 USDT | `result.json` | `currencies[0].totalCommissions` |
| The same treasury without the guard | -33,737.45 USDT | `compare/eth-no-guard/result.json` | `currencies[0].endingBalance` |
| Its maximum drawdown | 119.70% | `compare/eth-no-guard/result.json` | `currencies[0].maxDrawdownPercent` |
| All wages in dollars on the first day | 21,051.21 USDT | `tables/eth-worst-drop-100.csv` | `ETH 2025-10 guard ending_balance` |

The run without the guard and the other five years are in [STUDY.md](STUDY.md#the-other-octobers), with their commands.

## The strategy

**The idea** is portfolio insurance: in 1987 Black and Jones described how to hold a multiple of the cushion above a floor, so that the floor survives a fall of a given size. Here the floor is the wages still to pay, and it gets lower with every payday.

**Market and candles.** The spot market of one coin at Binance, in candles of one hour, on a cash account. It holds the coin and dollars and never borrows.

**Entry and exit.** In the first hour it buys coin with 99% of the money, which stands for a treasury that is in the coin already. An account that holds coin at the start is taken as it is. After the twelfth payday the strategy does nothing more, and the backtest sells what is left. After a restart it reads the coin and the dollars from the account, and the month it began in from what it saved through the Engine. If that is lost, it buys nothing and counts its twelve months from that day, so it keeps cash for more wages than are left.

**Position size.** In the second hour, and after that in the first hour of every day (UTC), it sizes its cash from the last close:

```
cushion = (coin x close x 0.998 + cash) / wages left          1.25 when the treasury is opened
needed  = (1.02 - cushion x (1 - 0.50)) / 0.50 x wages left   not below 0 and not above 1.02 x wages left,
                                                              in the two days before a payday at least 1.02 wages
```

If the coin then falls by 50%, the coin and the cash are together worth 1.02 times the wages left. With a cushion of 2.04 or more it holds no cash beyond the next wage.

**Risk rules,** each with an order that shows it:

| Rule | Example (UTC) | File | Field |
|---|---|---|---|
| Buy the coin | 2025-10-01 01:00 | `result.json` | `orders[0]` |
| Sell what the first check finds too much | 2025-10-01 02:00 | `result.json` | `orders[1]` |
| The coin fell and the cash is more than 1% of the wages left too small: sell coin | 2025-10-11 00:00 | `result.json` | `orders[2]` |
| A payday is within two days: close a smaller gap as well, and buy nothing | 2025-10-31 00:00 | `result.json` | `orders[3]` |
| The coin rose and the cash is more than 10% of the wages left too large: buy coin back | 2026-08-01 00:00 | `result.json` | `orders[13]` |
| A payday is within two days and there are less than 1.02 wages in cash: sell coin for them | 2026-09-29 00:00 | `result.json` | `orders[18]` |
| Without the guard: sell coin for the next wage two days before it is due, and what is missing on the next day | 2025-10-30 00:00 | `compare/eth-no-guard/result.json` | `orders[1]` |
| Without the guard: the last coin is sold | 2026-06-29 00:00 | `compare/eth-no-guard/result.json` | `orders[14]` |

The settings are in the `payload` of `backtest.json`. The wages stand in two places: `wage` and `months` tell the strategy what to save for, `amount` and `months` of the venue module are what is taken. Change both.

## Assumptions and limits

- **It has run in backtests, and for a few minutes [on live prices](STUDY.md#on-live-prices) with simulated fills.** It has never traded real money.
- **Wages are due at 00:00 UTC on the first of the month.** In the backtest the venue module `floorkeeper.monthlyCharge` in this folder takes them, also when the money is gone. On a live venue nobody does. Take each wage out yourself on the last day of the month, after the check at 00:00 UTC. If you take it earlier, the strategy sells coin to raise it once more. If it is still there after the first, it counts as money to spare, and the strategy can buy coin with it.
- **A sale can fill below its price.** So the strategy raises 2% more than the next wage, two days ahead, and the next check sells what is still missing.
- **A fall of more than half between two checks can cost wages.** The deepest among the ten coins was 48%, LINK on 13 March 2020. By the formula, a treasury with a cushion of 1.25 could still pay 97% of the wages left after a fall of 60%. A fall that is over by the next check costs nothing: an account without debt is not liquidated.
- **The guard cannot create money.** With less than 1.02 times the wages it sells all of the coin at the first check. After a deep fall most of the treasury is cash, and a recovery comes too late for the coin that was sold.
- **Dollars earn nothing** while they wait for a payday, and 1 USDT counts as one dollar.
- **Fees are 0.1%** and every order is a market order. Fills follow the path of every hourly candle (`barExecution: ohlcPath`): a sale fills halfway between the close and the low of the hour that has just ended, a purchase halfway between the close and the high. An order takes at most a tenth of the hour's volume (`barVolumeShare: 0.10`).

## Tests

`dotnet test examples/community/lidxgoesgiri-floorkeeper-payroll/Floorkeeper.Tests` needs no download. The tests cover the formula, the module, the strategy on made-up prices inside the Engine (also stopped and loaded again at 33 moments of a run), the tool, and the figures in the tables of both pages.
