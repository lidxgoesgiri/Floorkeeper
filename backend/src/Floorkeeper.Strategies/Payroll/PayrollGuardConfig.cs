using Bytex.Core.Model.Data;
using Bytex.Core.Trading;

namespace Floorkeeper.Strategies.Payroll;

public sealed record PayrollGuardConfig : StrategyConfig
{
    /// <summary>Hourly candles of the coin.</summary>
    public required CandleSeries Bars { get; init; }

    /// <summary>The wages of one month, in the currency the coin is priced in.</summary>
    public required decimal Wage { get; init; }

    /// <summary>How many months of wages there are to pay.</summary>
    public required int Months { get; init; }

    /// <summary>False sells only what the next payday needs, a day before it, which is what the rule is compared with.</summary>
    public bool Guard { get; init; } = true;

    /// <summary>The share of the treasury that goes into the coin on the first day.</summary>
    public decimal OpeningShare { get; init; } = 0.99m;

    /// <summary>The biggest fall between two checks the wages must survive. This is the one risk setting.</summary>
    public decimal WorstDrop { get; init; } = 0.50m;

    /// <summary>What must be left after that fall, as a multiple of the wages still to pay.</summary>
    public decimal SafetyLine { get; init; } = 1.02m;

    public int CheckEveryHours { get; init; } = 24;

    /// <summary>Coin is sold as soon as the cash lacks this share of the wages still to pay.</summary>
    public decimal SellBand { get; init; } = 0.01m;

    /// <summary>Coin is bought back only when the cash exceeds the need by this share of the wages still to pay.</summary>
    public decimal RebuyBand { get; init; } = 0.10m;

    /// <summary>The share of an order set aside for its fee and a worse price.</summary>
    public decimal FeeReserve { get; init; } = 0.002m;
}
