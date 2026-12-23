using Floorkeeper.Strategies.Floor;

namespace Floorkeeper.Strategies.Payroll;

/// <summary>What the strategy holds and sees at one check. Cash is the equity without the coin; the wages left are above zero.</summary>
public readonly record struct PayrollView(decimal Coin, decimal Close, decimal Cash, decimal WagesLeft, decimal DueWithin24Hours);

/// <summary>What to do now, with the numbers behind it. An order above zero buys coin, one below zero sells it.</summary>
public readonly record struct PayrollOrder(decimal Order, decimal Needed, decimal? Cushion);

/// <summary>One check of the treasury: how much coin to sell for the wages, or to buy back.</summary>
public static class PayrollPlan
{
    public static PayrollOrder Decide(in PayrollView view, PayrollGuardConfig rules, decimal step)
    {
        // A sale can fill below its price, so the wages due tomorrow are raised with a little on top.
        decimal? cushion = null;
        decimal needed = view.DueWithin24Hours * rules.SafetyLine;
        if (rules.Guard)
        {
            cushion = ((view.Coin * view.Close * (1m - rules.FeeReserve)) + view.Cash) / view.WagesLeft;
            needed = Math.Max(FloorRule.HedgeShare(cushion.Value, rules.WorstDrop, rules.SafetyLine) * view.WagesLeft, needed);
        }

        // Small gaps are left alone, but not the day before a payday, and not below zero: that is a debt the venue can call in.
        decimal gap = needed - view.Cash;
        decimal ignored = rules.Guard && view.DueWithin24Hours == 0m && view.Cash >= 0m ? rules.SellBand * view.WagesLeft : 0m;
        decimal order = 0m;
        if (gap > ignored)
        {
            order = -Math.Min(FloorRule.RoundUp(gap / (view.Close * (1m - rules.FeeReserve)), step), view.Coin);
        }
        else if (rules.Guard && -gap > rules.RebuyBand * view.WagesLeft)
        {
            order = FloorRule.RoundDown(-gap / (view.Close * (1m + rules.FeeReserve)), step);
        }

        return new PayrollOrder(order, needed, cushion);
    }
}
