using System.Globalization;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace Floorkeeper.Tests.Entry;

/// <summary>Reads the README the way somebody does who checks it: open the named file, look at the named field, compare.</summary>
public sealed partial class ReadmeTests
{
    [Theory]
    [MemberData(nameof(EntryFiles.Readmes), MemberType = typeof(EntryFiles))]
    public void Every_figure_to_check_is_in_the_file_it_names(string path)
    {
        string text = EntryFiles.Read(path);
        List<decimal> amounts = [];
        foreach (string[] row in Tables(text).Where(table => table[0] is [_, _, "File", _]).SelectMany(table => table.Skip(1)))
        {
            using JsonDocument file = JsonDocument.Parse(EntryFiles.Read(path.Replace("README.md", row[2], StringComparison.Ordinal)));
            JsonElement field = Find(file.RootElement, row[3]);
            if (field.ValueKind == JsonValueKind.Object)
            {
                DateTime created = DateTime.UnixEpoch.AddTicks(field.GetProperty("createdTime").GetInt64() / 100);
                Assert.Equal((row[0], created.ToString("yyyy-MM-dd HH:mm", CultureInfo.InvariantCulture)), (row[0], row[1]));
            }
            else
            {
                decimal value = field.ValueKind == JsonValueKind.Array ? field.GetArrayLength() : field.GetDecimal();
                amounts.Add(value);
                Assert.Equal((row[0], Number().Replace(row[1], shown => Like(shown.Value, value))), (row[0], row[1]));
            }
        }

        Assert.NotEmpty(amounts);
        Assert.All(Thousands().Matches(text), shown => Assert.Contains(amounts, value => Like(shown.Value, value) == shown.Value));
    }

    [Theory]
    [MemberData(nameof(EntryFiles.Readmes), MemberType = typeof(EntryFiles))]
    public void Every_group_is_a_row_of_the_summary(string path)
    {
        string[][] summary = [.. EntryFiles.Read(path.Replace("README.md", "tables/loans-summary.csv", StringComparison.Ordinal)).Split('\n').Select(line => line.Split(','))];
        string[][] table = Tables(EntryFiles.Read(path)).Single(table => table[0][0] == "Group");

        foreach (string[] row in table.Skip(1))
        {
            string[] Line(string setting) => summary.Single(line => line[0] == row[0] && line[1] == setting);
            for (int cell = 1; cell < row.Length; cell++)
            {
                int column = Array.IndexOf(summary[0], table[0][cell].ToLowerInvariant().Replace(' ', '_'));
                string expected = row[cell].Contains('→', StringComparison.Ordinal) ? $"{Line("none")[column]} → {Line("guard")[column]}" : Line("guard")[column];
                Assert.Equal((row[0], table[0][cell], expected), (row[0], table[0][cell], row[cell]));
            }
        }
    }

    /// <summary>The tables of a page: the header, then the rows, as cells without the marks around code.</summary>
    private static IEnumerable<string[][]> Tables(string text) =>
        from block in text.Split("\n\n")
        where block.StartsWith('|')
        let lines = block.Trim().Split('\n')
        select lines.Where((_, index) => index != 1).Select(line => line.Trim('|').Split('|').Select(cell => cell.Trim(' ', '`')).ToArray()).ToArray();

    private static JsonElement Find(JsonElement element, string field) =>
        field.Replace("]", "", StringComparison.Ordinal).Split('.', '[').Aggregate(
            element,
            (inner, step) => inner.ValueKind == JsonValueKind.Array ? inner[int.Parse(step, CultureInfo.InvariantCulture)] : inner.GetProperty(step));

    /// <summary>The value rounded to as many places as the shown number has.</summary>
    private static string Like(string shown, decimal value) =>
        value.ToString($"N{(shown.Contains('.', StringComparison.Ordinal) ? shown.Length - shown.IndexOf('.', StringComparison.Ordinal) - 1 : 0)}", CultureInfo.InvariantCulture);

    [GeneratedRegex(@"-?[\d,]*\.?\d+")]
    private static partial Regex Number();

    [GeneratedRegex(@"\d{1,3}(,\d{3})+(\.\d+)?")]
    private static partial Regex Thousands();
}
