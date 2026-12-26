# Floorkeeper

Floorkeeper keeps a floor under money that sits in a coin, with one risk setting: how big a fall between two checks it must survive. It is a plugin with two strategies for the open-source [BYTEX trading engine](https://github.com/BYTEX-TRADE/bytex).

- **The loan stays open.** You hold a coin and borrow dollars against it. If the coin falls far enough, the lender sells it. Every four hours Floorkeeper measures how far the loan is from that point and holds just enough of a short position in the perpetual contract that a fall of the chosen size would still leave the loan open.
- **The wages get paid.** Your team keeps its money in a coin and pays wages in dollars every month. Once a day Floorkeeper holds just enough dollars that a fall of the chosen size would still leave the money for every wage to come.

Everything runs as a backtest; nothing here trades real money.

**Status:** both strategies are complete. Their rules, assumptions and limits are in the README of [the loan](backend/entries/loan/README.md) and of [the payroll](backend/entries/payroll/README.md). [floorkeeper.vercel.app](https://floorkeeper.vercel.app) is a page to look through the results and to draw a crash yourself; it is built from [`frontend/`](frontend/README.md).

## Three loans on real prices

Each loan runs for a year: 10,000 USDT of your own, 10,000 USDT borrowed, Binance prices and funding, fees and 6% interest included. The table shows what is left of your own money and, in brackets, the maximum drawdown.

| Loan opened | Without Floorkeeper | With Floorkeeper | No loan, half the coin sold |
|---|---|---|---|
| Bitcoin, 1 October 2025 | 2,532 (79%), sold by the lender on 3 February 2026 | 6,213 (61%) | 7,296 (54%) |
| Solana, 1 November 2022 | 2,057 (84%), sold by the lender on 8 November 2022 | 8,190 (89%) | 11,602 (78%) |
| Bitcoin, 1 December 2020 | 47,362 (65%) | 31,654 (70%) | 28,981 (55%) |

The third row is what the protection costs: in a year in which the coin nearly triples, the short position loses money. The last column is the simplest other plan. It left more in two of the three years: Floorkeeper keeps a loan open, it does not make borrowing safer than not borrowing. The numbers are in the `result.json` next to the config of each run and in `tables/no-loan.csv`, in [`backend/entries/loan`](backend/entries/loan).

Three examples can be picked to look good, so the same loan is also opened in every month from February 2020 to December 2025 for ten coins: 687 loans, each run without Floorkeeper and with it. Money left is what remains of your own 10,000 USDT after a year, as a share: 1.00 means nothing was gained or lost, below zero the coin no longer covers the loan.

| Loans | Liquidated | Ended below zero | Average money left | Median | A tenth ends at or below |
|---|---|---|---|---|---|
| Bitcoin (71) | 25 → 0 | 0 → 0 | 2.38 → 2.27 | 1.67 → 1.43 | 0.23 → 0.47 |
| Bitcoin, Ether, BNB, Solana (275) | 129 → 4 | 0 → 2 | 5.65 → 5.50 | 0.59 → 0.99 | 0.21 → 0.33 |
| XRP, Dogecoin, Cardano, Chainlink, Litecoin, Avalanche (412) | 257 → 77 | 35 → 73 | 4.72 → 4.21 | 0.24 → 0.80 | 0.04 → -0.16 |

- 71 of the 81 loans that were liquidated with Floorkeeper went in a single hour, on 10 October 2025, when the six coins of the last row fell by 53% to 68% from the last check. That is more than the 50% the loans were set to survive. All 71 ended below zero, and 60 of them with less than the same loan left without Floorkeeper.
- The protection has a price: 58% of the Bitcoin loans end with less money than they would have without it.
- The same 10,000 USDT in bitcoin without any loan left 1.82 on average, with a median of 1.48, and a tenth ended at or below 0.54.
- The two groups of coins were formed after that October. By the test that chose the 50%, the deepest fall until the end of 2022, XRP, Cardano, Litecoin and Avalanche belong to the first group too.

The numbers are in [`loans-summary.csv`](backend/entries/loan/tables/loans-summary.csv), and one row for each run in [`loans.csv`](backend/entries/loan/tables/loans.csv).

## A year of wages from a treasury in ether

A team puts 150,000 USDT into ether on 1 October 2025 and pays 10,000 USDT of wages on the first of every month. Over the year ether falls from 4,150 to 2,685 USDT. Without Floorkeeper the team keeps everything in ether and sells enough for the next wage two days before it is due.

| | Without Floorkeeper | With Floorkeeper | All wages in dollars on the first day |
|---|---|---|---|
| Wages paid in full | 8 of 12 | 12 of 12 | 12 of 12 |
| After the twelfth payday | 33,737 USDT short | 13,242 USDT left | 19,326 USDT left |

The last column is the simplest other plan. When ether falls, it is the better one: Floorkeeper is for a team that wants to stay in ether and still pay every wage.

The same treasury, opened in every month for ten coins: 695 treasuries for each amount of money at the start.

| Money at the start | Ran out before all wages were paid | Average money left | Median |
|---|---|---|---|
| 1.25 times the wages of the year | 228 → 0 | 2.52 → 1.55 | 0.26 → 0.15 |
| 1.50 times the wages of the year | 152 → 0 | 2.80 → 2.31 | 0.40 → 0.31 |
| 2.00 times the wages of the year | 66 → 0 | 3.14 → 2.99 | 0.58 → 0.53 |

The settings were chosen on these ten coins. In [a test on 20 others](backend/entries/payroll/STUDY.md#a-test-on-20-other-coins), 555 of 1344 treasuries ran out without Floorkeeper and 2 with it.

Here too the protection has a price: it holds dollars while the coin rises, so the average goes down. Of the smallest treasuries 59% ended with less than they had without it. All wages in dollars on the first day paid them all too: for ether that left 0.48 on average where Floorkeeper left 0.79, and more than Floorkeeper in 41 of 71 treasuries. Every run is a row of a table in [`backend/entries/payroll/tables`](backend/entries/payroll/tables).

## Layout

| Folder | Content |
|---|---|
| [`backend/`](backend/README.md) | the strategy plugin, its tests and the tools around it (C# / .NET 10) |
| [`frontend/`](frontend/README.md) | the page that shows the results (TypeScript / Next.js) |

## License

[Apache-2.0](LICENSE)
