# 695 treasuries, the settings, and a test on 20 other coins

The [README](README.md) is about a treasury in ether. Here the same treasury is opened in every month from February 2020 to December 2025, for ten coins, without the guard → with it. SOL starts in September 2020 and AVAX in October, the first whole month in which they have prices. The treasury starts with 1.25 times the wages of its year, as in `backtest.json`, and then again with 1.50 and 2.00 times. *Below zero* counts the treasuries that could not pay a wage in full. Money left is a share of the 150,000 USDT.

| Group | Setting | Runs | Below zero | Mean | Median | Worst tenth | Better off percent | File |
|---|---|---|---|---|---|---|---|---|
| ETH | 1.25 times the wages | 71 | 20 → 0 | 1.27 → 0.79 | 0.43 → 0.23 | -0.22 → 0.04 | 33.8 | `tables/payrolls-125-summary.csv` |
| BTC ETH BNB SOL | 1.25 times the wages | 277 | 73 → 0 | 2.61 → 1.61 | 0.38 → 0.23 | -0.22 → 0.03 | 33.2 | `tables/payrolls-125-summary.csv` |
| other coins | 1.25 times the wages | 418 | 155 → 0 | 2.47 → 1.51 | 0.18 → 0.11 | -0.26 → 0.02 | 45.5 | `tables/payrolls-125-summary.csv` |
| all coins | 1.25 times the wages | 695 | 228 → 0 | 2.52 → 1.55 | 0.26 → 0.15 | -0.24 → 0.02 | 40.6 | `tables/payrolls-125-summary.csv` |
| all coins since 2023 | 1.25 times the wages | 360 | 99 → 0 | 0.53 → 0.38 | 0.28 → 0.18 | -0.17 → 0.03 | 38.6 | `tables/payrolls-125-summary.csv` |
| all coins | 1.50 times the wages | 695 | 152 → 0 | 2.80 → 2.31 | 0.40 → 0.31 | -0.14 → 0.03 | 34.1 | `tables/payrolls-150-summary.csv` |
| all coins | 2.00 times the wages | 695 | 66 → 0 | 3.14 → 2.99 | 0.58 → 0.53 | 0.00 → 0.04 | 19.9 | `tables/payrolls-200-summary.csv` |

A tenth of the treasuries ended at or below the *worst tenth*. *Better off percent* is the share of treasuries that the guard left with more money: with 1.25 times the wages 59% ended with less than they had without it, with 2.00 times 79%. The means of the groups with other coins are mostly about a few treasuries: with 1.25 times the wages 67 of the 695 grew too large to be sold in an hour, and they hold 73% of all the money left without the guard and 71% with it. Every coin has its own row in the summaries, and every run in the tables they were made from.

All 36 ether treasuries opened since 2023 paid every wage with the guard, and 10 of them ran out of money without it. The guard left less than no guard in 23 of the 36, and less than dollars on day one in 21. In those years ether never fell by more than 15% from one daily check to the next, so they did not test the 50%.

## Other settings

The same 71 ether treasuries, with the guard set for other falls than 50%, and with all wages in dollars on day one, the last column of the README:

| Group | Setting | Below zero | Mean | Median | Worst tenth | File |
|---|---|---|---|---|---|---|
| ETH | set for a fall of 40% | 20 → 2 | 1.27 → 0.89 | 0.43 → 0.17 | -0.22 → 0.02 | `tables/eth-worst-drop-40-summary.csv` |
| ETH | set for a fall of 50% | 20 → 0 | 1.27 → 0.79 | 0.43 → 0.23 | -0.22 → 0.04 | `tables/payrolls-125-summary.csv` |
| ETH | set for a fall of 60% | 20 → 0 | 1.27 → 0.71 | 0.43 → 0.21 | -0.22 → 0.06 | `tables/eth-worst-drop-60-summary.csv` |
| ETH | dollars on day one | 0 | 0.48 | 0.25 | 0.10 | `tables/eth-wages-in-dollars-summary.csv` |
| ETH since 2023 | set for a fall of 50% | 10 → 0 | 0.32 → 0.25 | 0.40 → 0.25 | -0.09 → 0.05 | `tables/payrolls-125-summary.csv` |
| ETH since 2023 | dollars on day one | 0 | 0.23 | 0.24 | 0.11 | `tables/eth-wages-in-dollars-summary.csv` |

