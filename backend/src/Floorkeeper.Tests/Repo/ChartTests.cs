using System.Globalization;
using System.Text.Json;
using Floorkeeper.Site;
using Floorkeeper.Tests.Entry;

namespace Floorkeeper.Tests.Repo;

public sealed class ChartTests
{
    private static readonly JsonElement _loan = PageNumbers("loan"), _payroll = PageNumbers("payroll");
    private static readonly JsonElement _rise = PageData.Payroll($"{EntryFiles.Root}/payroll", "eth-2023");

    /// <summary>A result that changes also has to change the picture of it in the README.</summary>
    [Fact]
    public void Committed_pictures_show_the_committed_numbers()
    {
        Assert.Equal(EntryFiles.Read("loan/chart.svg"), Chart.Loan(_loan));
        Assert.Equal(EntryFiles.Read("payroll/chart.svg"), Chart.Payroll(_payroll));
        Assert.Equal(EntryFiles.Read("payroll/chart-2023.svg"), Chart.PayrollRise(_rise));
    }

    /// <summary>The distance between the two lines of the picture: how far the coin alone may fall before the lender sells it.</summary>
    [Fact]
    public void STUDY_says_how_far_the_coin_alone_may_fall()
    {
        DateTime firstDay = _loan.GetProperty("start").GetDateTime().Date;
        (double Percent, DateTime At)[] room =
        [
            .. _loan.GetProperty("price").EnumerateArray().Zip(_loan.GetProperty("floor").EnumerateArray())
                .Where(check => check.Second.ValueKind == JsonValueKind.Number)
                .Select((check, index) => (100 * (1 - (check.Second.GetDouble() / check.First.GetDouble())), firstDay.AddHours(4 * index))),
        ];
        (double least, DateTime day) = room.MinBy(check => check.Percent);

        Assert.Contains(
            string.Create(CultureInfo.InvariantCulture, $"from {room[0].Percent:0}% at the opening to {least:0}% on {day:d MMMM yyyy}"),
            EntryFiles.Read("loan/STUDY.md"),
            StringComparison.Ordinal);
    }

    /// <summary>The two moments of the picture: the red line crosses the wages still to pay for the first time, and then zero. The blue one never does.</summary>
    [Fact]
    public void README_says_when_the_treasury_no_longer_covers_the_wages()
    {
        (DateTime Day, double Money, double WagesLeft)[] without = Days(_payroll, "without");

        Assert.All(Days(_payroll, "money"), AssertIsCovered);
        Assert.Contains(
            string.Create(
                CultureInfo.InvariantCulture,
                $"Without the guard it is worth less than those wages for the first time on {without.First(day => day.Money < day.WagesLeft).Day:d MMMM yyyy}, and empty on {without.First(day => day.Money < 0).Day:d MMMM yyyy}. With the guard it covers them on every day."),
            EntryFiles.Read("payroll/README.md"),
            StringComparison.Ordinal);
    }

    /// <summary>In the year of the second picture ether rose. No line touches the wages still to pay, and the guard ends between the other two.</summary>
    [Fact]
    public void README_says_that_every_plan_paid_in_the_year_of_a_rise()
    {
        Assert.All(new[] { "without", "money", "dollars" }, plan => Assert.All(Days(_rise, plan), AssertIsCovered));
        Assert.True(Days(_rise, "without")[^1].Money > Days(_rise, "money")[^1].Money);
        Assert.True(Days(_rise, "money")[^1].Money > Days(_rise, "dollars")[^1].Money);
        Assert.Contains(
            "![The same treasury from October 2023 to September 2024. All three plans pay every wage, and the guard ends between the other two.](chart-2023.svg)",
            EntryFiles.Read("payroll/README.md"),
            StringComparison.Ordinal);
    }

    private static void AssertIsCovered((DateTime Day, double Money, double WagesLeft) day) => Assert.True(day.Money >= day.WagesLeft, $"{day}");

    /// <summary>One line of a picture, day by day, next to the wages that were still to pay on that day.</summary>
    private static (DateTime Day, double Money, double WagesLeft)[] Days(JsonElement payroll, string plan)
    {
        DateTime firstDay = payroll.GetProperty("start").GetDateTime().Date;
        DateTime[] paydays = [.. payroll.GetProperty("paydays").EnumerateArray().Select(day => day.GetDateTime())];
        double wage = payroll.GetProperty("wage").GetDouble();
        return [.. payroll.GetProperty(plan).EnumerateArray().Select((money, index) => (firstDay.AddDays(index), money.GetDouble(), wage * paydays.Count(payday => payday > firstDay.AddDays(index))))];
    }

    private static JsonElement PageNumbers(string entry) => JsonElement.Parse(File.ReadAllText($"{EntryFiles.Root}/../../frontend/data/{entry}.json"));
}
