using System.Globalization;
using Floorkeeper.Tool.Data;
using Floorkeeper.Tool.Runs;

namespace Floorkeeper.Tool;

/// <summary>
/// The commands and their exit codes: 0 when all is well, 1 when the command cannot be carried out, 2 when it was and
/// something does not check out.
/// </summary>
internal sealed class CommandLine
{
    private const string _usage = """
        Usage:
          data --config <backtest.json> [--table --to <yyyy-MM> [--symbols <A,B>]] [--record]
        """;

    public HttpMessageHandler Http { get; init; } = new SocketsHttpHandler { AllowAutoRedirect = false };

    public TextWriter Out { get; init; } = Console.Out;

    public TextWriter Errors { get; init; } = Console.Error;

    /// <summary>Where downloaded files are kept, for all entries together.</summary>
    public string RawFolder { get; init; } = "./data/floorkeeper/raw";

    /// <summary>The wait before the first retry of a download.</summary>
    public TimeSpan RetryPause { get; init; } = TimeSpan.FromSeconds(1);

    public async Task<int> RunAsync(string[] args)
    {
        try
        {
            await (args.FirstOrDefault() switch
            {
                "data" => DataAsync(new Options(args[1..], ["--table", "--record"], ["--config", "--to", "--symbols"])),
                _ => throw new UsageException(_usage),
            });
            return 0;
        }
        catch (CheckFailedException error)
        {
            await Errors.WriteLineAsync(error.Message);
            return 2;
        }
        catch (Exception error)
        {
            await Errors.WriteLineAsync(error is UsageException or IOException ? error.Message : error.ToString());
            return 1;
        }
    }

    private async Task DataAsync(Options options)
    {
        RunFile run = RunFile.Read(options.Require("--config"));
        IReadOnlyList<InstrumentRow> instruments = InstrumentSheet.Read(run.EntryFolder);
        bool isTable = options.Has("--table");
        Manifest manifest = new($"{run.EntryFolder}/{(isTable ? "tables/" : "")}checksums.csv");
        using BinanceArchive binance = new(Http, RawFolder, RetryPause);
        CatalogBuilder builder = new(binance, instruments, manifest, Out);
        foreach (RunFile part in isTable ? TableArchives(run, instruments, options) : [run])
        {
            await builder.BuildAsync(part, record: options.Has("--record"));
        }
    }

    /// <summary>One archive per coin, long enough for a year from every month up to <c>--to</c>.</summary>
    private static IEnumerable<RunFile> TableArchives(RunFile run, IReadOnlyList<InstrumentRow> instruments, Options options)
    {
        DateOnly to = ParseMonth(options.Require("--to"));
        string[] symbols = options.Find("--symbols")?.Split(',') ?? [.. instruments.Select(row => row.Symbol).Distinct()];
        string folder = Path.GetDirectoryName(run.Archive)!.Replace('\\', '/');
        foreach (string symbol in symbols)
        {
            DateOnly from = instruments.FirstOrDefault(row => row.Symbol == symbol)?.From
                ?? throw new UsageException($"instruments.csv has no {symbol}.");
            int openings = ((to.Year - from.Year) * 12) + to.Month - from.Month + 1;
            yield return run.ForMonths(symbol, from, openings + 11, $"{folder}/table-{symbol}");
        }
    }

    private static DateOnly ParseMonth(string text) =>
        DateOnly.TryParseExact(text, "yyyy-MM", CultureInfo.InvariantCulture, DateTimeStyles.None, out DateOnly month)
            ? month
            : throw new UsageException($"'{text}' is not a month such as 2025-12.");
}