Set for 40%, the treasuries opened in February and March 2020 ran out of money. Dollars on day one is the guard set for a fall of 100% and without its margin of 2%: it sells coin for all twelve wages at the first check, a little more later if that fell short, and keeps the rest. The runs without the guard in its file have no margin either, and are not used here.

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
| `eth-worst-drop-40`, `-60` | `--set strategy.worstDrop=0.40` or `0.60` |
| `eth-wages-in-dollars` | `--set strategy.worstDrop=1,strategy.safetyLine=1` |
| `eth-no-wages` | `--set strategy.wage=0.01,charge.amount=0.01`: the treasury without wages, which grows as ether does |

## One treasury for every year

These six were opened on 1 October. The table shows what was left after the last wage, in USDT, and in brackets the deepest fall from a peak, with the wages not counted as a loss. *Ether* is what one dollar in such a treasury became in the same year if no wages were paid.

| Opened | Ether | No guard | Guard | Dollars on day one |
|---|---|---|---|---|
| 1 October 2020 | 8.24 | 936,411 (57%) | 626,752 (56%) | 246,230 (45%) |
| 1 October 2021 | 0.44 | 7,851 short (58%) | 3,220 (34%) | 12,661 (23%) |
| 1 October 2022 | 1.25 | 63,923 (33%) | 37,259 (15%) | 37,110 (8%) |
| 1 October 2023 | 1.54 | 116,076 (33%) | 69,737 (29%) | 45,786 (17%) |
| 1 October 2024 | 1.57 | 56,470 (52%) | 46,420 (30%) | 46,650 (18%) |
| 1 October 2025 | 0.65 | 33,737 short (52%) | 13,242 (21%) | 19,326 (15%) |

| What | Value | File | Field |
|---|---|---|---|
| 2020, without the guard | 936,410.72 USDT | `tables/payrolls-125.csv` | `ETH 2020-10 none ending_balance` |
| 2020, with it | 626,751.73 USDT | `tables/payrolls-125.csv` | `ETH 2020-10 guard ending_balance` |
| 2020, dollars on day one | 246,229.97 USDT | `tables/eth-wages-in-dollars.csv` | `ETH 2020-10 guard ending_balance` |
| 2021, without the guard | -7,850.61 USDT | `tables/payrolls-125.csv` | `ETH 2021-10 none ending_balance` |
| 2021, with it | 3,220.33 USDT | `tables/payrolls-125.csv` | `ETH 2021-10 guard ending_balance` |
| 2021, dollars on day one | 12,661.01 USDT | `tables/eth-wages-in-dollars.csv` | `ETH 2021-10 guard ending_balance` |
| 2022, without the guard | 63,922.72 USDT | `tables/payrolls-125.csv` | `ETH 2022-10 none ending_balance` |
| 2022, with it | 37,258.79 USDT | `tables/payrolls-125.csv` | `ETH 2022-10 guard ending_balance` |
| 2022, dollars on day one | 37,110.11 USDT | `tables/eth-wages-in-dollars.csv` | `ETH 2022-10 guard ending_balance` |
| 2023, without the guard | 116,075.89 USDT | `tables/payrolls-125.csv` | `ETH 2023-10 none ending_balance` |
| 2023, with it | 69,736.70 USDT | `tables/payrolls-125.csv` | `ETH 2023-10 guard ending_balance` |
| 2023, dollars on day one | 45,786.17 USDT | `tables/eth-wages-in-dollars.csv` | `ETH 2023-10 guard ending_balance` |
| 2024, without the guard | 56,470.35 USDT | `tables/payrolls-125.csv` | `ETH 2024-10 none ending_balance` |
| 2024, with it | 46,420.15 USDT | `tables/payrolls-125.csv` | `ETH 2024-10 guard ending_balance` |
| 2024, dollars on day one | 46,649.93 USDT | `tables/eth-wages-in-dollars.csv` | `ETH 2024-10 guard ending_balance` |

