# Floorkeeper backend

Needs the [.NET 10 SDK](https://dotnet.microsoft.com/download/dotnet/10.0). Everything else comes from NuGet, including the Engine and its command line at version 1.0.3.

```sh
cd backend
dotnet tool restore
dotnet test
```

## Projects

| Project | What it is |
|---|---|
| `src/Floorkeeper.Strategies` | the plugin the Engine loads: strategies and the `floorkeeper.monthlyCharge` venue module |
| `src/Floorkeeper.Tool` | gets the prices a run needs from Binance's public archive, opens the run in every month, and compares results |
| `src/Floorkeeper.Site` | writes the numbers the page in `frontend/` draws, and the pictures in the READMEs of both entries |
| `src/Floorkeeper.Tests` | tests; those in `Repo/` start the released command line or belong to the page |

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

## Tables

`table` starts the run of a config in every month up to `--to`, with the guard and without it. Bitcoin takes 246 files (7 MB) and about a minute:

```sh
dotnet run --project src/Floorkeeper.Tool -c Release -- data --config entries/loan/backtest.json --table --to 2025-12 --symbols BTCUSDT
dotnet run --project src/Floorkeeper.Tool -c Release -- table --config entries/loan/backtest.json --to 2025-12 --symbols BTCUSDT --out reports/btc.csv
dotnet run --project src/Floorkeeper.Tool -c Release -- verify --expected entries/loan/tables/loans.csv --actual reports/btc.csv
```

- Without `--symbols` it takes every coin in `instruments.csv`: 2,406 files (58 MB) for the loan, 805 files (30 MB) for the payroll.
- `--coins entries/payroll/test-coins.csv` takes the coins of another sheet, with the config as it is: 1,531 files (51 MB) for that one. A coin that has left Binance has its last month with prices in the column `to`. A contract with a rate in the column `funding` has no files of its own: it trades at the prices of the coin and pays that rate every eight hours.
- `--parallel 6` works on six months at once; the default is 2.
- `--set strategy.worstDrop=0.40` changes a setting of the strategy, `charge.<name>` one of the monthly charge, `venue.<name>` one of the venue. Several are separated by commas.
- `reports/btc.csv` has a row per run and `reports/btc-summary.csv` the averages. `ending_balance`, `funding` and `charges` are in USDT. `short_cuts` and `coin_sales` count what the strategy decided, not what the venue sold in a liquidation.
- `open_at_end` is `yes` for a position too large to sell within a tenth of the last hour's volume. The Engine does not close such a run; it is counted at the last price.
- Exit code 2 means a run failed or had an order refused.

| Committed table | What is different from the `backtest.json` of the entry |
|---|---|
| `loans` | nothing |
| `loans-close-only` | `venue.barExecution=closeOnly`: only the last price of every hour counts |
| `btc-worst-drop-40`, `btc-worst-drop-60` | `strategy.worstDrop` is 0.40 or 0.60 instead of 0.50; Bitcoin only |
| `btc-leverage-5` | `venue.defaultLeverage` is 5 instead of 10; Bitcoin only |
| `sol-no-funding-limit` | `strategy.maxFundingPerDay` is 1, which funding never reaches; Solana only |
| `no-loan` | `strategy.openingLtv` and `charge.amount` are 0: the coin without a loan |
| `sell-coin` | `strategy.maxFundingPerDay` is 0: the guard sells coin and never goes short |
| `btc-stand-in`, `btc-short-pays` | the contract trades at the prices of the coin, with a funding rate of 0 or -0.01% every eight hours: `stand-in-coins.csv` and `short-pays-coins.csv` |
| `test-2017-loans`, `test-2017-loans-close-only`, `test-2017-sell-coin`, `test-2017-no-loan` | the same four for the years before 2020: `--coins entries/loan/test-2017-coins.csv --to 2019-01`, 144 files (6 MB) |
| `payrolls-125` | nothing: the treasury is 1.25 times the wages of its year |
| `payrolls-150` | `strategy.wage` and `charge.amount` are 8333.33, so it is 1.50 times the wages |
| `payrolls-200` | `strategy.wage` and `charge.amount` are 6250, so it is 2.00 times the wages |
| `eth-worst-drop-40`, `-60` | `strategy.worstDrop` is 0.40 or 0.60 instead of 0.50; Ether only |
| `eth-checks-hourly` | `strategy.checkEveryHours` is 1 instead of 24; Ether only |
| `eth-wages-in-dollars` | `strategy.worstDrop` and `strategy.safetyLine` are 1: every wage is held in dollars from the first day, and nothing more; Ether only |
| `eth-no-wages` | `strategy.wage` and `charge.amount` are 0.01: the same money in ether with next to nothing to pay; Ether only |
| `eth-sold-once` | `strategy.rebalance` is false: the guard sells once at the start, and after that only for the next wage; Ether only |
| `test-payrolls-125`, `test-checks-hourly`, `test-sold-once`, `test-wages-in-dollars`, `test-no-wages` | the same five for the 20 coins of `test-coins.csv` |
| `test-2017-payrolls-125`, `test-2017-checks-hourly`, `test-2017-sold-once`, `test-2017-wages-in-dollars`, `test-2017-no-wages` | the same five for the years before 2020: `--coins entries/payroll/test-2017-coins.csv --to 2019-01`, 383 files (14 MB) |

`python3 entries/loan/check.py` works out the results of the loan a second time, without the Engine and without .NET, and compares them with the committed ones. `--tables` does the same with every row of every table, `--tables BTC` with those of one coin. `entries/payroll/check.py` does it for the payroll.

## Numbers of the page

```sh
dotnet run --project src/Floorkeeper.Site -c Release -- ../frontend/data
```

This writes `loan.json` and `payroll.json` from the committed results and tables of both entries, rounded to what the page shows, and draws the `chart.svg` of both entries from them. It also draws `chart-2023.svg` of the payroll, from the three runs of that year in `compare/`. For the coin prices it reads the archives of the loan, so `data --config entries/loan/backtest.json` has to have run before, once as it is and once with `--table --to 2025-12`.

## Entries

A folder in `entries/`, `loan` or `payroll`, is what one strategy contributes to `examples/community/` in the BYTEX repository: a README with its pictures, longer pages next to it, the configs, the results and the tables. This puts it into a clone of that repository, together with the source and the tests, and runs there every command of these pages:

```sh
scripts/export-entry.sh loan ../../bytex
```

It takes what is committed, needs about three minutes, and stops at the first command or test that fails.

## Prices

`data` reads the config of a run, downloads the monthly files that run needs from `data.binance.vision`, and builds the archive the config points to. It needs no account and no key.

- Every file must match the SHA-256 in the `checksums.csv` of the entry. If Binance ever replaces a file, the command stops and names it.
- Prices are stored exactly as published. An hour without trading stays missing; the command lists those hours.
- The old archive is replaced only after the new one is complete. A folder the command did not make is never deleted.
- `--record` takes the checksums Binance publishes into `checksums.csv`. Use it after changing the period or the coin of a run.
- Exit code 1 means the command could not run, 2 means the data did not pass a check.
