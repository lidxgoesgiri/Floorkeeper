using System.Globalization;
using System.Text.Json.Nodes;
using Floorkeeper.Strategies.Loan;
using Floorkeeper.Tests.Entry;
using Floorkeeper.Tool.Runs;

namespace Floorkeeper.Tests.Loan;

public sealed class LoanEntryTests
{
    /// <summary>Your own money at the start of every loan.</summary>
    private const decimal _own = 10_000m;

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

    /// <summary>The second table: every Bitcoin loan without the guard, with it, and with half of the coin sold instead.</summary>
    [Theory]
    [InlineData("Without the guard", "loans", "none")]
    [InlineData("With the guard", "loans", "guard")]
    [InlineData("No loan, half the coin sold", "no-loan", "none")]
    public void README_shows_all_bitcoin_loans_next_to_no_loan(string what, string table, string setting)
    {
        string[] group = Rows($"{table}-summary", $"BTC,{setting},").Single();
        string[][] loans = Bitcoin(table, setting);
        decimal[] drawdowns = [.. loans.Select(Drawdown).Order()];

        Assert.Equal(["71", "0"], [group[2], group[4]]);
        Assert.Contains(
            string.Create(
                CultureInfo.InvariantCulture,
                $"| {what} | {group[3]} | {group[5]} | {group[6]} | {group[7]} | {loans.Min(Money) / _own:0.00} | {drawdowns[loans.Length / 2]:0.0}% ({drawdowns[^1]:0.0}%) |"),
            File.ReadLines($"{Folder()}/README.md"));
    }

    /// <summary>What no summary holds: in how many loans one way left more money than another, and who the guard is for.</summary>
    [Fact]
    public void README_counts_the_bitcoin_loans()
    {
        (string[] With, string[] Without, string[] NoLoan)[] loans = [.. Bitcoin("loans", "guard").Zip(Bitcoin("loans", "none"), Bitcoin("no-loan", "none"))];
        Assert.All(loans, loan => Assert.Equal((loan.With[1], loan.With[1]), (loan.Without[1], loan.NoLoan[1])));
        // Without a loan the money is all in the coin, so it grows as the price does, less the fees.
        ILookup<bool, (string[] With, string[] Without, string[] NoLoan)> rose = loans.ToLookup(loan => Money(loan.NoLoan) >= 1.5m * _own);
        ILookup<bool, (string[] With, string[] Without, string[] NoLoan)> sold = loans.ToLookup(loan => loan.Without[3].Length > 0);
        int Guarded(bool didRise) => rose[didRise].Count(loan => Money(loan.With) > Money(loan.NoLoan));
        int Saved(bool wasSold) => sold[wasSold].Count(loan => Money(loan.With) > Money(loan.Without));
        string text = File.ReadAllText($"{Folder()}/README.md");

        Assert.Equal(0, Guarded(false));
        Assert.Contains(
            $"For {rose[true].Count()} of the {loans.Length} loans below it did, and in {Guarded(true)} of those the guarded loan left more than selling half of the coin. In the other {rose[false].Count()}, selling half left more every time.",
            text,
            StringComparison.Ordinal);
        Assert.Contains(
            $"Of the {sold[true].Count()} loans that the lender sold, the guard left more money in {Saved(true)}. Of the other {sold[false].Count()} it left more in {Saved(false)}.",
            text,
            StringComparison.Ordinal);
        Assert.All(loans, loan => Assert.True(Drawdown(loan.NoLoan) < Drawdown(loan.With), loan.With[1]));
        Assert.Contains(
            $"Selling half of the coin left more than the guarded loan in {sold[true].Count(loan => Money(loan.NoLoan) > Money(loan.With))} of those {sold[true].Count()}, and had the smaller drawdown in all {loans.Length}.",
            text,
            StringComparison.Ordinal);
    }

    /// <summary>A guard set from the prices up to 2022, on the loans opened after them.</summary>
    [Fact]
    public void README_says_how_a_guard_set_from_older_prices_did()
    {
        string[] with = Rows("btc-worst-drop-40-summary", "BTC since 2023,guard,").Single(), without = Rows("btc-worst-drop-40-summary", "BTC since 2023,none,").Single();

        Assert.Equal("0", with[3]);
        Assert.Contains(
            $"a guard set for 40% instead of 50% keeps all {with[2]} loans opened since 2023 from being sold, against {without[3]} sold without it.",
            File.ReadAllText($"{Folder()}/README.md"),
            StringComparison.Ordinal);
    }

    /// <summary>The page is about Bitcoin and says in one sentence how the other coins did.</summary>
    [Fact]
    public void README_says_how_all_coins_did()
    {
        string[] with = Rows("loans-summary", "all coins,guard,").Single(), without = Rows("loans-summary", "all coins,none,").Single();

        Assert.Contains(
            $"Of {with[2]} loans on ten coins, {without[3]} were liquidated without the guard and {with[3]} with it, and {with[4]} ended below zero with it instead of {without[4]}",
            File.ReadAllText($"{Folder()}/README.md"),
            StringComparison.Ordinal);
    }

    private static string[][] Bitcoin(string table, string setting) => [.. Rows(table, "BTC,").Where(row => row[2] == setting)];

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
