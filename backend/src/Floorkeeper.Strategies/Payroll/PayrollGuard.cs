using System.Globalization;
using Bytex.Core.Model;
using Bytex.Core.Model.Accounts;
using Bytex.Core.Model.Data;
using Bytex.Core.Model.Instruments;
using Bytex.Core.Model.Primitives;
using Floorkeeper.Strategies.Floor;
using Floorkeeper.Strategies.Venue;
using Microsoft.Extensions.Logging;

namespace Floorkeeper.Strategies.Payroll;

/// <summary>
/// Puts a treasury into a coin once and keeps the wages it owes out of the coin's reach. Once a day it holds just enough cash to
/// pay every wage that is left after the worst fall it is set for: it sells coin when the price falls, and buys it back after a rise.
/// </summary>
public sealed class PayrollGuard : FloorStrategy<PayrollGuardConfig>
{
    private readonly CheckClock _checks;
    private CurrencyPair _coin = null!;
    private UnixNanos? _firstBar;

    public PayrollGuard(PayrollGuardConfig config)
        : base(config, config.Bars.MarketKey)
    {
        config.Validate();
        _checks = new CheckClock(config.CheckEveryHours);
    }

    protected override void OnStart()
    {
        _coin = Cache.Instrument(Config.Bars.MarketKey) as CurrencyPair
            ?? throw new InvalidOperationException("PayrollGuard: 'bars' must name a spot market.");
        SubscribeBars(Config.Bars);
    }

    protected override IDictionary<string, byte[]> OnSave() => ToState(new Memory(_firstBar, _checks.LastCheck));

    protected override void OnLoad(IDictionary<string, byte[]> state)
    {
        if (FromState<Memory>(state) is { } memory)
        {
            _firstBar = memory.FirstBar;
            _checks.LastCheck = memory.LastCheck;
        }
    }

    protected override void OnBar(Bar bar)
    {
        if (_firstBar is not { } firstBar)
        {
            _firstBar = bar.EventTime;
            // Coin that is there already is the treasury, also after a restart that lost the saved state. The months then count from here,
            // so the strategy keeps cash for more wages than are left.
            if (Balance(_coin.BaseCurrency!) == 0m)
            {
                Send(_coin, OrderSide.Buy, FloorRule.RoundDown(Balance(_coin.QuoteCurrency) * Config.OpeningShare / bar.Close.Value, _coin.SizeIncrement.Value));
            }
        }
        else if (_checks.IsDue(bar.EventTime) && !IsAnOrderWorking())
        {
            _checks.LastCheck = bar.EventTime;
            Check(bar, firstBar);
        }
    }

    private void Check(Bar bar, UnixNanos firstBar)
    {
        // The venue takes a wage before the bar of the same hour arrives, so a wage due now is already paid.
        int paid = Enumerable.Range(1, Config.Months).Count(month => MonthCalendar.Due(firstBar, month) <= bar.EventTime);
        if (paid == Config.Months)
        {
            return;
        }

        PayrollView view = new(
            Coin: Balance(_coin.BaseCurrency!),
            Close: bar.Close.Value,
            Cash: Balance(_coin.QuoteCurrency),
            WagesLeft: (Config.Months - paid) * Config.Wage,
            DueWithin48Hours: MonthCalendar.Due(firstBar, paid + 1) <= bar.EventTime.Add(TimeSpan.FromHours(48)) ? Config.Wage : 0m);

        PayrollOrder decided = PayrollPlan.Decide(view, Config, _coin.SizeIncrement.Value);
        Report(bar.EventTime, view, decided);
        Send(_coin, OrderSide.Sell, -decided.Order);
        Send(_coin, OrderSide.Buy, decided.Order);
    }

    /// <summary>The coin and the dollars are two balances of a cash account, whoever put them there.</summary>
    private decimal Balance(Currency currency) =>
        (Portfolio.Account(_coin.Venue) as CashAccount ?? throw new InvalidOperationException("PayrollGuard: the venue must have a cash account."))
        .BalanceTotal(currency)?.Amount ?? 0m;

    private void Report(UnixNanos now, in PayrollView view, in PayrollOrder decided) => Log.Log(
        decided.Order != 0m ? LogLevel.Information : LogLevel.Debug,
        "check {Time} coin {Coin} cash {Cash:F2} wages left {WagesLeft} cushion {Cushion} cash needed {Needed:F2}: sell {Sell} coin, buy {Buy} coin",
        now.ToDateTimeOffset().ToString("yyyy-MM-ddTHH:mmZ", CultureInfo.InvariantCulture),
        view.Coin,
        view.Cash,
        view.WagesLeft,
        decided.Cushion?.ToString("F4", CultureInfo.InvariantCulture) ?? "-",
        decided.Needed,
        Math.Max(-decided.Order, 0m),
        Math.Max(decided.Order, 0m));

    /// <summary>What a restarted strategy has to know: when the first month began, and when it last looked.</summary>
    private sealed record Memory(UnixNanos? FirstBar, UnixNanos? LastCheck);
}
