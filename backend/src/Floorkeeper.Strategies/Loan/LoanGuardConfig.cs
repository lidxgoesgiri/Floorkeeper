using Bytex.Core.Model.Data;
using Bytex.Core.Trading;

namespace Floorkeeper.Strategies.Loan;

public sealed record LoanGuardConfig : StrategyConfig
{
    /// <summary>Hourly candles of the coin.</summary>
    public required CandleSeries SpotBars { get; init; }

    /// <summary>Hourly candles of the perpetual contract on the same coin.</summary>
    public required CandleSeries PerpBars { get; init; }
}
