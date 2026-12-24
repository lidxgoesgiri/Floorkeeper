using System.Text.Json;
using Floorkeeper.Site;
using Floorkeeper.Tests.Entry;

namespace Floorkeeper.Tests.Repo;

public sealed class ChartTests
{
    /// <summary>A result that changes also has to change the picture at the top of the loan README.</summary>
    [Fact]
    public void Committed_picture_shows_the_committed_numbers()
    {
        string numbers = File.ReadAllText($"{EntryFiles.Root}/../../frontend/data/loan.json");

        Assert.Equal(EntryFiles.Read("loan/chart.svg"), Chart.Draw(JsonElement.Parse(numbers)));
    }
}
