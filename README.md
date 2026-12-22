# Floorkeeper

Floorkeeper keeps a coin-backed loan out of liquidation with one risk setting: how big a fall between two checks it must survive.

You hold a coin and borrow dollars against it. If the coin falls far enough, the lender sells it at the bottom. Every four hours Floorkeeper measures how far the loan is from that point and holds just enough of a short position in the perpetual contract that a fall of the chosen size would still leave the loan open.

It is a strategy plugin for the open-source [BYTEX trading engine](https://github.com/BYTEX-TRADE/bytex). Everything runs as a backtest; nothing here trades real money.

**Status:** in development. Three example loans run on real prices; a table with a loan opened in every month since 2020 comes next.

## Three loans on real prices

Each loan runs for a year: 10,000 USDT of your own, 10,000 USDT borrowed, Binance prices and funding, fees and 6% interest included.

| Loan opened | Without Floorkeeper | With Floorkeeper |
|---|---|---|
| Bitcoin, 1 October 2025 | liquidated on 3 February 2026, 2,532 USDT left | 6,213 USDT left |
| Solana, 1 November 2022 | liquidated on 8 November 2022, 2,057 USDT left | 8,190 USDT left |
| Bitcoin, 1 December 2020 | 47,362 USDT left | 29,498 USDT left |

The third row is what the protection costs: in a year in which the coin nearly triples, the short position loses money. Every number is the `endingBalance` in the `result.json` next to the config of that run, in [`backend/entries/loan`](backend/entries/loan).

## Layout

| Folder | Content |
|---|---|
| [`backend/`](backend/README.md) | the strategy plugin, its tests and the tools around it (C# / .NET 10) |

## License

[Apache-2.0](LICENSE)
