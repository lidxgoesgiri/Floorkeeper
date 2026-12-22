using System.Globalization;

namespace Floorkeeper.Tool.Runs;

/// <summary>What the runs of a table came to, per coin and per group of coins, worked out from its rows and nothing else.</summary>
internal static class TableSummary
{
    public const string Header = "group,setting,loans,liquidated,below_zero,mean,median,worst_tenth,better_off_percent";

    private static readonly string[] _mainCoins = ["BTC", "ETH", "BNB", "SOL"];

    /// <summary>
    /// The money left is a share of <paramref name="startingBalance"/>. A tenth of the runs ended with <c>worst_tenth</c> or less, and
    /// <c>better_off_percent</c> of them with more than the same run with the other setting.
    /// </summary>
    public static IReadOnlyList<string> Rows(IEnumerable<string> table, decimal startingBalance)
    {
        Loan[] loans = [.. from pair in table.Select(row => row.Split(',')).GroupBy(row => (Coin: row[0], Opened: row[1]))
                           where pair.All(row => row[^1].Length == 0)
                           select new Loan(pair.Key.Coin, pair.Key.Opened, Read(pair, "guard", startingBalance), Read(pair, "none", startingBalance))];
        string[] coins = [.. loans.Select(loan => loan.Coin).Distinct()];
        List<(string Name, string[] Coins)> groups = [.. coins.Select(coin => (coin, new[] { coin }))];
        if (_mainCoins.All(coins.Contains))
        {
            groups.Add((string.Join(' ', _mainCoins), _mainCoins));
            groups.Add(("other coins", [.. coins.Except(_mainCoins)]));
            groups.Add(("all coins", coins));
        }

        List<string> rows = [];
        foreach ((string ending, string since) in new[] { ("", ""), (" since 2023", "2023") })
        {
            foreach ((string name, string[] members) in groups)
            {
                Loan[] chosen = [.. loans.Where(loan => members.Contains(loan.Coin) && string.CompareOrdinal(loan.Opened, since) >= 0)];
                if (chosen.Length > 0)
                {
                    rows.Add(Row($"{name}{ending},guard", chosen, loan => loan.With, loan => loan.Without));
                    rows.Add(Row($"{name}{ending},none", chosen, loan => loan.Without, loan => loan.With));
                }
            }
        }

        return rows;
    }

    private static string Row(string key, Loan[] loans, Func<Loan, Outcome> mine, Func<Loan, Outcome> other)
    {
        decimal[] shares = [.. loans.Select(loan => mine(loan).Share).Order()];
        int count = shares.Length;
        return string.Create(CultureInfo.InvariantCulture, $"{key},{count},{loans.Count(loan => mine(loan).IsLiquidated)},{loans.Count(loan => mine(loan).IsBelowZero)}")
            + string.Create(CultureInfo.InvariantCulture, $",{shares.Average():0.00},{(shares[(count - 1) / 2] + shares[count / 2]) / 2m:0.00},{shares[(count - 1) / 10]:0.00}")
            + string.Create(CultureInfo.InvariantCulture, $",{100m * loans.Count(loan => mine(loan).Share > other(loan).Share) / count:0.0}");
    }

    private static Outcome Read(IEnumerable<string[]> pair, string setting, decimal startingBalance)
    {
        string[] row = pair.Single(row => row[2] == setting);
        return new Outcome(row[3].Length > 0, row[4].Length > 0, decimal.Parse(row[5], CultureInfo.InvariantCulture) / startingBalance);
    }

    private sealed record Loan(string Coin, string Opened, Outcome With, Outcome Without);

    private sealed record Outcome(bool IsLiquidated, bool IsBelowZero, decimal Share);
}
