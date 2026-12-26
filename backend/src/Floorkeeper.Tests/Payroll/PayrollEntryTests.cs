using System.Globalization;
using System.Text.Json.Nodes;
using Floorkeeper.Strategies.Payroll;
using Floorkeeper.Tests.Entry;
using Floorkeeper.Tool.Runs;
using static Floorkeeper.Tests.Entry.RunRows;

namespace Floorkeeper.Tests.Payroll;

public sealed class PayrollEntryTests
{
    /// <summary>The money at the start of every treasury.</summary>
    private const decimal _treasury = 150_000m;

    /// <summary>The strategy saves up for the wages, the venue takes them. Nothing but this ties the two settings together.</summary>
    [Fact]
    public void Wage_and_months_match_the_module()
    {
        string[] payrolls = [.. EntryFiles.Configs().Where(json => json.Contains(typeof(PayrollGuard).FullName!, StringComparison.Ordinal))];

        Assert.Equal(3, payrolls.Length);
        Assert.All(payrolls, json =>
        {
            JsonNode run = JsonNode.Parse(json)!;
            JsonNode saved = run["strategies"]![0]!["payload"]!;
            JsonNode taken = run["venues"]![0]!["modules"]![0]!["parameters"]!;
            Assert.Equal(Number(taken["amount"]!.GetValue<string>()), saved["wage"]!.GetValue<decimal>());
            Assert.Equal(Number(taken["months"]!.GetValue<string>()), saved["months"]!.GetValue<int>());
        });
    }

    /// <summary>payrolls-125.csv holds treasuries of 1.25 times their wages, and the page shows that number next to the file.</summary>
    [Theory]
    [InlineData("payrolls-125", "1.25")]
    [InlineData("payrolls-150", "1.50")]
    [InlineData("payrolls-200", "2.00")]
    [InlineData("test-payrolls-125", "1.25")]
    public void Tables_are_named_after_the_money_in_them(string name, string treasury)
    {
        decimal money = RunFile.Read($"{Folder()}/backtest.json").StartingBalance;
        int charges = Array.IndexOf(RunTable.Header(isCash: true).Split(','), "charges");

        Assert.All(File.ReadLines($"{Folder()}/tables/{name}.csv").Skip(1), row => Assert.Equal(treasury, Ratio(money, -Number(row.Split(',')[charges]))));
        string[] shown = [.. File.ReadLines($"{Folder()}/STUDY.md")
            .Where(line => line.EndsWith($"`tables/{name}-summary.csv` |", StringComparison.Ordinal) && !line.Contains('%', StringComparison.Ordinal))];
        Assert.NotEmpty(shown);
        Assert.All(shown, row => Assert.Equal($"{treasury} times the wages", row.Split('|')[2].Trim()));
    }

    /// <summary>One treasury for every year, with the money left and, in brackets, the drawdown without the wages.</summary>
    [Fact]
    public void STUDY_shows_every_October()
    {
        Treasury[] octobers = [.. EtherTreasuries().Where(treasury => treasury.Opened.EndsWith("-10", StringComparison.Ordinal))];
        string[] page = File.ReadAllLines($"{Folder()}/STUDY.md");

        Assert.Equal(6, octobers.Length);
        Assert.All(octobers, treasury => Assert.Contains(
            $"| 1 October {treasury.Opened[..4]} | {Text(treasury.Growth)} | {Shown(treasury.Without)} | {Shown(treasury.With)} | {Shown(treasury.Dollars)} |",
            page));
    }

    /// <summary>All ether treasuries, by what ether did in their year.</summary>
    [Fact]
    public void README_shows_all_ether_treasuries()
    {
        Treasury[] all = EtherTreasuries();
        void Row(string what, Func<Treasury, bool> isCounted, Func<string[][], string> figure) => AssertPageHasRow("README.md", what, [.. all.Where(isCounted)], figure);

        Row("Ran out of money before all wages were paid", _ => true, rows => rows.Count(IsShort).ToString(CultureInfo.InvariantCulture));
        Row("Median when ether rose by half or more ({0})", IsUpByHalf, MedianLeft);
        Row("Median when it rose by less ({0})", IsUpByLess, MedianLeft);
        Row("Median when it fell ({0})", IsDown, MedianLeft);
        Row("Median of all {0}", _ => true, MedianLeft);
        Row("Mean", _ => true, rows => Text(rows.Average(Share)));
        Row("The worst tenth left at most", _ => true, rows => Text(WorstTenth([.. rows.Select(Share)])));
        Row("Median drawdown, wages not counted as a loss", _ => true, rows => Percent(Middle(rows.Select(DrawdownWithoutWages))));
        Row("Deepest drawdown, wages not counted as a loss", _ => true, rows => Percent(rows.Max(DrawdownWithoutWages)));
    }

