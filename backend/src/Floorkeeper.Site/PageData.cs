using System.Globalization;
using System.Text.Json;
using Bytex.Core.Model.Data;
using Bytex.Core.Model.Identifiers;
using Bytex.Core.Model.Primitives;
using Bytex.Data;
using Floorkeeper.Tool;
using Floorkeeper.Tool.Data;
using Floorkeeper.Tool.Runs;

namespace Floorkeeper.Site;

/// <summary>
/// The numbers the page draws, from the committed results of the entries and the prices they ran on, rounded to what the page shows.
/// </summary>
internal static class PageData
{
    public static async Task WriteAsync(string entries, string output)
    {
        object loan = await LoanAsync($"{entries}/loan");
        JsonElement payroll = Payroll($"{entries}/payroll");
        Directory.CreateDirectory(output);
        await File.WriteAllTextAsync($"{output}/loan.json", JsonSerializer.Serialize(loan) + "\n");
        await File.WriteAllTextAsync($"{output}/payroll.json", JsonSerializer.Serialize(payroll) + "\n");
    }

    private static async Task<object> LoanAsync(string entry)
    {
        (RunFile run, RunResult with, RunResult without) = Read(entry);
        long step = Step(run);
        UnixNanos[] checks = [.. Checks(run, step)];
        UnixNanos soldAt = without.Liquidations[0].Timestamp;
        UnixNanos[] untilSold = [.. checks.TakeWhile(at => at < soldAt)];
        MarketKey spot = run.Feeds.First(feed => !feed.IsPerp).Market;
        MarketKey perp = run.Feeds.First(feed => feed.IsPerp).Market;
        // The lender sells when the money left is worth less than the maintenance margin of the coin.
        decimal mayBeOwed = 1m - InstrumentSheet.Read(run.InstrumentFile).First(row => row.Symbol == run.Symbol && !row.IsPerp).MarginMaint;
        IReadOnlyList<Bar> bars = await SpotBarsAsync(run.Archive, run.Symbol, run.Start, run.End);
        decimal Price(UnixNanos at) => bars.Last(bar => bar.EventTime <= at).Close.Value;
        double? Floor(RunResult result, UnixNanos at) =>
            result.Held(spot, at) is > 0m and decimal coin ? Round(((coin * Price(at)) - result.Money(at)) / mayBeOwed / coin) : null;

        IReadOnlyList<string[]> table = CsvFile.Read($"{entry}/tables/loans.csv", RunTable.Header(run.IsCash));
        return new
        {
            start = run.Start.ToDateTimeUtc(),
            end = run.End.ToDateTimeUtc(),
            price = checks.Select(at => Round(Price(at))),
            floor = checks.Select(at => Floor(with, at)),
            @short = checks.Select(at => Round(-with.Held(perp, at), 3)),
            money = checks.Select(at => Round(with.Money(at))),
            without = new
            {
                soldAt = soldAt.ToDateTimeUtc(),
                left = Round(without.Totals.EndingBalance, 2),
                floor = untilSold.Select(at => Floor(without, at)),
                money = untilSold.Select(at => Round(without.Money(at))),
            },
            orders = with.Orders.Select(order => order.CreatedTime.ToDateTimeUtc()),
            left = Round(with.Totals.EndingBalance, 2),
            fees = Round(with.Totals.TotalCommissions, 2),
            interest = Round(-with.ModuleCharges.Sum(charge => charge.Amount), 2),
            funding = Round(with.Funding.Sum(payment => payment.Amount), 2),
            drawdownPercent = Round(with.Totals.MaxDrawdownPercent, 2),
            loans = table.GroupBy(row => (Coin: row[0], Opened: row[1])).Select(loan =>
            {
                string[] bare = loan.Single(row => row[2] == "none"), guarded = loan.Single(row => row[2] == "guard");
                return new object[] { loan.Key.Coin, loan.Key.Opened, bare[3], Dollars(bare[5]), guarded[3], Dollars(guarded[5]) };
            }),
            noLoan = CsvFile.Read($"{entry}/tables/no-loan.csv", RunTable.Header(run.IsCash)).Where(row => $"{row[0]}USDT" == run.Symbol && row[2] == "guard").Select(row => Dollars(row[5])),
            october = await OctoberAsync(run, table, step),
        };
    }

