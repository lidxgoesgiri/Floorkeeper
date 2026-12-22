using System.Globalization;
using Bytex.Core.Model;
using Bytex.Core.Model.Accounts;
using Bytex.Core.Model.Data;
using Bytex.Core.Model.Events;
using Bytex.Core.Model.Instruments;
using Bytex.Core.Model.Positions;
using Bytex.Core.Model.Primitives;
using Bytex.Core.Trading;
using Floorkeeper.Strategies.Floor;
using Microsoft.Extensions.Logging;

namespace Floorkeeper.Strategies.Loan;

/// <summary>
/// Buys a coin once with borrowed money and keeps that loan away from its liquidation price. Every few hours it sells just enough of
/// the perpetual contract on the same coin to survive the worst fall it is set for, buys it back as the coin rises, and sells coin
/// instead when the short costs too much or finds no margin.
/// </summary>
public sealed class LoanGuard : Strategy<LoanGuardConfig>
{
    private readonly CheckClock _checks;
    private readonly Queue<FundingRateUpdate> _funding = new();
    private CurrencyPair _spot = null!;
    private CryptoPerpetual _perp = null!;
    private Bar _spotBar;
    private Bar _perpBar;
    private bool _opened;

    public LoanGuard(LoanGuardConfig config)
        : base(config)
    {
        config.Validate();
        _checks = new CheckClock(config.CheckEveryHours);
    }

    protected override void OnStart()
    {
        if (Cache.Instrument(Config.SpotBars.MarketKey) is not CurrencyPair spot
            || Cache.Instrument(Config.PerpBars.MarketKey) is not CryptoPerpetual perp
            || spot.BaseCurrency != perp.BaseCurrency
            || spot.QuoteCurrency != perp.SettlementCurrency)
        {
            throw new InvalidOperationException(
                "LoanGuard: 'spotBars' must name a spot market and 'perpBars' the perpetual on the same coin, settled in the currency the coin is priced in.");
        }

        _spot = spot;
        _perp = perp;
        SubscribeBars(Config.SpotBars);
        SubscribeBars(Config.PerpBars);
        SubscribeFundingRates(perp.Id);
    }

    protected override void OnFundingRate(FundingRateUpdate update) => _funding.Enqueue(update);

    protected override void OnBar(Bar bar)
    {
        if (bar.CandleSeries == Config.SpotBars)
        {
            _spotBar = bar;
        }
        else
        {
            _perpBar = bar;
        }

        if (_spotBar.EventTime != _perpBar.EventTime)
        {
            return;
        }

        if (!_opened)
        {
            Open();
        }
        else if (Config.Guard && _checks.IsDue(bar.EventTime) && !IsAnOrderWorking())
        {
            _checks.MarkDone(bar.EventTime);
            Check(bar.EventTime);
        }
    }

    protected override void OnOrderRejected(OrderRejected e) => Log.LogError("order {Order} was rejected: {Reason}", e.ClientOrderId, e.Reason);

    protected override void OnOrderDenied(OrderDenied e) => Log.LogError("order {Order} was denied: {Reason}", e.ClientOrderId, e.Reason);

    private void Open()
    {
        _opened = true;
        decimal value = Account().BalanceTotal(_spot.QuoteCurrency)!.Value.Amount / (1m - Config.OpeningLtv);
        Send(_spot, OrderSide.Buy, FloorRule.RoundDown(value / _spotBar.Close.Value, _spot.SizeIncrement.Value));
    }

    private void Check(UnixNanos now)
    {
        MarginAccount account = Account();
        (decimal coin, decimal coinProfit) = Holding(_spot, _spotBar.Close);
        (decimal perp, decimal perpProfit) = Holding(_perp, _perpBar.Close);
        LoanView view = new(
            Coin: coin,
            Short: -perp,
            SpotClose: _spotBar.Close.Value,
            PerpClose: _perpBar.Close.Value,
            Equity: account.BalanceTotal(_spot.QuoteCurrency)!.Value.Amount + coinProfit + perpProfit,
            Funding24h: FundingSince(now.Subtract(TimeSpan.FromHours(24))),
            FreeMargin: account.BalanceFree(_spot.QuoteCurrency)!.Value.Amount);
        LoanMarket market = new(
            LiquidationLtv: 1m - _spot.MarginMaint,
            SpotStep: _spot.SizeIncrement.Value,
            PerpStep: _perp.SizeIncrement.Value,
            PerpMarginRate: _perp.InitialMarginRate(account.Leverage(_perp.Id)));

        LoanOrders orders = LoanPlan.Decide(view, Config, market);
        Report(now, view, orders);
        Send(_perp, OrderSide.Sell, orders.SellPerp);
        Send(_perp, OrderSide.Buy, orders.BuyPerp, reduceOnly: true);
        Send(_spot, OrderSide.Sell, orders.SellCoin, reduceOnly: true);
    }

    /// <summary>
    /// The Engine carries an unfinished order on by itself, and a forced close is an order too. Waiting for both means a check never
    /// acts on half a position, and nothing gets in the way of a liquidation. Afterwards nothing is held, so nothing is ordered.
    /// </summary>
    private bool IsAnOrderWorking() => Cache.OrdersOpen(strategyId: StrategyId).Count > 0 || Cache.OrdersInflight(strategyId: StrategyId).Count > 0;

    private MarginAccount Account() =>
        Portfolio.Account(_spot.Venue) as MarginAccount ?? throw new InvalidOperationException("LoanGuard: the venue must have a margin account.");

    private (decimal Quantity, decimal Profit) Holding(Instrument instrument, Price price)
    {
        IReadOnlyList<Position> positions = Cache.PositionsOpen(marketKey: instrument.Id, strategyId: StrategyId);
        return (positions.Sum(position => position.SignedQuantity), positions.Sum(position => position.UnrealizedPnl(price).Amount));
    }

    private decimal FundingSince(UnixNanos from)
    {
        while (_funding.TryPeek(out FundingRateUpdate? oldest) && oldest.EventTime <= from)
        {
            _funding.Dequeue();
        }

        return _funding.Sum(update => update.Rate);
    }

    private void Send(Instrument instrument, OrderSide side, decimal quantity, bool reduceOnly = false)
    {
        if (quantity > 0m)
        {
            SubmitOrder(OrderFactory.Market(instrument.Id, side, instrument.MakeQuantity(quantity), reduceOnly: reduceOnly));
        }
    }

    private void Report(UnixNanos now, in LoanView view, in LoanOrders orders)
    {
        if (orders.HeldForMargin is { } needed)
        {
            Log.LogInformation("no margin for a bigger short: {Free:F2} free, {Needed:F2} needed; selling coin instead", view.FreeMargin, needed);
        }

        bool acts = orders.SellPerp + orders.BuyPerp + orders.SellCoin > 0m;
        Log.Log(
            acts ? LogLevel.Information : LogLevel.Debug,
            "check {Time} coin {Coin} owed {Owed:F2} cushion {Cushion} short {Short} wanted {Wanted:F4}: sell {SellPerp} perp, buy {BuyPerp} perp, sell {SellCoin} coin",
            now.ToDateTimeOffset().ToString("yyyy-MM-ddTHH:mmZ", CultureInfo.InvariantCulture),
            view.Coin,
            (view.Coin * view.SpotClose) - view.Equity,
            orders.Cushion?.ToString("F4", CultureInfo.InvariantCulture) ?? "-",
            view.Short,
            orders.Target,
            orders.SellPerp,
            orders.BuyPerp,
            orders.SellCoin);
    }
}