    /// <summary>What the medians do not say: in how many treasuries one way left more money than another.</summary>
    [Fact]
    public void README_counts_the_ether_treasuries()
    {
        Treasury[] all = EtherTreasuries();
        Treasury[] rose = [.. all.Where(IsUpByHalf)], fell = [.. all.Where(IsDown)], others = [.. all.Except(rose)];

        AssertPageSays(
            "README.md",
            $"In {rose.Length} of the {all.Length} treasuries below it rose by half or more within the year, and in {rose.Count(BeatsDollars)} of these the guard left more than that plan did: "
            + $"{MedianLeft([.. rose.Select(treasury => treasury.With)])} of the starting money at the median, against {MedianLeft([.. rose.Select(treasury => treasury.Dollars)])}. "
            + $"In the other {others.Length} dollars on day one left more {others.Count(treasury => Money(treasury.Dollars) > Money(treasury.With))} times.");

        static bool IsSecond(Treasury treasury) => Money(treasury.With) > Math.Min(Money(treasury.Without), Money(treasury.Dollars));
        AssertPageSays(
            "README.md",
            $"When ether rose by half or more, it left less than no guard in {All(rose.Count(treasury => Money(treasury.With) < Money(treasury.Without)), rose)} treasuries. "
            + $"When ether fell, it left less than dollars on day one in {All(fell.Count(treasury => Money(treasury.With) < Money(treasury.Dollars)), fell)}. "
            + $"In none of the {all.Length} did it leave the most: it came second in {all.Count(IsSecond)} and last in {all.Count(treasury => !IsSecond(treasury))}.");
        Assert.DoesNotContain(all, treasury => Money(treasury.With) >= Math.Max(Money(treasury.Without), Money(treasury.Dollars)));

        decimal More(Treasury treasury) => Money(treasury.With) - Money(treasury.Dollars);
        Treasury[] early = [.. all.Where(treasury => string.CompareOrdinal(treasury.Opened, "2021") < 0)];
        Assert.InRange(early.Sum(More) / all.Sum(More), 0.95m, 1m);
        AssertPageSays("README.md", $"Nearly all of its lead over the dollars in the mean comes from the {early.Length} treasuries opened in that year.");
    }

    /// <summary>The years without a crash like the one of March 2020, which the setting was made for.</summary>
    [Fact]
    public void STUDY_says_how_the_guard_did_since_2023()
    {
        Treasury[] later = [.. EtherTreasuries().Where(treasury => string.CompareOrdinal(treasury.Opened, "2023") > 0)];

        Assert.DoesNotContain(later, treasury => IsShort(treasury.With));
        AssertPageSays(
            "STUDY.md",
            $"All {later.Length} ether treasuries opened since 2023 paid every wage with the guard, and {later.Count(treasury => IsShort(treasury.Without))} of them ran out of money without it. "
            + $"The guard left less than no guard in {later.Count(treasury => Money(treasury.With) < Money(treasury.Without))} of the {later.Length}, "
            + $"and less than dollars on day one in {later.Count(treasury => !BeatsDollars(treasury))}.");
    }

