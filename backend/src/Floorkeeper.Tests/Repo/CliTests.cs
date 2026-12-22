using System.Text.Json;
using Floorkeeper.Tool;

namespace Floorkeeper.Tests.Repo;

/// <summary>The plugin as the released command line sees it. These tests need the local tool, so they stay in this repository.</summary>
public sealed class CliTests : IClassFixture<PluginFolder>
{
    private readonly PluginFolder _plugin;

    public CliTests(PluginFolder plugin) => _plugin = plugin;

    [Fact]
    public void Plugin_folder_holds_one_assembly() =>
        Assert.Equal(["Floorkeeper.Strategies.dll"], Directory.GetFiles(_plugin.Path, "*.dll").Select(Path.GetFileName));

    [Fact]
    public async Task Cli_loads_strategy_and_module()
    {
        using SyntheticMarket market = new();
        await market.WriteAsync("2025-01-31T23:00:00Z", 100m, 100m, 100m);

        await RunAsync(market, market.Reports);

        using JsonDocument result = JsonDocument.Parse(await File.ReadAllTextAsync($"{market.Reports}/cli-check/result.json"));
        JsonElement charge = Assert.Single(result.RootElement.GetProperty("moduleCharges").EnumerateArray());
        Assert.Equal("floorkeeper.monthlyCharge", charge.GetProperty("module").GetString());
        Assert.Equal(1_738_368_000_000_000_000, charge.GetProperty("timestamp").GetInt64()); // 2025-02-01T00:00:00Z
        Assert.Equal(-50m, charge.GetProperty("amount").GetDecimal());
        Assert.Equal("USDT", charge.GetProperty("currency").GetString());
        Assert.Equal("interest 2025-02", charge.GetProperty("reason").GetString());
    }

    [Fact]
    public async Task Same_run_twice_matches()
    {
        using SyntheticMarket market = new();
        await market.WriteAsync("2025-01-31T20:00:00Z", 100m, 100m, 90m, 80m, 85m, 95m, 70m);
        using StringWriter output = new();

        await Task.WhenAll(RunAsync(market, $"{market.Reports}/1"), RunAsync(market, $"{market.Reports}/2"));
        int code = await new CommandLine { Out = output }.RunAsync(
            ["verify", "--expected", $"{market.Reports}/1/cli-check/result.json", "--actual", $"{market.Reports}/2/cli-check/result.json"]);

        Assert.Equal((0, "match"), (code, output.ToString().Trim()));
    }

    private async Task RunAsync(SyntheticMarket market, string reports)
    {
        string config = $"{reports}/backtest.json";
        Directory.CreateDirectory(reports);
        await File.WriteAllTextAsync(config, $$"""
            {
              "engine": {
                "runId": "cli-check",
                "tradingRuntime": { "moduleHostId": "BACKTESTER-001", "environment": "backtest", "loadState": false, "saveState": false }
              },
              "venues": [
                {
                  "venue": "BINANCE", "omsType": "netting", "accountType": "margin", "startingBalances": ["10000 USDT"], "defaultLeverage": 100,
                  "modules": [
                    {
                      "name": "floorkeeper.monthlyCharge",
                      "parameters": { "amount": "50", "currency": "USDT", "months": "12", "onlyWhileOpen": "false", "label": "interest" }
                    }
                  ]
                }
              ],
              "data": [
                { "catalogPath": "{{market.Archive}}", "dataKind": "bars", "candleSeries": "{{SyntheticMarket.PerpBars}}" },
                { "catalogPath": "{{market.Archive}}", "dataKind": "bars", "candleSeries": "{{SyntheticMarket.SpotBars}}" }
              ],
              "strategies": [
                {
                  "providerId": "bytex.importable", "name": "Floorkeeper.Strategies.Loan.LoanGuard",
                  "payload": { "strategyId": "LoanGuard-001", "spotBars": "{{SyntheticMarket.SpotBars}}", "perpBars": "{{SyntheticMarket.PerpBars}}" }
                }
              ]
            }
            """);

        await DotnetCommand.RunAsync("bytex", "--plugins", _plugin.Path, "backtest", "--config", config, "--output", reports);
    }
}
