using System.Globalization;
using Bytex.Backtest;
using Bytex.Core.Model;
using Bytex.Core.Model.Primitives;

namespace Floorkeeper.Tests.Payroll;

/// <summary>
/// The treasury in the Engine, on made-up prices: 25,000 for two paydays of 10,000, on 1 November and 1 December. The expected
/// orders and balances were worked out from the rule, apart from this code.
/// </summary>
public sealed class PayrollGuardTests
{
    [Fact]
    public async Task A_fall_of_45_percent_between_two_checks_leaves_every_wage_paid()
    {
        using SyntheticMarket market = new();
        await FallOnTheSecondDayAsync(market);

        BacktestResult result = await RunAsync(Config(market));

        Assert.Equal(["30 22:00 buy 0.2475", "30 23:00 sell 0.15681", "01 00:00 sell 0.06634", "29 00:00 sell 0.01211", "02 01:00 sell 0.01224"], Orders(result));
        AssertCashBeforeEveryPayday(result, hours: 24, atLeast: 10_200m);
        Assert.Equal(873.53105m, Balance(result));
    }

    [Fact]
    public async Task Without_the_guard_the_same_fall_leaves_a_wage_unpaid()
    {
        using SyntheticMarket market = new();
        await FallOnTheSecondDayAsync(market);

        BacktestResult result = await RunAsync(Config(market, guard: false));

        Assert.Equal(["30 22:00 buy 0.2475", "30 23:00 sell 0.09995", "29 00:00 sell 0.14755"], Orders(result));
        Assert.Equal(2, result.ModuleCharges.Count);
        Assert.Equal(-1_682.61025m, Balance(result));
        Assert.Equal(UnixNanos.Parse("2025-12-01T00:00:00Z"), Assert.Single(result.EquityCurves).Value.First(point => point.Equity < 0m).Timestamp);
    }

    [Fact]
    public async Task A_fall_on_the_first_day_finds_the_wages_already_safe()
    {
        // Bought at 01:00 and checked at 02:00, before the fall of 05:00. A first check at midnight would come too late.
        using SyntheticMarket market = new();
        await market.WriteAsync("2025-10-30T01:00:00Z", [.. Hours(4, 100_000m), .. Hours(764, 55_000m)]);

        BacktestResult result = await RunAsync(Config(market));

        Assert.Equal(["30 01:00 buy 0.2475", "30 02:00 sell 0.15681", "31 00:00 sell 0.07362", "29 00:00 sell 0.00482", "01 00:00 sell 0.01225"], Orders(result));
        AssertCashBeforeEveryPayday(result, hours: 24, atLeast: 10_200m);
        Assert.Equal(873.53105m, Balance(result));
    }

    [Fact]
    public async Task A_rise_buys_coin_back_and_the_wages_are_still_raised_two_days_ahead()
    {
        // The run goes on for a day after the last payday, and nothing is traded in it.
        using SyntheticMarket market = new();
        await market.WriteAsync("2025-10-28T22:00:00Z", [.. Hours(2, 100_000m), .. Hours(818, 250_000m)]);

        BacktestResult result = await RunAsync(Config(market));

        Assert.Equal(
            ["28 22:00 buy 0.2475", "28 23:00 sell 0.15681", "29 00:00 buy 0.05432", "30 00:00 sell 0.03168", "29 00:00 sell 0.04005", "02 01:00 sell 0.07328"],
            Orders(result));
        AssertCashBeforeEveryPayday(result, hours: 24, atLeast: 10_200m);
        Assert.Equal(18_513.2365m, Balance(result));
    }

    [Fact]
    public async Task Sales_that_fill_low_leave_every_wage_covered_and_no_debt_for_a_price_near_zero()
    {
        // The wage is raised two days ahead and fills 5% below the close. The check of the next day makes up for it, 5% too low again.
        // Had the payday left the cash below zero, the account would owe money, and the Engine would call it in at the next low.
        // LINK fell to 0.0001 for a moment on 12 March 2020.
        using SyntheticMarket market = new() { Dips = [("2025-10-30T00:00:00Z", 225_000m), ("2025-10-31T00:00:00Z", 225_000m), ("2025-11-10T05:00:00Z", 0.01m)] };
        await market.WriteAsync("2025-10-28T22:00:00Z", [.. Hours(2, 100_000m), .. Hours(818, 250_000m)]);

        BacktestResult result = await RunAsync(Config(market));

        AssertCashBeforeEveryPayday(result, hours: 1, atLeast: 10_000m);
        Assert.Empty(result.Liquidations);
        Assert.Equal(18_098.276875m, Balance(result));
    }

    [Fact]
    public async Task No_check_while_an_order_is_still_filling()
    {
        // 0.01 BTC fits in a bar, so the opening order ends in the 25th, past midnight. The first check comes with that bar.
        using SyntheticMarket market = new() { Volume = 0.1m };
        await market.WriteAsync("2025-10-28T22:00:00Z", Hours(30, 99_990m));

        BacktestResult result = await RunAsync(Config(market, closeAtEnd: false));

        Assert.Equal(["28 22:00 buy 0.24752", "29 22:00 sell 0.15682"], Orders(result));
    }

