using System.Globalization;
using Bytex.Backtest;
using Bytex.Core.Model.Primitives;

namespace Floorkeeper.Strategies.Venue;

/// <summary>Takes a fixed amount from the account on the first of every month: loan interest or a wage bill.</summary>
public sealed class MonthlyCharge : ISimulationModule
{
    public const string ModuleName = "floorkeeper.monthlyCharge";

    private readonly Money _amount;
    private readonly string _label;
    private DateTimeOffset? _due;

    public MonthlyCharge(IReadOnlyDictionary<string, string> parameters)
    {
        _amount = new Money(decimal.Parse(parameters["amount"], CultureInfo.InvariantCulture), Currency.FromCode(parameters["currency"]));
        _label = parameters["label"];
    }

    public string Name => ModuleName;

    public void OnTime(UnixNanos now, ISimulatedVenueState venue)
    {
        DateTimeOffset time = now.ToDateTimeOffset();
        _due ??= new DateTimeOffset(time.Year, time.Month, 1, 0, 0, 0, TimeSpan.Zero).AddMonths(1);
        if (time >= _due)
        {
            venue.Charge(Name, -_amount, string.Create(CultureInfo.InvariantCulture, $"{_label} {_due:yyyy-MM}"), now);
            _due = _due.Value.AddMonths(1);
        }
    }
}