    /// <summary>The page is about ether, and says in one sentence each how the coins did that the settings were chosen on, and the others.</summary>
    [Fact]
    public void README_says_how_all_coins_did()
    {
        string[][] chosen = [.. Rows("payrolls-125", "guard").Values], test = [.. Rows("test-payrolls-125", "guard").Values];
        string[] least = chosen.MinBy(Money)!, held = [.. test.Where(IsShort).Select(row => row[0]).Distinct()];

        Assert.DoesNotContain(chosen, IsShort);
        AssertPageSays("README.md", $"all {chosen.Length} treasuries paid every wage. Some had little to spare: one in {least[0]} ended with {Money(least):0} USDT.");
        AssertPageSays(
            "README.md",
            $"It was tested on {TestCoins().Length} coins that its settings were not chosen on. Of the {test.Length} treasuries {Rows("test-payrolls-125", "none").Values.Count(IsShort)} ran out of money without it, and {test.Count(IsShort)} with it.");
        AssertPageSays("README.md", $"Both treasuries that ran out of money held {Assert.Single(held)},");
    }

    /// <summary>The coins of the test, and what came out for them.</summary>
    [Fact]
    public void STUDY_says_how_the_test_went()
    {
        string[][] sheet = [.. File.ReadLines($"{Folder()}/test-coins.csv").Skip(1).Select(row => row.Split(','))];
        Treasury[] all = Treasuries("test-payrolls-125", "test-wages-in-dollars", "test-no-wages");
        Treasury[] rose = [.. all.Where(IsUpByHalf)], fell = [.. all.Where(IsDown)];
        void Row(string what, Func<Treasury, bool> isCounted) => AssertPageHasRow("STUDY.md", what, [.. all.Where(isCounted)], MedianLeft);

        Assert.Equal(sheet.Select(row => row[0]), TestCoins().Select(coin => $"{coin}USDT"));
        Assert.Equal(sheet.Select(row => row[0]), all.Select(treasury => $"{treasury.With[0]}USDT").Distinct());
        Assert.Contains($"| {all.Length} treasuries in {sheet.Length} other coins | No guard | Guard | Dollars on day one |", File.ReadAllLines($"{Folder()}/STUDY.md"));
        Row("Median when the coin rose by half or more ({0})", IsUpByHalf);
        Row("Median when it rose by less ({0})", IsUpByLess);
        Row("Median when it fell ({0})", IsDown);
        AssertPageSays(
            "STUDY.md",
            $"When the coin rose by half or more, the guard left more than dollars on day one in {rose.Count(BeatsDollars)} of {rose.Length} treasuries. "
            + $"When it fell, the guard left less in {All(fell.Count(treasury => !BeatsDollars(treasury)), fell)}, and {fell.Count(treasury => IsShort(treasury.Without))} of these ran out of money without it.");

        // The coin was gone before the last payday: the last month with prices is not later than the eleventh after the first.
        Dictionary<string, string> last = sheet.Where(row => row[^1].Length > 0).ToDictionary(row => row[0], row => row[^1]);
        Treasury[] cut = [.. all.Where(treasury => last.TryGetValue($"{treasury.With[0]}USDT", out string? to) && string.CompareOrdinal(Later(treasury.Opened, 11), to) > 0)];
        Assert.DoesNotContain(cut, treasury => IsShort(treasury.With));
        AssertPageSays("STUDY.md", $"In {cut.Length} treasuries the coin left Binance before the year was over. None of them missed a wage with the guard, and {cut.Count(treasury => IsShort(treasury.Without))} did without it.");

        int openAtEnd = Array.IndexOf(RunTable.Header(isCash: true).Split(','), "open_at_end");
        AssertPageSays("STUDY.md", $"In {all.Count(treasury => treasury.With[openAtEnd] == "yes" || treasury.Without[openAtEnd] == "yes")} of the {all.Length} treasuries the coin that was left at the end, with the guard or without it,");
    }

    /// <summary>The Engine cannot close the largest treasuries, and they move every average they are in.</summary>
    [Fact]
    public void STUDY_says_how_much_of_the_money_is_in_a_few_treasuries()
    {
        string[][] rows = [.. File.ReadLines($"{Folder()}/tables/payrolls-125.csv").Skip(1).Select(row => row.Split(','))];
        int openAtEnd = Array.IndexOf(RunTable.Header(isCash: true).Split(','), "open_at_end");
        // Too large without the guard or with it: both runs of the treasury count, or the two shares would be about different treasuries.
        HashSet<(string Coin, string Opened)> large = [.. rows.Where(row => row[openAtEnd] == "yes").Select(row => (row[0], row[1]))];
        string InLarge(string setting) => $"{100m * rows.Where(row => row[2] == setting && large.Contains((row[0], row[1]))).Sum(Money) / rows.Where(row => row[2] == setting).Sum(Money):0}%";

        Assert.Contains(
            $"{large.Count} of the {rows.Length / 2} grew too large to be sold in an hour, and they hold {InLarge("none")} of all the money left without the guard and {InLarge("guard")} with it.",
            File.ReadAllText($"{Folder()}/STUDY.md"),
            StringComparison.Ordinal);
    }

