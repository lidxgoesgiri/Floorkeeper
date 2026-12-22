using Bytex.Core.Model;
using Bytex.Core.Model.Data;
using Bytex.Core.Model.Identifiers;
using Bytex.Core.Model.Instruments;
using Bytex.Core.Model.Primitives;
using Bytex.Data;

namespace Floorkeeper.Tests;

/// <summary>
/// A made-up BTC spot and perpetual market in a temporary folder, stored in the archive format the Engine reads.
/// </summary>
internal sealed class SyntheticMarket : IDisposable
{
    public const string SpotBars = "bx-candle:v2/BINANCE/BTCUSDT/hour/1/last/provider";
    public const string PerpBars = "bx-candle:v2/BINANCE/BTCUSDT-PERP/hour/1/last/provider";

    private readonly DirectoryInfo _root = Directory.CreateTempSubdirectory("floorkeeper-test-");

    /// <summary>Forward slashes, so the path can go into a JSON file as it is.</summary>
    public string Root => _root.FullName.Replace('\\', '/');

    public string Archive => $"{Root}/archive";

    public string Reports => $"{Root}/reports";

    /// <summary>Writes one flat bar per hour in both markets; the first bar closes at <paramref name="firstClose"/>.</summary>
    public async Task WriteAsync(string firstClose, params decimal[] closes)
    {
        MarketArchive archive = new(Archive);
        await archive.WriteInstrumentsAsync([Spot(), Perp()]);
        UnixNanos first = UnixNanos.Parse(firstClose);
        foreach (string series in new[] { SpotBars, PerpBars })
        {
            await archive.WriteBarsAsync(closes.Select((close, hour) =>
                Flat(series, close, new UnixNanos(first.Value + (hour * UnixNanos.NanosPerHour)))));
        }
    }

    public void Dispose() => _root.Delete(recursive: true);

    private static Bar Flat(string series, decimal close, UnixNanos closeTime)
    {
        Price price = new(close, 2);
        return new Bar(CandleSeries.Parse(series), price, price, price, price, new Quantity(1_000m, 3), closeTime, closeTime);
    }

    private static CurrencyPair Spot() => new(new InstrumentSpec
    {
        Id = MarketKey.Parse("bx-market:v2/BINANCE/BTCUSDT"),
        RawSymbol = new Symbol("BTCUSDT"),
        BaseCurrency = Currency.FromCode("BTC"),
        QuoteCurrency = Currency.FromCode("USDT"),
        AssetClass = AssetClass.Crypto,
        InstrumentClass = InstrumentClass.Spot,
        PricePrecision = 2,
        SizePrecision = 5,
        PriceIncrement = new Price(0.01m, 2),
        SizeIncrement = new Quantity(0.00001m, 5),
        MarginInit = 0.01m,
        MarginMaint = 0.20m,
        MakerFee = 0.001m,
        TakerFee = 0.001m,
    });

    private static CryptoPerpetual Perp() => new(new InstrumentSpec
    {
        Id = MarketKey.Parse("bx-market:v2/BINANCE/BTCUSDT-PERP"),
        RawSymbol = new Symbol("BTCUSDT"),
        BaseCurrency = Currency.FromCode("BTC"),
        QuoteCurrency = Currency.FromCode("USDT"),
        AssetClass = AssetClass.Crypto,
        InstrumentClass = InstrumentClass.Swap,
        PricePrecision = 2,
        SizePrecision = 3,
        PriceIncrement = new Price(0.01m, 2),
        SizeIncrement = new Quantity(0.001m, 3),
        MarginInit = 0.01m,
        MarginMaint = 0.01m,
        MakerFee = 0.0002m,
        TakerFee = 0.0005m,
    });
}
