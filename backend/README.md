# Floorkeeper backend

Needs the [.NET 10 SDK](https://dotnet.microsoft.com/download/dotnet/10.0). Everything else comes from NuGet, including the Engine and its command line at version 1.0.1.

```sh
cd backend
dotnet tool restore
dotnet test
```

## Projects

| Project | What it is |
|---|---|
| `src/Floorkeeper.Strategies` | the plugin the Engine loads: strategies and the `floorkeeper.monthlyCharge` venue module |
| `src/Floorkeeper.Tool` | gets the prices a run needs from Binance's public archive, and compares results |
| `src/Floorkeeper.Tests` | tests; those in `Repo/` start the released command line |

## Run a backtest

```sh
dotnet run --project src/Floorkeeper.Tool -c Release -- data --config entries/loan/backtest.json
dotnet build src/Floorkeeper.Strategies -c Release -o ./plugins/floorkeeper
dotnet bytex --plugins ./plugins/floorkeeper backtest --config entries/loan/backtest.json --output ./reports
```

The report is written to `reports/<run-id>/result.json`. To check it against the committed one:

```sh
dotnet run --project src/Floorkeeper.Tool -c Release -- verify --expected entries/loan/result.json --actual reports/floorkeeper-loan-btc/result.json
```

It prints `match`, or names the first order, fill, payment or balance that differs and exits with code 2. When and how long the run took is not compared.

## Prices

`data` reads the config of a run, downloads the monthly files that run needs from `data.binance.vision`, and builds the archive the config points to. It needs no account and no key.

- Every file must match the SHA-256 in the `checksums.csv` of the entry. If Binance ever replaces a file, the command stops and names it.
- Prices are stored exactly as published. An hour without trading stays missing; the command lists those hours.
- The old archive is replaced only after the new one is complete. A folder the command did not make is never deleted.
- `--record` takes the checksums Binance publishes into `checksums.csv`. Use it after changing the period or the coin of a run.
- Exit code 1 means the command could not run, 2 means the data did not pass a check.
