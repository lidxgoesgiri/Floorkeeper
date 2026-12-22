using System.Globalization;
using System.Text.Json;
using System.Text.Json.Nodes;
using Bytex.Backtest;
using Bytex.Core.Model.Data;
using Bytex.Core.Model.Primitives;
using Bytex.Core.Serialization;
using Floorkeeper.Tool.Data;

namespace Floorkeeper.Tool.Runs;

/// <summary>
/// The config of a backtest. It already says which prices the run reads, for which period and from which archive, so the
/// same file that drives the Engine drives the download.
/// </summary>
internal sealed class RunFile
{
    private readonly string _json;

    private RunFile(string path, string json)
    {
        BacktestRunConfig run = JsonSerializer.Deserialize<BacktestRunConfig>(json, BytexJson.Strict)
            ?? throw new JsonException("The file is empty.");
        _json = json;
        FilePath = path;
        Feeds = [.. run.Data.Select(ToFeed)];
        Symbol = Only(Feeds.Select(feed => feed.Symbol), "coin");
        Archive = Only(run.Data.Select(data => data.CatalogPath), "catalogPath");
        Start = run.Start ?? throw new UsageException($"{path} needs a start.");
        End = run.End ?? throw new UsageException($"{path} needs an end.");
        EntryFolder = FindEntryFolder(path);
    }

    public string FilePath { get; }

    /// <summary>In the order of the config, which is also the order the Engine handles bars of the same hour in.</summary>
    public IReadOnlyList<Feed> Feeds { get; }

    public string Symbol { get; }

    public string Archive { get; }

    /// <summary>When the first bar closes.</summary>
    public UnixNanos Start { get; }

    /// <summary>When the last bar closes.</summary>
    public UnixNanos End { get; }

    /// <summary>The folder with <c>instruments.csv</c>: the one the config is in, or one above it.</summary>
    public string EntryFolder { get; }

    /// <summary>The first day of every month the bars open in. A bar opens an hour before it closes.</summary>
    public IEnumerable<DateOnly> Months
    {
        get
        {
            DateOnly last = MonthOf(End);
            for (DateOnly month = MonthOf(Start); month <= last; month = month.AddMonths(1))
            {
                yield return month;
            }
        }
    }

    public static RunFile Read(string path)
    {
        try
        {
            return new RunFile(path, File.ReadAllText(path));
        }
        catch (Exception error) when (error is IOException or UnauthorizedAccessException or JsonException or FormatException)
        {
            throw new UsageException($"Cannot read the config {path}: {error.Message}");
        }
    }

    /// <summary>The same run with another coin, over whole months, reading another archive.</summary>
    public RunFile ForMonths(string symbol, DateOnly first, int months, string archive)
    {
        JsonNode run = JsonNode.Parse(_json.Replace($"BINANCE/{Symbol}", $"BINANCE/{symbol}", StringComparison.Ordinal))!;
        run["start"] = first.ToString("yyyy-MM-dd'T01:00:00Z'", CultureInfo.InvariantCulture);
        run["end"] = first.AddMonths(months).ToString("yyyy-MM-dd'T00:00:00Z'", CultureInfo.InvariantCulture);
        foreach (JsonNode? data in run["data"]!.AsArray())
        {
            data!["catalogPath"] = archive;
        }

        return new RunFile(FilePath, run.ToJsonString());
    }

    private static Feed ToFeed(BacktestDataConfig data)
    {
        Feed? feed = data switch
        {
            { DataKind: "bars", CandleSeries: { } series } => new Feed(series.MarketKey, series),
            { DataKind: "funding", MarketKey: { } market } => new Feed(market, null),
            _ => null,
        };
        bool isPublished = feed is not null
            && feed.Market.Venue.Value == "BINANCE"
            && (feed.Bars is null || feed.Bars == CandleSeries.Parse($"bx-candle:v2/BINANCE/{feed.Market.Symbol}/hour/1/last/provider"));
        return isPublished ? feed! : throw new UsageException("Only hourly bars and funding rates of BINANCE can be downloaded.");
    }

    private static string Only(IEnumerable<string> values, string name)
    {
        string[] different = [.. values.Distinct()];
        return different.Length == 1 ? different[0] : throw new UsageException($"All data of a run must have the same {name}.");
    }

    private static DateOnly MonthOf(UnixNanos barClose)
    {
        DateTime opens = barClose.ToDateTimeUtc().AddHours(-1);
        return new DateOnly(opens.Year, opens.Month, 1);
    }

    private static string FindEntryFolder(string path)
    {
        for (DirectoryInfo? folder = Directory.GetParent(Path.GetFullPath(path)); folder is not null; folder = folder.Parent)
        {
            if (File.Exists(Path.Combine(folder.FullName, InstrumentSheet.FileName)))
            {
                return folder.FullName;
            }
        }

        throw new UsageException($"There is no {InstrumentSheet.FileName} next to {path} or in a folder above it.");
    }
}