    /// <summary>One treasury under three plans: the submitted run, or the run of <c>compare</c> with this name, and the two it is compared with.</summary>
    public static JsonElement Payroll(string entry, string? name = null)
    {
        (RunFile run, RunResult with, RunResult without) = Read(entry, name);
        RunResult dollars = RunResult.Read($"{entry}/compare/{name ?? Coin(run)}-wages-in-dollars/result.json");
        UnixNanos[] days = [.. Checks(run, Step(run))];
        return JsonSerializer.SerializeToElement(new
        {
            start = run.Start.ToDateTimeUtc(),
            end = run.End.ToDateTimeUtc(),
            wage = Round(-with.ModuleCharges[0].Amount, 2),
            money = days.Select(at => Round(with.Money(at))),
            without = days.Select(at => Round(without.Money(at))),
            dollars = days.Select(at => Round(dollars.Money(at))),
            paydays = with.ModuleCharges.Select(charge => charge.Timestamp.ToDateTimeUtc()),
            left = Round(with.Totals.EndingBalance, 2),
            leftWithout = Round(without.Totals.EndingBalance, 2),
        });
    }

    /// <summary>
    /// How far every coin of the table fell between two checks, at the worst moment for guarded loans: from the last check before the
    /// hour in which most of them were sold to the lowest price until the next check.
    /// </summary>
    private static async Task<object> OctoberAsync(RunFile run, IReadOnlyList<string[]> table, long step)
    {
        string hour = table.Where(row => row[2] == "guard" && row[3] != "").CountBy(row => row[3]).MaxBy(sold => sold.Value).Key;
        UnixNanos check = UnixNanos.Parse(hour).AddNanos(-UnixNanos.NanosPerHour).FloorTo(step);
        List<(string Coin, double Percent)> falls = [];
        foreach (string coin in table.Select(row => row[0]).Distinct())
        {
            string symbol = $"{coin}USDT";
            IReadOnlyList<Bar> bars = await SpotBarsAsync($"{run.Archive[..run.Archive.LastIndexOf('/')]}/table-{symbol}", symbol, check, check.AddNanos(step));
            decimal before = bars.Single(bar => bar.EventTime == check).Close.Value;
            decimal lowest = bars.Where(bar => bar.EventTime > check).Min(bar => bar.Low.Value);
            falls.Add((coin, Round((1m - (lowest / before)) * 100m, 1)));
        }

        return new { at = check.ToDateTimeUtc(), falls = falls.OrderBy(fall => fall.Percent).Select(fall => new object[] { fall.Coin, fall.Percent }) };
    }

    private static (RunFile Run, RunResult With, RunResult Without) Read(string entry, string? name = null)
    {
        string folder = name is null ? entry : $"{entry}/compare/{name}";
        RunFile run = RunFile.Read($"{folder}/backtest.json");
        return (run, RunResult.Read($"{folder}/result.json"), RunResult.Read($"{entry}/compare/{name ?? Coin(run)}-no-guard/result.json"));
    }

    private static string Coin(RunFile run) => run.Symbol[..^"USDT".Length].ToLowerInvariant();

    private static long Step(RunFile run) => run.Config.Strategies[0].Payload.GetProperty("checkEveryHours").GetInt64() * UnixNanos.NanosPerHour;

    /// <summary>When the strategy looks: at the first price, and from then on at every step counted from midnight.</summary>
    private static IEnumerable<UnixNanos> Checks(RunFile run, long step)
    {
        yield return run.Start;
        for (UnixNanos at = run.Start.FloorTo(step).AddNanos(step); at <= run.End; at = at.AddNanos(step))
        {
            yield return at;
        }
    }

    private static Task<IReadOnlyList<Bar>> SpotBarsAsync(string archive, string symbol, UnixNanos start, UnixNanos end) =>
        Directory.Exists(archive)
            ? new MarketArchive(archive).BarsAsync(CandleSeries.Parse($"bx-candle:v2/BINANCE/{symbol}/hour/1/last/provider"), start, end)
            : throw new UsageException($"There is no archive {archive}. The data command of Floorkeeper.Tool makes it.");

    private static double Dollars(string amount) => Round(decimal.Parse(amount, CultureInfo.InvariantCulture));

    /// <summary>A double, because a decimal keeps its trailing zeros in JSON. Adding zero turns -0 into 0.</summary>
    private static double Round(decimal value, int digits = 0) => (double)Math.Round(value, digits) + 0d;
}
