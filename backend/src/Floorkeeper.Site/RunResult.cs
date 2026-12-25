using System.Text.Json;
using Bytex.Backtest;
using Bytex.Core.Model;
using Bytex.Core.Model.Data;
using Bytex.Core.Model.Identifiers;
using Bytex.Core.Model.Primitives;
using Bytex.Core.Serialization;
using Floorkeeper.Tool;

namespace Floorkeeper.Site;

/// <summary>What the page needs of a <c>result.json</c>.</summary>
internal sealed record RunResult(
    IReadOnlyList<CurrencyStatistics> Currencies,
    IReadOnlyDictionary<string, IReadOnlyList<EquityPoint>> EquityCurves,
    IReadOnlyList<OrderReportRow> Orders,
    IReadOnlyList<FillReportRow> Fills,
    IReadOnlyList<FundingReportRow> Funding,
    IReadOnlyList<LiquidationReportRow> Liquidations,
    IReadOnlyList<ModuleChargeReportRow> ModuleCharges)
{
    /// <summary>The totals of the run in money, which comes before the coin of a cash account.</summary>
    public CurrencyStatistics Totals => Currencies[0];

    public static RunResult Read(string path) =>
        JsonSerializer.Deserialize<RunResult>(File.ReadAllText(path), BytexJson.Options) ?? throw new UsageException($"{path} is empty.");

    /// <summary>The money of the account: what everything it holds is worth, less what it owes.</summary>
    public decimal Money(UnixNanos at) => EquityCurves[Totals.Currency.Code].Last(point => point.Timestamp <= at).Equity;

    /// <summary>What is held of a market; below zero for a short position.</summary>
    public decimal Held(MarketKey market, UnixNanos at) =>
        Fills.Where(fill => fill.MarketKey == market && fill.EventTime <= at).Sum(fill => fill.Side == OrderSide.Buy ? fill.LastQty.Value : -fill.LastQty.Value);
}
