using System.Globalization;
using System.Text.Json;
using Floorkeeper.Site;
using Floorkeeper.Tests.Entry;

namespace Floorkeeper.Tests.Repo;

public sealed class ChartTests
{
    private static readonly JsonElement _loan = PageNumbers("loan"), _payroll = PageNumbers("payroll");

    /// <summary>A result that changes also has to change the picture at the top of its README.</summary>
    [Fact]
    public void Committed_pictures_show_the_committed_numbers()
    {
        Assert.Equal(EntryFiles.Read("loan/chart.svg"), Chart.Loan(_loan));
        Assert.Equal(EntryFiles.Read("payroll/chart.svg"), Chart.Payroll(_payroll));
    }

    /// <summary>The distance between the two lines of the picture: how far the coin alone may fall before the lender sells it.</summary>
    [Fact]
    public void README_says_how_far_the_coin_alone_may_fall()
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
            EntryFiles.Read("loan/README.md"),
            StringComparison.Ordinal);
    }

    /// <summary>The two moments of the picture: the red line crosses the wages still to pay for the first time, and then zero. The blue one never does.</summary>
    [Fact]
    public void README_says_when_the_treasury_no_longer_covers_the_wages()
    {
        DateTime firstDay = _payroll.GetProperty("start").GetDateTime().Date;
        DateTime[] paydays = [.. _payroll.GetProperty("paydays").EnumerateArray().Select(day => day.GetDateTime())];
        double wage = _payroll.GetProperty("wage").GetDouble();
        double WagesLeft(DateTime day) => wage * paydays.Count(payday => payday > day);
        (DateTime Day, double Money)[] Days(string line) => [.. _payroll.GetProperty(line).EnumerateArray().Select((money, index) => (firstDay.AddDays(index), money.GetDouble()))];

        Assert.All(Days("money"), day => Assert.True(day.Money >= WagesLeft(day.Day), $"{day}"));
        Assert.Contains(
            string.Create(
                CultureInfo.InvariantCulture,
                $"Without the guard it is worth less than those wages for the first time on {Days("without").First(day => day.Money < WagesLeft(day.Day)).Day:d MMMM yyyy}, and empty on {Days("without").First(day => day.Money < 0).Day:d MMMM yyyy}. With the guard it covers them on every day."),
            EntryFiles.Read("payroll/README.md"),
            StringComparison.Ordinal);
    }

    private static JsonElement PageNumbers(string entry) => JsonElement.Parse(File.ReadAllText($"{EntryFiles.Root}/../../frontend/data/{entry}.json"));
}