    /// <summary>Nobody picked the coins of the test: they are the first of the ranking with no reason to be left out.</summary>
    [Fact]
    public void STUDY_tests_the_largest_coins_that_were_not_used_before()
    {
        string[][] pairs = [.. File.ReadLines($"{Folder()}/tables/volume-2020-01.csv").Skip(1).Select(row => row.Split(','))];
        string[] coins = [.. pairs.Where(pair => pair[3] is "" or "in the test").Take(20).Select(pair => pair[1][..^"USDT".Length])];

        Assert.Equal(pairs.OrderByDescending(pair => Number(pair[2])), pairs);
        Assert.Equal(coins, TestCoins());
        AssertPageSays("STUDY.md", $"ranks all {pairs.Length} pairs of that month. The 20 are {string.Join(", ", coins[..^1])} and {coins[^1]}.");
    }

    /// <summary>Added up from the trades, so the count does not rest on the balance the Engine reports.</summary>
    [Fact]
    public void README_counts_the_wages_the_cash_covered() => AssertPageSays(
        "README.md",
        $"Without the guard the treasury paid {Covered("compare/eth-no-guard/result.json")} wages in full, with it {Covered("result.json")}.");

    /// <summary>The same drawdown once more, from the report that the command line of the Engine wrote.</summary>
    [Theory]
    [InlineData("result.json", "payrolls-125", "guard")]
    [InlineData("compare/eth-no-guard/result.json", "payrolls-125", "none")]
    [InlineData("compare/eth-wages-in-dollars/result.json", "eth-wages-in-dollars", "guard")]
    public void The_drawdown_without_wages_follows_from_the_equity_curve(string file, string table, string setting)
    {
        JsonNode result = JsonNode.Parse(File.ReadAllText($"{Folder()}/{file}"))!;
        (long Time, decimal Amount)[] Points(JsonNode? list, string amount) => [.. list!.AsArray().Select(point => (point!["timestamp"]!.GetValue<long>(), point[amount]!.GetValue<decimal>()))];
        (long Time, decimal Amount)[] wages = Points(result["moduleCharges"], "amount");
        decimal[] worth = [.. Points(result["equityCurves"]!["USDT"], "equity").Select(point => point.Amount - wages.Where(wage => wage.Time <= point.Time).Sum(wage => wage.Amount))];
        decimal deepest = Enumerable.Range(0, worth.Length).Max(i => 1m - (worth[i] / worth.Take(i + 1).Append(_treasury).Max()));

        Assert.Equal(Text(deepest * 100m), Text(DrawdownWithoutWages(Rows(table, setting)[("ETH", "2025-10")])));
    }

    private static string Covered(string file)
    {
        JsonNode result = JsonNode.Parse(File.ReadAllText($"{Folder()}/{file}"))!;
        decimal cash = result["currencies"]![0]!["startingBalance"]!.GetValue<decimal>();
        JsonArray paydays = result["moduleCharges"]!.AsArray();
        int covered = paydays.Count(payday =>
        {
            long due = payday!["timestamp"]!.GetValue<long>();
            decimal traded = result["fills"]!.AsArray().Where(fill => fill!["eventTime"]!.GetValue<long>() < due).Sum(fill =>
                ((Field(fill, "side") == "buy" ? -1m : 1m) * Number(Field(fill, "lastQty")) * Number(Field(fill, "lastPx"))) - Number(Field(fill, "commission").Split(' ')[0]));
            decimal paid = paydays.Where(charge => charge!["timestamp"]!.GetValue<long>() <= due).Sum(charge => charge!["amount"]!.GetValue<decimal>());
            return cash + traded + paid >= 0m;
        });
        return $"{covered} of {paydays.Count}";
    }

