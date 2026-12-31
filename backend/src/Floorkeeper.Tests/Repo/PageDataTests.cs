using Bytex.Backtest;
using Floorkeeper.Site;
using Floorkeeper.Tool;

namespace Floorkeeper.Tests.Repo;

/// <summary>
/// The numbers of the page, from two made-up entries on the same prices: 100, then 62 from 31 October 12:00 on, with a moment at 50 an
/// hour later. Every figure below was worked out by hand: 0.1% of a coin trade and 0.05% of a perpetual trade go to the venue, a month
/// costs 10, and the lender sells when what is owed is more than 80% of what the coin is worth. The payroll has a cash account: six coins
/// are bought there with the guard, nine without it, and three when all wages are kept in dollars.
/// </summary>
public sealed class PageDataTests : IAsyncLifetime
{
    private readonly SyntheticMarket _market = new()
    {
        ArchiveName = "table-BTCUSDT",
        Funding = [("2025-10-31T09:00:00Z", 0.001m)],
        Dips = [("2025-10-31T13:00:00Z", 50m)],
    };

    private string Output => $"{_market.Root}/data";

    public async Task InitializeAsync()
    {
        await _market.WriteAsync("2025-10-30T01:00:00Z", [.. Enumerable.Repeat(100m, 35), .. Enumerable.Repeat(62m, 37)]);
        await WriteEntryAsync("loan", "2025-10-31T01:00:00Z", "2025-11-01T00:00:00Z", 4, "\"guard\": true, \"size\": 20", "\"guard\": false, \"size\": 20");
        await WriteEntryAsync("payroll", "2025-10-30T01:00:00Z", "2025-11-02T00:00:00Z", 24, "\"size\": 6", "\"size\": 9");
        await WriteAsync("loan/tables/loans.csv", """
            coin,opened,setting,liquidated_at,below_zero_at,ending_balance,orders,short_cuts,coin_sales,refused,funding,charges,max_drawdown_percent,open_at_end,failure
            BTC,2025-09,guard,2025-10-31T14:00:00Z,2025-10-31T14:00:00Z,-5.25,3,0,0,0,0.00,0.00,100.53,,
            BTC,2025-09,none,2025-10-10T22:00:00Z,,12.49,2,0,0,0,0.00,0.00,98.75,,
            BTC,2025-10,guard,,,606.79,6,1,1,0,0.90,-10.00,39.32,,
            BTC,2025-10,none,2025-10-31T12:00:00Z,,236.76,2,0,0,0,0.00,0.00,76.32,,

            """);
        await WriteAsync("loan/tables/no-loan.csv", """
            coin,opened,setting,liquidated_at,below_zero_at,ending_balance,orders,short_cuts,coin_sales,refused,funding,charges,max_drawdown_percent,open_at_end,failure
            BTC,2025-09,guard,,,540.26,2,0,0,0,0.00,0.00,60.57,,
            BTC,2025-09,none,,,540.26,2,0,0,0,0.00,0.00,60.57,,
            BTC,2025-10,guard,,,619.38,2,0,0,0,0.00,0.00,38.06,,
            BTC,2025-10,none,,,619.38,2,0,0,0,0.00,0.00,38.06,,
            ETH,2025-10,guard,,,750.12,2,0,0,0,0.00,0.00,29.41,,
            ETH,2025-10,none,,,750.12,2,0,0,0,0.00,0.00,29.41,,

            """);
    }

    public Task DisposeAsync()
    {
        _market.Dispose();
        return Task.CompletedTask;
    }

    [Fact]
    public async Task Loan_numbers_follow_the_run_and_the_tables()
    {
        await PageData.WriteAsync(_market.Root, Output);

        // At 01:00 20 coins are held and 1,002 is owed, so the lender sells at 1,002 / 0.8 / 20 = 62.63. The short of 10 at 02:00 and one
        // back at 03:00 do not move that; the coin sold at 04:00 does. The unguarded loan is sold at 62, for 1,240 less its fee of 1.24.
        // The check before the hour in which a guarded loan was sold is the one of 12:00, at 62: a moment at 50 is 19.4% lower.
        Assert.Equal(
            """
            {"start":"2025-10-31T01:00:00Z","end":"2025-11-01T00:00:00Z",
            "price":[100,100,100,62,62,62,62],
            "floor":[63,59,59,37,37,37,null],
            "short":[0,9,9,9,9,9,0],
            "money":[998,997,997,618,618,618,607],
            "without":{"soldAt":"2025-10-31T12:00:00Z","left":236.76,"floor":[63,63,63],"money":[998,998,998]},
            "orders":["2025-10-31T01:00:00Z","2025-10-31T02:00:00Z","2025-10-31T03:00:00Z","2025-10-31T04:00:00Z","2025-11-01T00:00:00Z","2025-11-01T00:00:00Z"],
            "left":606.79,"fees":4.11,"interest":10,"funding":0.9,"drawdownPercent":39.32,
            "loans":[["BTC","2025-09","2025-10-10T22:00:00Z",12,"2025-10-31T14:00:00Z",-5],["BTC","2025-10","2025-10-31T12:00:00Z",237,"",607]],
            "noLoan":[540,619],
            "october":{"at":"2025-10-31T12:00:00Z","falls":[["BTC",19.4]]}}
            """.ReplaceLineEndings("") + "\n",
            await File.ReadAllTextAsync($"{Output}/loan.json"));
    }