The commands above make the first two rows of every year, and with `--set strategy.worstDrop=1,strategy.safetyLine=1` the third. For the year of the README, the run without the guard and the one with dollars on day one also have configs of their own. They use the prices of step 1 in the README, in a shell such as bash:

```sh
entry=examples/community/lidxgoesgiri-floorkeeper-payroll
for plan in no-guard wages-in-dollars; do
  dotnet run --project src/Bytex.Cli -- --plugins ./plugins/floorkeeper-payroll backtest --config $entry/compare/eth-$plan/backtest.json --output ./reports
  dotnet run --project $entry/Floorkeeper.Tool -- verify --expected $entry/compare/eth-$plan/result.json --actual ./reports/floorkeeper-payroll-eth-$plan/result.json
done
```

## How the settings were chosen

- **On these same prices.** So none of the tables above is a test on prices that the rules had not seen; the [test on 20 other coins](#a-test-on-20-other-coins) is. The counts below that no table shows come from runs with earlier rules, which are not in this folder.
- **50%.** A first model on daily closes compared falls from 20% to 70%. On bitcoin with 1.25 times the wages, a guard set for 20% ran out of money in 5 of 71 treasuries, one set for 30% in 3, and from 40% on in none. The model then took fourteen coins. There a guard set for 50% ran out of money only in years with a day that was worse than that. Three coins had one: MATIC on 12 March 2020 (52%), LUNA in May 2022 (all of its value) and FTT on 8 November 2022 (75%). With 1.50 times the wages that was 21 of 883 treasuries, and 222 without a guard. These three coins are not in the tables here, and neither is the fourteenth, DOT, which fell by 38% at most. That model is not in this folder; what can be repeated are the tables for 40% and 60%.
- **50% is also the first round number** above the deepest fall from one check to the next that the ten coins had: 48%, LINK, from 3.82 USDT on 12 March 2020 to 1.99 USDT a day later. Ether fell by 45% on the same day, from 194.61 to 107.82 USDT. Since 2023 the deepest was 27%, AVAX on 11 October 2025.
- **1.02.** The first model had no margin. The rule leaves gaps of up to 1% of the wages left alone, and with a low setting that was enough to miss a wage. 1.02 was tried next, and no other value.
- **The first check** an hour after the purchase came in because of one treasury out of 695, XRP from February 2021. By the first midnight the price had fallen by 22%, and the treasury did not recover from that.
- **Two days before a payday.** At first the strategy raised one wage, one day ahead. Sales fill a little below the close, so 632 of 695 treasuries were short of cash on some payday. With 1.02 wages it was still 60 of all the treasuries in the three tables, by at most an eighth of a wage. Two days ahead, with nothing bought back in those days, it was none.
- **One check a day.** A check once a week, and one that acts a day late, were tried on bitcoin only. They paid every wage as well.
- **The bands** of 1% and 10% were not compared with others.
- **No stop order waits at the venue.** A model compared the guard with one that leaves a stop at the price where the treasury is still worth 1.02 times the wages left. On the ten coins the stop sold in 77 of the 695 treasuries and saved none, because none had run out of money, and the median fell from 0.15 to 0.14. So it was left out, before the test on other coins. There the same model says that it would have saved the two treasuries that missed a wage, if it had filled near its price in that crash. It is not added now: a rule chosen on the result of the test would need a test of its own. That model is not in this folder either.

## A test on 20 other coins

The settings were chosen on the prices they are shown on. So the strategy also ran on coins that no run and no model of it had used. The rules of this test were published on 26 December 2026, in commit `6182b89` of the pull request, before the hourly prices of these coins were downloaded. Looked up until then were their turnover in January 2020, the last month with prices, and the price and size steps of today.

### The rules

- **The coins** are the 20 USDT pairs with the largest turnover on Binance's spot market in January 2020, the month before the first treasury. The 14 coins of the first model are left out, and so are pairs of dollars or euros and leveraged tokens. `tables/volume-2020-01.csv` ranks all 96 pairs of that month. The 20 are BCH, ETC, EOS, DASH, TRX, ZEC, XLM, BTT, ATOM, VET, XMR, NEO, ONT, XTZ, WIN, QTUM, IOST, IOTA, FET and BAT.
- **Coins that Binance has removed since stay in:** BTT (last prices in January 2022), XMR (February 2024) and EOS (May 2025). Such a treasury sells its coin at the last price, and the money must cover the wages still to come.
- **Nothing is changed.** The strategy and `backtest.json` are the ones of the tables above: 150,000 USDT, twelve wages of 10,000 USDT, and a treasury for every month from February 2020 to December 2025 on whose first day the coin was traded.
- **What counts** is how many treasuries cannot pay a wage in full: without the guard, with it, and with all wages in dollars on the first day. The test runs once. A run that fails is reported as well.
- **What is expected:** with the guard a wage is missed only where the coin loses more than half of its value from one check to the next, or where its market is too thin to sell in time. If one is missed for any other reason, the rules have a fault.

The years are the same as above, and so are the crashes of the whole market. This is a test on other coins, not on another time.

### The result

| Group | Setting | Runs | Below zero | Mean | Median | Worst tenth | File |
|---|---|---|---|---|---|---|---|
| all 20 coins | 1.25 times the wages | 1344 | 555 → 2 | 0.74 → 0.48 | 0.09 → 0.08 | -0.28 → 0.01 | `tables/test-payrolls-125-summary.csv` |
| all 20 coins | dollars on day one | 1344 | 2 | 0.35 | 0.16 | 0.05 | `tables/test-wages-in-dollars-summary.csv` |
| all 20 coins since 2023 | 1.25 times the wages | 655 | 258 → 0 | 0.34 → 0.28 | 0.09 → 0.09 | -0.23 → 0.02 | `tables/test-payrolls-125-summary.csv` |
| all 20 coins since 2023 | dollars on day one | 655 | 1 | 0.24 | 0.17 | 0.06 | `tables/test-wages-in-dollars-summary.csv` |

**With the guard two treasuries missed a wage, for the reason that was expected.** Both held FET, from February and from March 2020. FET fell by 62% between the checks of 12 and 13 March 2020, from 0.02830 to 0.01071 USDT. Each of the two paid eleven wages in full and was short of the twelfth. Without the guard both would have paid all twelve: on their last paydays FET stood at 9 and at 23 times that price.

| What | Value | File | Field |
|---|---|---|---|
| FET from February 2020, guard | -1,699.22 USDT | `tables/test-payrolls-125.csv` | `FET 2020-02 guard ending_balance` |
| FET from February 2020, no guard | 37,466.04 USDT | `tables/test-payrolls-125.csv` | `FET 2020-02 none ending_balance` |
| FET from March 2020, guard | -3,938.96 USDT | `tables/test-payrolls-125.csv` | `FET 2020-03 guard ending_balance` |
| FET from March 2020, no guard | 343,160.34 USDT | `tables/test-payrolls-125.csv` | `FET 2020-03 none ending_balance` |

- **No other coin lost more than half between two checks.** The next deepest falls were 49%, VET, and 48%, IOST, both on 13 March 2020.
- **No run failed, and no order was refused.** In 33 treasuries the coin left Binance before the year was over. None of them missed a wage with the guard, and 10 did without it.
- **Dollars on day one missed a wage twice as well,** both times in WIN on the last payday. Its cash was less than a cent short, with coin still in the treasury. That plan has no margin.
- **These coins trade less.** In 721 of the 1344 treasuries the coin that was left at the end, with the guard or without it, was more than a tenth of the last hour's volume. It counts at the last price. The wages were paid from coin that was sold.

What was left, by what the coin did in the same year. The table that says so, `tables/test-no-wages.csv`, was made after the test:

| 1344 treasuries in 20 other coins | No guard | Guard | Dollars on day one |
|---|---|---|---|
| Median when the coin rose by half or more (361) | 1.47 | 0.76 | 0.59 |
| Median when it rose by less (207) | 0.31 | 0.19 | 0.24 |
| Median when it fell (776) | -0.10 | 0.03 | 0.10 |

It is the same picture as with ether. When the coin rose by half or more, the guard left more than dollars on day one in 267 of 361 treasuries. When it fell, the guard left less in all 776, and 540 of these ran out of money without it.

These commands repeat FET, the coin with the two missed wages (82 files, 3 MB). Without `--symbols` they take all 20 (1531 files, 51 MB):

```sh
entry=examples/community/lidxgoesgiri-floorkeeper-payroll
dotnet run --project $entry/Floorkeeper.Tool -- data --config $entry/backtest.json --coins $entry/test-coins.csv --table --to 2025-12 --symbols FETUSDT
dotnet run --project $entry/Floorkeeper.Tool -- table --config $entry/backtest.json --coins $entry/test-coins.csv --to 2025-12 --symbols FETUSDT --out ./reports/fet.csv
dotnet run --project $entry/Floorkeeper.Tool -- verify --expected $entry/tables/test-payrolls-125.csv --actual ./reports/fet.csv
```

The options for dollars on day one and for no wages are those of the tables above. Before the first run, `test-coins.csv` got the price and size steps that the files of each coin show, in the way the [notes](#notes) describe.

## On live prices

A node of the Engine can run the strategy on live prices with simulated fills. It needs no account and no key. Save this as `node.json`:

```json
{
  "tradingRuntime": { "moduleHostId": "SANDBOX-001", "environment": "sandbox" },
  "dataClients": [
    { "factory": "GATE", "clientId": "GATE", "config": { "productType": "Spot", "instrumentProvider": { "loadIds": ["bx-market:v2/GATE/ETH_USDT"] } } }
  ],
  "executionClients": [
    { "factory": "SANDBOX", "clientId": "GATE-SANDBOX", "config": { "venue": "GATE", "accountType": "cash", "startingBalances": ["95 ETH"] } }
  ],
  "strategies": [
    {
      "providerId": "bytex.importable", "name": "Floorkeeper.Strategies.Payroll.PayrollGuard",
      "payload": { "strategyId": "PayrollGuard-001", "bars": "bx-candle:v2/GATE/ETH_USDT/minute/1/last/provider", "wage": 10000, "months": 12 }
    }
  ],
  "store": { "directory": "./state" }
}
```

After step 2 of the README, this runs it until you press Ctrl+C:

```
dotnet run --project src/Bytex.Cli -- --plugins ./plugins/floorkeeper-payroll run --config node.json
```

The account starts with coin, so the first check comes with the first candle, and the one after it at midnight UTC. On 25 December 2026 it went like this:

```
check 2026-12-25T22:07Z coin 95 cash 0.00 wages left 120000 cushion 1.2634 cash needed 93192.17: sell 58.3958 coin, buy 0 coin
check 2026-12-25T22:08Z coin 61.4423 cash 53519.96 wages left 120000 cushion 1.2631 cash needed 93222.32: sell 24.8773 coin, buy 0 coin
```

Gate's order book took 33.5577 ETH of the first sale, between 1597.67 and 1598.89 USDT, and the simulated venue cancelled the rest. So the strategy checked again a minute later. That sale was filled in full, between 1597.94 and 1599.06 USDT.

Every 30 seconds, and when it stops, the node saves in the folder of `store` in which month the strategy began and when it last checked. It reads both back when it starts. The run above was stopped and started again, and did not sell a third time. With this config the node does not start a second time while the folder of the simulated account, `state/sandbox`, is there, so delete that one first. The account then begins with 95 ETH and no dollars once more. The strategy remembers the check of that day, and its next sale comes at midnight UTC.

## Before a real account

Nobody has done this yet. The list comes from the source of the Engine, release 1.0.1, and from runs with the simulated account.

- **Use the spot market of Binance.** On Gate and Bitget the strategy would sell and never buy back: the spot clients of the Engine for these two refuse a market purchase that is sized in coin. OKX refuses every order, unless the `payload` says `"useHyphensInClientOrderIds": false`.
- **Give it an account of its own,** and leave `openingShare` out. It takes all of the coin and all of the USDT there for the treasury.
- **Start the node again every day shortly before 00:00 UTC,** with a `store` in its config. Only a start reads the account. After that the node hears of changes, and can miss one when the connection breaks. A start also ends two states in which nothing is sold: the strategy waits for an order whose answer got lost, or an error has stopped it while the node runs on (`handler threw` in the log).
- **Never let the Engine close its position.** Leave `closePositionsOnStop` out of the config, and use neither `flatten` nor `--on-loss-limit flatten`. The Engine books the sale of coin that was there before the start as a short position. To close it, it buys the coin back with the money for the wages, as it did with the simulated account. For the same reason `--max-loss` takes a rise of the coin for a loss.
- **Take each wage out yourself** on the last day of the month, after the check at 00:00 UTC and its sale. If you take it earlier, the strategy sells coin for up to about twice the wage. If it is still there at 00:00 UTC on the first, the strategy takes it for paid, and can spend it on coin.
- **Keep the file that says when the year began,** `state/PayrollGuard-001.json` in the folder of `store`. While it is there, leave `months` as it is. If it is lost, set `months` to the number of wages left. Otherwise the strategy counts all twelve once more, and in the middle of the year it can sell all of the coin at once. Delete the file before a new year: after the last payday the strategy does nothing more.
- **Mind the size of a sale.** It goes out all at once, at the market and without a lowest price, so in a thin order book it can fill far below the last close. A sale larger than the venue takes in one order is refused, and the strategy does not split it.

## Notes

- If the backtest stops with `No venue behaviour called 'floorkeeper.monthlyCharge'`, the plugin has not been built: step 2 of the README.
- The log shows the numbers behind every order, in a backtest too: `check 2025-10-01T02:00Z coin 35.7965 cash 1281.28 wages left 120000 cushion 1.2525 cash needed 94498.35: sell 22.3919 coin, buy 0 coin`.
- Within a day coins fell further and had come back by the next check, AVAX by 70% on 10 October 2025.
- With less than 1.02 times the wages the guard sells all of the coin at the first check. After a deep fall most of the treasury is cash, and a recovery comes too late for the coin that was sold.
- A sale can fill below its price. So the strategy raises 2% more than the next wage, two days ahead, and the next check sells what is still missing, unless it is less than the smallest order of the venue.
- A venue can refuse a sale, or cancel what its order book cannot take. Then the strategy checks again with every candle until the sale is done. A refused purchase waits for the next day.
- With 2.04 times the wages or more, the guard needs no cash beyond the next wage. A purchase can fill above the close, so it takes at most the cash divided by 1.02.
- Of a coin that dies in a day only the cash remains. In the run of 2025 it covers 79% of the wages after the first check.
- Some treasuries grew too large to be sold within a tenth of the last hour's volume, with the guard or without it: 67, 82 and 107 in the three tables. They count at the last price and are marked `open_at_end`.
- The purchase that opens a treasury can fill above the close, and so take a little more than the 150,000 USDT. With a thin coin it also takes longer than an hour, more than six days with DOGE in April 2020. The first check comes after it and sells coin for what is missing.
- A backtest that starts with coin needs `"closePositionsAtEnd": false`. Otherwise the Engine ends it with `Stop and close could not finish with the available prices and liquidity`.
- The Engine cuts a sale of coin from before the start to the size of what has been sold so far. The strategy sends the rest as soon as the first part has filled, so one check can have more than one order.
- Every coin has one price step and one size step for all years. The price step is the finest that its hourly candles show in these years, the size step that of the month with the coarsest. BNB is the exception: its size step is 0.001, and was 0.01 until August 2020.
- After a change of the coin, `start` or `end`, run the `data` command again with `--record`, which adds the checksums of the new files. A longer run without that step goes on after the last price, and does not say so.
- If the Engine has changed since release 1.0.1, `git restore --source 0cc833dadc17d5e616a2109f1c7f184541184ab8 -- src` brings back the version of these results.
- After a backtest that stopped, `verify` reads the report of an earlier run, if there is one.
- `--plugins` wants the folder of one entry. With two of them in `./plugins`, the Engine finds the module twice and stops.
