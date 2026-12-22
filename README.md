# Floorkeeper

Floorkeeper keeps a coin-backed loan out of liquidation with one risk setting: how big a fall between two checks it must survive.

You hold a coin and borrow dollars against it. If the coin falls far enough, the lender sells it at the bottom. Every four hours Floorkeeper measures how far the loan is from that point and holds just enough of a short position in the perpetual contract that a fall of the chosen size would still leave the loan open.

It is a strategy plugin for the open-source [BYTEX trading engine](https://github.com/BYTEX-TRADE/bytex). Everything runs as a backtest; nothing here trades real money.

**Status:** in development. The loan strategy is complete: its rules, assumptions and limits are in [its README](backend/entries/loan/README.md). A strategy that keeps a crypto treasury able to pay wages comes next.

## Three loans on real prices

Each loan runs for a year: 10,000 USDT of your own, 10,000 USDT borrowed, Binance prices and funding, fees and 6% interest included.

| Loan opened | Without Floorkeeper | With Floorkeeper |
|---|---|---|
| Bitcoin, 1 October 2025 | liquidated on 3 February 2026, 2,532 USDT left | 6,213 USDT left |
| Solana, 1 November 2022 | liquidated on 8 November 2022, 2,057 USDT left | 8,190 USDT left |
| Bitcoin, 1 December 2020 | 47,362 USDT left | 29,498 USDT left |

The third row is what the protection costs: in a year in which the coin nearly triples, the short position loses money. Every number is the `endingBalance` in the `result.json` next to the config of that run, in [`backend/entries/loan`](backend/entries/loan).

## A loan opened in every month

Three examples can be picked to look good, so the same loan is also opened in every month from February 2020 to December 2025 for ten coins: 687 loans, each run without Floorkeeper and with it. Money left is what remains of your own 10,000 USDT after a year, as a share: 1.00 means nothing was gained or lost, below zero the coin no longer covers the loan.

| Loans | Liquidated | Average money left | Median | A tenth ends at or below |
|---|---|---|---|---|
| Bitcoin (71) | 25 → 0 | 2.38 → 2.27 | 1.67 → 1.43 | 0.23 → 0.47 |
| Bitcoin, Ether, BNB, Solana (275) | 129 → 4 | 5.65 → 5.49 | 0.59 → 1.01 | 0.21 → 0.33 |
| XRP, Dogecoin, Cardano, Chainlink, Litecoin, Avalanche (412) | 257 → 77 | 4.72 → 4.25 | 0.24 → 0.82 | 0.04 → -0.16 |

- 71 of the 81 loans that were liquidated with Floorkeeper went in a single hour, on 10 October 2025, when the six coins of the last row fell by 53% to 68% from the last check. That is more than the 50% the loans were set to survive.
- The protection has a price: 58% of the Bitcoin loans end with less money than they would have without it.

The numbers are in [`loans-summary.csv`](backend/entries/loan/tables/loans-summary.csv), and one row for each run in [`loans.csv`](backend/entries/loan/tables/loans.csv).

## Layout

| Folder | Content |
|---|---|
| [`backend/`](backend/README.md) | the strategy plugin, its tests and the tools around it (C# / .NET 10) |

## License

[Apache-2.0](LICENSE)