    private static string Field(JsonNode? node, string field) => node![field]!.GetValue<string>();

    private static void AssertPageSays(string page, string sentence) => Assert.Contains(sentence, File.ReadAllText($"{Folder()}/{page}"), StringComparison.Ordinal);

    /// <summary>A row with the same figure for each of the three ways: without the guard, with it, and dollars on day one.</summary>
    private static void AssertPageHasRow(string page, string what, Treasury[] treasuries, Func<string[][], string> figure) => Assert.Contains(
        $"| {string.Format(CultureInfo.InvariantCulture, what, treasuries.Length)} | {figure([.. treasuries.Select(treasury => treasury.Without)])} | {figure([.. treasuries.Select(treasury => treasury.With)])} | {figure([.. treasuries.Select(treasury => treasury.Dollars)])} |",
        File.ReadAllLines($"{Folder()}/{page}"));

    private static Treasury[] EtherTreasuries() => Treasuries("payrolls-125", "eth-wages-in-dollars", "eth-no-wages");

    /// <summary>The treasuries that all three tables have.</summary>
    private static Treasury[] Treasuries(string payrolls, string payrollsInDollars, string noWages)
    {
        Dictionary<(string, string), string[]> without = Rows(payrolls, "none"), with = Rows(payrolls, "guard"), dollars = Rows(payrollsInDollars, "guard");
        // Without wages to pay, the treasury grows as its coin does, less the fees.
        return [.. Rows(noWages, "none").Select(alone => new Treasury(alone.Key.Opened, Share(alone.Value), without[alone.Key], with[alone.Key], dollars[alone.Key]))];
    }

    private static Dictionary<(string Coin, string Opened), string[]> Rows(string table, string setting) =>
        File.ReadLines($"{Folder()}/tables/{table}.csv").Select(row => row.Split(',')).Where(row => row[2] == setting).ToDictionary(row => (row[0], row[1]));

    private static string[] TestCoins() =>
        [.. File.ReadLines($"{Folder()}/tables/volume-2020-01.csv").Select(row => row.Split(',')).Where(pair => pair[3] == "in the test").Select(pair => pair[1][..^"USDT".Length])];

    private static bool IsUpByHalf(Treasury treasury) => treasury.Growth >= 1.5m;

    private static bool IsUpByLess(Treasury treasury) => treasury.Growth is >= 1m and < 1.5m;

    private static bool IsDown(Treasury treasury) => treasury.Growth < 1m;

    private static bool BeatsDollars(Treasury treasury) => Money(treasury.With) > Money(treasury.Dollars);

    private static string MedianLeft(string[][] rows) => Text(Middle(rows.Select(Share)));

    private static string Percent(decimal value) => string.Create(CultureInfo.InvariantCulture, $"{value:0}%");

    private static string Later(string month, int months) =>
        DateOnly.ParseExact(month, "yyyy-MM", CultureInfo.InvariantCulture).AddMonths(months).ToString("yyyy-MM", CultureInfo.InvariantCulture);

    private static decimal Share(string[] row) => Money(row) / _treasury;

    private static bool IsShort(string[] row) => row[4].Length > 0;

    private static string All(int count, Treasury[] treasuries) => count == treasuries.Length ? $"all {count}" : $"{count} of {treasuries.Length}";

    /// <summary>Money below zero is what was missing for the wages.</summary>
    private static string Shown(string[] row) =>
        string.Create(CultureInfo.InvariantCulture, $"{Math.Abs(Money(row)):N0}{(Money(row) < 0m ? " short" : "")} ({DrawdownWithoutWages(row):0}%)");

    /// <summary>The folder of the entry: the one with these tables.</summary>
    private static string Folder() => Directory.GetParent(Directory.GetFiles(EntryFiles.Root, "payrolls-125.csv", SearchOption.AllDirectories).Single())!.Parent!.FullName;

    private static string Ratio(decimal money, decimal wages) => (money / wages).ToString("0.00", CultureInfo.InvariantCulture);

    /// <summary>The month it was opened in, what one dollar in its coin came to in the same year, and its row for each way to run it.</summary>
    private sealed record Treasury(string Opened, decimal Growth, string[] Without, string[] With, string[] Dollars);
}
