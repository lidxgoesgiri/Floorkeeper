using System.Globalization;
using System.Text.Json.Nodes;
using Floorkeeper.Strategies.Loan;
using Floorkeeper.Tests.Entry;
using Floorkeeper.Tool.Runs;

namespace Floorkeeper.Tests.Loan;

public sealed class LoanEntryTests
{
    /// <summary>The config states the interest as an amount, so nothing but this ties it to 6% a year on the opening debt.</summary>
    [Fact]
    public void Interest_matches_openings()
    {
        JsonNode[] venues = Venues();

        Assert.Equal(6, venues.Length);
        Assert.All(venues, venue =>
        {
            decimal own = Number(venue["startingBalances"]![0]!.GetValue<string>().Split(' ')[0]);
            decimal ltv = venue.Root["strategies"]![0]!["payload"]!["openingLtv"]!.GetValue<decimal>();
            decimal monthly = Number(venue["modules"]![0]!["parameters"]!["amount"]!.GetValue<string>());
            Assert.Equal(own * ltv / (1m - ltv) * 0.06m / 12m, monthly);
        });
    }

    /// <summary>The page names one leverage for all runs. It decides how much free margin a larger short needs.</summary>
    [Fact]
    public void Every_run_has_the_leverage_of_the_page() => Assert.All(Venues(), venue => Assert.Equal(10, venue["defaultLeverage"]!.GetValue<int>()));

    /// <summary>The first table: the money left and, in brackets, the maximum drawdown, for the loan without the guard, with it, and for no loan.</summary>
    [Theory]
    [InlineData("Bitcoin, 1 October 2025", "compare/btc-no-guard", ".", "BTC,2025-10")]
    [InlineData("Solana, 1 November 2022", "compare/sol-2022-no-guard", "compare/sol-2022", "SOL,2022-11")]
    [InlineData("Bitcoin, 1 December 2020", "compare/btc-2020-no-guard", "compare/btc-2020", "BTC,2020-12")]
    public void README_opens_with_what_the_runs_came_to(string loan, string without, string with, string month)
    {
        string[] noLoan = Rows("no-loan", $"{month},none,").Single();

        Assert.Contains(
            $"| {loan} | {Outcome(without)} | {Outcome(with)} | {Shown(Money(noLoan), Drawdown(noLoan))} |",
            File.ReadLines($"{Folder()}/README.md"));
    }

    /// <summary>What the summaries do not hold: how the guard did where the lender sold and where it did not, and the drawdown in the middle.</summary>
    [Fact]
    public void README_counts_the_bitcoin_loans()
    {
        string[][] guarded = [.. Rows("loans", "BTC,").Where(row => row[2] == "guard")], bare = [.. Rows("loans", "BTC,").Where(row => row[2] == "none")];
        (string[] With, string[] Without)[] sold = [.. guarded.Zip(bare).Where(loan => loan.Second[3].Length > 0)], kept = [.. guarded.Zip(bare).Where(loan => loan.Second[3].Length == 0)];
        int More((string[] With, string[] Without)[] loans) => loans.Count(loan => Money(loan.With) > Money(loan.Without));
        string Middle(IEnumerable<string[]> loans) => loans.Select(Drawdown).Order().ElementAt(bare.Length / 2).ToString("0.0", CultureInfo.InvariantCulture);
        string text = File.ReadAllText($"{Folder()}/README.md");

        Assert.Equal(guarded.Select(row => row[1]), bare.Select(row => row[1]));
        Assert.Contains($"In the {sold.Length} Bitcoin loans that the lender sold, the guard left more money in {More(sold)}. In the other {kept.Length} it left more in {More(kept)}.", text, StringComparison.Ordinal);
        Assert.Contains(
            $"The median of the maximum drawdown is {Middle(bare)}% without the guard, {Middle(guarded)}% with it, and {Middle(Rows("no-loan", "BTC,").Where(row => row[2] == "none"))}% with no loan.",
            text,
            StringComparison.Ordinal);
    }

    private static IEnumerable<string[]> Rows(string table, string start) =>
        File.ReadLines($"{Folder()}/tables/{table}.csv").Where(row => row.StartsWith(start, StringComparison.Ordinal)).Select(row => row.Split(','));

    private static decimal Money(string[] row) => Number(row[Array.IndexOf(RunTable.Header.Split(','), "ending_balance")]);

    private static decimal Drawdown(string[] row) => Number(row[Array.IndexOf(RunTable.Header.Split(','), "max_drawdown_percent")]);

    private static string Outcome(string run)
    {
        JsonNode result = JsonNode.Parse(File.ReadAllText($"{Folder()}/{run}/result.json"))!;
        JsonNode money = result["currencies"]![0]!;
        string shown = Shown(money["endingBalance"]!.GetValue<decimal>(), money["maxDrawdownPercent"]!.GetValue<decimal>());
        return result["liquidations"]!.AsArray() is [{ } sale, ..]
            ? string.Create(CultureInfo.InvariantCulture, $"{shown}, sold by the lender on {DateTime.UnixEpoch.AddTicks(sale["timestamp"]!.GetValue<long>() / 100):d MMMM yyyy}")
            : shown;
    }

    private static string Shown(decimal left, decimal drawdownPercent) => string.Create(CultureInfo.InvariantCulture, $"{left:N0} ({drawdownPercent:0}%)");

    private static JsonNode[] Venues() =>
        [.. EntryFiles.Configs().Where(json => json.Contains(typeof(LoanGuard).FullName!, StringComparison.Ordinal)).Select(json => JsonNode.Parse(json)!["venues"]![0]!)];

    /// <summary>The folder of the entry: the one with these tables.</summary>
    private static string Folder() => Directory.GetParent(Directory.GetFiles(EntryFiles.Root, "loans.csv", SearchOption.AllDirectories).Single())!.Parent!.FullName;

    private static decimal Number(string text) => decimal.Parse(text, CultureInfo.InvariantCulture);
}
