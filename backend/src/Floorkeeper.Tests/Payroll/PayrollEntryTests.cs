using System.Globalization;
using System.Text.Json.Nodes;
using Floorkeeper.Strategies.Payroll;
using Floorkeeper.Tests.Entry;
using Floorkeeper.Tool.Runs;

namespace Floorkeeper.Tests.Payroll;

public sealed class PayrollEntryTests
{
    /// <summary>The strategy saves up for the wages, the venue takes them. Nothing but this ties the two settings together.</summary>
    [Fact]
    public void Wage_and_months_match_the_module()
    {
        string[] payrolls = [.. EntryFiles.Configs().Where(json => json.Contains(typeof(PayrollGuard).FullName!, StringComparison.Ordinal))];

        Assert.Equal(2, payrolls.Length);
        Assert.All(payrolls, json =>
        {
            JsonNode run = JsonNode.Parse(json)!;
            JsonNode saved = run["strategies"]![0]!["payload"]!;
            JsonNode taken = run["venues"]![0]!["modules"]![0]!["parameters"]!;
            Assert.Equal(Number(taken["amount"]!.GetValue<string>()), saved["wage"]!.GetValue<decimal>());
            Assert.Equal(Number(taken["months"]!.GetValue<string>()), saved["months"]!.GetValue<int>());
        });
    }

    /// <summary>payrolls-125.csv holds treasuries of 1.25 times their wages, and the README shows that number next to the file.</summary>
    [Theory]
    [InlineData("payrolls-125", "1.25")]
    [InlineData("payrolls-150", "1.50")]
    [InlineData("payrolls-200", "2.00")]
    public void Tables_are_named_after_the_money_in_them(string name, string treasury)
    {
        decimal money = RunFile.Read($"{Folder()}/backtest.json").StartingBalance;
        int charges = Array.IndexOf(RunTable.Header.Split(','), "charges");

        Assert.All(File.ReadLines($"{Folder()}/tables/{name}.csv").Skip(1), row => Assert.Equal(treasury, Ratio(money, -Number(row.Split(',')[charges]))));
        string[] shown = [.. File.ReadLines($"{Folder()}/README.md")
            .Where(line => line.EndsWith($"`tables/{name}-summary.csv` |", StringComparison.Ordinal) && !line.Contains('%', StringComparison.Ordinal))];
        Assert.NotEmpty(shown);
        Assert.All(shown, row => Assert.Equal($"{treasury} times the wages", row.Split('|')[2].Trim()));
    }

    /// <summary>Added up from the trades, because the account of the Engine could also have lent what the cash did not cover.</summary>
    [Fact]
    public void README_counts_the_wages_the_cash_covered() => Assert.Contains(
        $"| Wages paid in full | {Covered("compare/eth-no-guard/result.json")} | {Covered("result.json")} |",
        File.ReadLines($"{Folder()}/README.md"));

    private static string Covered(string file)
    {
        JsonNode result = JsonNode.Parse(File.ReadAllText($"{Folder()}/{file}"))!;
        decimal cash = result["currencies"]![0]!["startingBalance"]!.GetValue<decimal>();
        JsonArray paydays = result["moduleCharges"]!.AsArray();
        int covered = paydays.Count(payday =>
        {
            long due = payday!["timestamp"]!.GetValue<long>();
            decimal traded = result["fills"]!.AsArray().Where(fill => fill!["eventTime"]!.GetValue<long>() < due).Sum(fill =>
                ((Text(fill, "side") == "buy" ? -1m : 1m) * Number(Text(fill, "lastQty")) * Number(Text(fill, "lastPx"))) - Number(Text(fill, "commission").Split(' ')[0]));
            decimal paid = paydays.Where(charge => charge!["timestamp"]!.GetValue<long>() <= due).Sum(charge => charge!["amount"]!.GetValue<decimal>());
            return cash + traded + paid >= 0m;
        });
        return $"{covered} of {paydays.Count}";
    }

    private static string Text(JsonNode? node, string field) => node![field]!.GetValue<string>();

    /// <summary>The folder of the entry: the one with these tables.</summary>
    private static string Folder() => Directory.GetParent(Directory.GetFiles(EntryFiles.Root, "payrolls-125.csv", SearchOption.AllDirectories).Single())!.Parent!.FullName;

    private static string Ratio(decimal money, decimal wages) => (money / wages).ToString("0.00", CultureInfo.InvariantCulture);

    private static decimal Number(string text) => decimal.Parse(text, CultureInfo.InvariantCulture);
}
