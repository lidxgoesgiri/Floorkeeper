# Floorkeeper

Floorkeeper keeps a coin-backed loan out of liquidation with one risk setting: how big a fall between two checks it must survive.

You hold a coin and borrow dollars against it. If the coin falls far enough, the lender sells it at the bottom. Every four hours Floorkeeper measures how far the loan is from that point and holds just enough of a short position in the perpetual contract that a fall of the chosen size would still leave the loan open.

It is a strategy plugin for the open-source [BYTEX trading engine](https://github.com/BYTEX-TRADE/bytex). Everything runs as a backtest; nothing here trades real money.

**Status:** in development. The plugin loads in the Engine and takes the monthly interest; the loan rule is not in place yet.

## Layout

| Folder | Content |
|---|---|
| [`backend/`](backend/README.md) | the strategy plugin, its tests and the tools around it (C# / .NET 10) |

## License

[Apache-2.0](LICENSE)
