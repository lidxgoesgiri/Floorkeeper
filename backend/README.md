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
| `src/Floorkeeper.Tests` | tests; those in `Repo/` start the released command line |

## Run a backtest

```sh
dotnet build src/Floorkeeper.Strategies -c Release -o ./plugins/floorkeeper
dotnet bytex --plugins ./plugins/floorkeeper backtest --config <run.json> --output ./reports
```

The report is written to `reports/<run-id>/result.json`.