    [Fact]
    public async Task Payroll_numbers_follow_the_run()
    {
        await PageData.WriteAsync(_market.Root, Output);

        Assert.Equal(
            """
            {"start":"2025-10-30T01:00:00Z","end":"2025-11-02T00:00:00Z","wage":10,
            "money":[999,999,761,761],
            "without":[999,999,647,647],
            "dollars":[1000,1000,876,876],
            "paydays":["2025-11-01T00:00:00Z"],
            "left":761.03,"leftWithout":646.54}
            """.ReplaceLineEndings("") + "\n",
            await File.ReadAllTextAsync($"{Output}/payroll.json"));
    }

    /// <summary>The second picture shows another year. Its three runs stand next to each other in compare; here two of them have changed places.</summary>
    [Fact]
    public void Payroll_numbers_of_another_year_come_from_its_own_runs()
    {
        string entry = $"{_market.Root}/payroll", compare = $"{entry}/compare";
        foreach ((string from, string to) in new[]
        {
            ($"{entry}/backtest.json", "btc-2023/backtest.json"), ($"{entry}/result.json", "btc-2023/result.json"),
            ($"{compare}/btc-wages-in-dollars/result.json", "btc-2023-no-guard/result.json"), ($"{compare}/btc-no-guard/result.json", "btc-2023-wages-in-dollars/result.json"),
        })
        {
            Directory.CreateDirectory(Path.GetDirectoryName($"{compare}/{to}")!);
            File.Move(from, $"{compare}/{to}");
        }

        Assert.Equal(
            """
            {"start":"2025-10-30T01:00:00Z","end":"2025-11-02T00:00:00Z","wage":10,
            "money":[999,999,761,761],
            "without":[1000,1000,876,876],
            "dollars":[999,999,647,647],
            "paydays":["2025-11-01T00:00:00Z"],
            "left":761.03,"leftWithout":875.51}
            """.ReplaceLineEndings(""),
            PageData.Payroll(entry, "btc-2023").GetRawText());
    }

    [Fact]
    public async Task A_missing_archive_is_named_and_nothing_is_written()
    {
        Directory.Move(_market.Archive, $"{_market.Root}/elsewhere");

        UsageException error = await Assert.ThrowsAsync<UsageException>(() => PageData.WriteAsync(_market.Root, Output));

        Assert.StartsWith($"There is no archive {_market.Archive}.", error.Message, StringComparison.Ordinal);
        Assert.False(Directory.Exists(Output));
    }

    /// <summary>The config, and the results of the run with the guard and of those it is compared with, where an entry keeps them.</summary>
    private async Task WriteEntryAsync(string entry, string start, string end, int checkEveryHours, string with, string without)
    {
        bool isLoan = entry == "loan";
        string perp = $$"""
            { "catalogPath": "{{_market.Archive}}", "dataKind": "bars", "candleSeries": "{{SyntheticMarket.PerpBars}}" },
            { "catalogPath": "{{_market.Archive}}", "dataKind": "funding", "marketKey": "bx-market:v2/BINANCE/BTCUSDT-PERP" },
            """;
        string Config(string payload) => $$"""
            {
              "engine": { "runId": "page-test" },
              "venues": [
                {
                  "venue": "BINANCE", "omsType": "netting", "accountType": {{(isLoan ? "\"margin\", \"defaultLeverage\": 100" : "\"cash\"")}},
                  "startingBalances": ["1000 USDT"], "barExecution": "ohlcPath", "barVolumeShare": 0.10,
                  "modules": [ { "name": "floorkeeper.monthlyCharge", "parameters": { "amount": "10", "currency": "USDT", "months": "1", "onlyWhileOpen": "{{(isLoan ? "true" : "false")}}", "label": "page" } } ]
                }
              ],
              "data": [
                {{(isLoan ? perp : "")}}
                { "catalogPath": "{{_market.Archive}}", "dataKind": "bars", "candleSeries": "{{SyntheticMarket.SpotBars}}" }
              ],
              "strategies": [
                { "providerId": "bytex.importable", "name": "Floorkeeper.Tests.Tool.ScriptedStrategy", "payload": { "strategyId": "Scripted-001", {{payload}} } }
              ],
              "start": "{{start}}",
              "end": "{{end}}",
              "closePositionsAtEnd": true
            }
            """;

        using EngineRun engine = new();
        await WriteAsync($"{entry}/instruments.csv", """
            symbol,market,from,priceStep,sizeStep,marginInit,marginMaint,makerFee,takerFee
            BTCUSDT,spot,2025-09,0.01,0.00001,0.20,0.20,0.001,0.001
            BTCUSDT,perp,2025-09,0.01,0.001,0.01,0.01,0.0002,0.0005

            """);
        await WriteAsync($"{entry}/backtest.json", Config($"\"checkEveryHours\": {checkEveryHours}"));
        await WriteAsync($"{entry}/result.json", ReportWriter.ToJson(await engine.RunAsync(Config(with))));
        await WriteAsync($"{entry}/compare/btc-no-guard/result.json", ReportWriter.ToJson(await engine.RunAsync(Config(without))));
        if (!isLoan)
        {
            await WriteAsync($"{entry}/compare/btc-wages-in-dollars/result.json", ReportWriter.ToJson(await engine.RunAsync(Config("\"size\": 3"))));
        }

        Assert.Empty(engine.Errors);
    }

    private Task WriteAsync(string file, string text)
    {
        string path = $"{_market.Root}/{file}";
        Directory.CreateDirectory(Path.GetDirectoryName(path)!);
        return File.WriteAllTextAsync(path, text);
    }
}
