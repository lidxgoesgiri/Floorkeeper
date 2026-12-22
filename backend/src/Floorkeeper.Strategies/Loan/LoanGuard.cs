using Bytex.Core.Trading;

namespace Floorkeeper.Strategies.Loan;

public sealed class LoanGuard : Strategy<LoanGuardConfig>
{
    public LoanGuard(LoanGuardConfig config)
        : base(config)
    {
        config.Validate();
    }

    protected override void OnStart()
    {
        SubscribeBars(Config.SpotBars);
        SubscribeBars(Config.PerpBars);
    }
}
