using System.Globalization;
using System.Text.Json;
using Floorkeeper.Site;
using Floorkeeper.Tests.Entry;

namespace Floorkeeper.Tests.Repo;

public sealed class ChartTests
{
    private static readonly JsonElement _loan = JsonElement.Parse(File.ReadAllText($"{EntryFiles.Root}/../../frontend/data/loan.json"));

    /// <summary>A result that changes also has to change the picture at the top of the loan README.</summary>
    [Fact]
    public void Committed_picture_shows_the_committed_numbers() => Assert.Equal(EntryFiles.Read("loan/chart.svg"), Chart.Draw(_loan));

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
}