    [Fact]
    public async Task A_restart_changes_nothing()
    {
        // The 23 hours between two restarts move through the day and through the month, across both paydays. The second restart is after
        // the fall and before the next check: a strategy that forgot the last check would sell at once.
        using SyntheticMarket market = new();
        await FallOnTheSecondDayAsync(market);
        string config = Config(market, closeAtEnd: false);
        List<string> orders = Orders(await RunAsync(config));

        Assert.Equal(4, orders.Count);
        await Assert.AllAsync(Enumerable.Range(0, 33), async time => Assert.Equal(orders, Orders(await RestartAsync(config, afterHours: 23 * time))));
    }

    [Fact]
    public async Task A_restart_that_lost_the_state_finds_the_coin_and_does_not_buy_it_again()
    {
        using SyntheticMarket market = new();
        await FallOnTheSecondDayAsync(market);

        BacktestResult result = await RestartAsync(Config(market, closeAtEnd: false), afterHours: 0, keepState: false);

        Assert.Equal("30 22:00 buy 0.2475", Assert.Single(Orders(result), order => order.Contains("buy", StringComparison.Ordinal)));
    }

    [Fact]
    public async Task A_perpetual_market_stops_the_run()
    {
        using SyntheticMarket market = new();
        await market.WriteAsync("2025-10-28T22:00:00Z", Hours(3, 100_000m));
        using EngineRun engine = new();

        BacktestResult result = await engine.RunAsync(Config(market).Replace(SyntheticMarket.SpotBars, SyntheticMarket.PerpBars, StringComparison.Ordinal));

        Assert.Equal(["PayrollGuard-001"], result.FaultedStrategies);
        Assert.Contains(engine.Errors, error => error.Contains("'bars'", StringComparison.Ordinal));
    }

    /// <summary>The price falls at 01:00 on 31 October, an hour after a check. The bars go on to 2 December, 01:00.</summary>
    private static Task FallOnTheSecondDayAsync(SyntheticMarket market) =>
        market.WriteAsync("2025-10-30T22:00:00Z", [.. Hours(3, 100_000m), .. Hours(769, 55_000m)]);

    private static decimal[] Hours(int count, decimal price) => [.. Enumerable.Repeat(price, count)];

    private static string Config(SyntheticMarket market, bool guard = true, bool closeAtEnd = true) => $$"""
        {
          "engine": {
            "runId": "payroll-test",
            "tradingRuntime": { "moduleHostId": "BACKTESTER-001", "environment": "backtest", "loadState": false, "saveState": false }
          },
          "venues": [
            {
              "venue": "BINANCE", "omsType": "netting", "accountType": "margin",
              "startingBalances": ["25000 USDT"], "defaultLeverage": 100, "barExecution": "ohlcPath", "barVolumeShare": 0.10,
              "modules": [
                {
                  "name": "floorkeeper.monthlyCharge",
                  "parameters": { "amount": "10000", "currency": "USDT", "months": "2", "onlyWhileOpen": "false", "label": "wage" }
                }
              ]
            }
          ],
          "data": [
            { "catalogPath": "{{market.Archive}}", "dataKind": "bars", "candleSeries": "{{SyntheticMarket.SpotBars}}" }
          ],
          "strategies": [
            {
              "providerId": "bytex.importable", "name": "Floorkeeper.Strategies.Payroll.PayrollGuard",
              "payload": {
                "strategyId": "PayrollGuard-001", "guard": {{(guard ? "true" : "false")}},
                "bars": "{{SyntheticMarket.SpotBars}}", "wage": 10000, "months": 2
              }
            }
          ],
          "closePositionsAtEnd": {{(closeAtEnd ? "true" : "false")}}
        }
        """;

    private static async Task<BacktestResult> RunAsync(string config)
    {
        using EngineRun engine = new();
        BacktestResult result = await engine.RunAsync(config);
        Assert.Empty(engine.Errors);
        Assert.Empty(result.FaultedStrategies);
        return result;
    }

    private static async Task<BacktestResult> RestartAsync(string config, int afterHours, bool keepState = true)
    {
        using EngineRun engine = new();
        BacktestResult result = await engine.RunWithRestartAsync(config, UnixNanos.Parse("2025-10-30T22:00:00Z").Add(TimeSpan.FromHours(afterHours)), keepState);
        Assert.Empty(engine.Errors);
        return result;
    }

    /// <summary>Adds up the trades, so the check does not rest on the numbers the strategy saw.</summary>
    private static void AssertCashBeforeEveryPayday(BacktestResult result, int hours, decimal atLeast)
    {
        Assert.Equal(2, result.ModuleCharges.Count);
        Assert.All(result.ModuleCharges, payday =>
        {
            UnixNanos before = payday.Timestamp.Subtract(TimeSpan.FromHours(hours));
            decimal traded = result.Fills
                .Where(fill => fill.EventTime <= before)
                .Sum(fill => ((fill.Side == OrderSide.Buy ? -1m : 1m) * fill.LastQty.Value * fill.LastPx.Value) - fill.Commission.Amount);
            decimal paid = result.ModuleCharges.Where(charge => charge.Timestamp < payday.Timestamp).Sum(charge => charge.Amount);
            Assert.InRange(25_000m + traded + paid, atLeast, decimal.MaxValue);
        });
    }

    private static List<string> Orders(BacktestResult result) => [.. result.Orders.Select(order => string.Create(
        CultureInfo.InvariantCulture,
        $"{order.CreatedTime.ToDateTimeOffset():dd HH:mm} {(order.Side == OrderSide.Buy ? "buy" : "sell")} {order.Quantity.Value:G29}"))];

    private static decimal Balance(BacktestResult result) => Assert.Single(result.Currencies).EndingBalance;
}
