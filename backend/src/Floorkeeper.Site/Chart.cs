using System.Globalization;
using System.Text.Json;

namespace Floorkeeper.Site;

/// <summary>The pictures in the READMEs: one year without the guard in red, and the same year with it in blue.</summary>
internal static class Chart
{
    private const double _left = 52, _right = 588, _top = 84, _bottom = 384;

    /// <summary>The lines in the order of a legend. The dashes tell the last one from the others without its colour.</summary>
    private static readonly string[] _strokes = ["stroke=\"#191919\"", "stroke=\"#d4380d\"", "stroke=\"#1668c7\"", "stroke=\"#0b8a7a\" stroke-dasharray=\"7 4\""];

    private static readonly string[] _plans = ["Wages still to pay", "Treasury, no guard", "Treasury, guard on", "Dollars on day one"];

    /// <summary>Bitcoin, and the price at which the lender sells it.</summary>
    /// <param name="loan">What <see cref="PageData"/> wrote to <c>loan.json</c>.</param>
    public static string Loan(JsonElement loan)
    {
        JsonElement without = loan.GetProperty("without");
        double[] price = Numbers(loan.GetProperty("price")), bare = Numbers(without.GetProperty("floor")), guarded = Numbers(loan.GetProperty("floor"));
        DateTime start = loan.GetProperty("start").GetDateTime(), sold = without.GetProperty("soldAt").GetDateTime();

        double X(int check) => Across((double)check / (price.Length - 1));
        double Y(double usdt) => Up(usdt, 40_000, 130_000);
        // One point a day is as fine as the picture can show.
        string Line(double[] values) => "M" + string.Join('L',
            from check in Enumerable.Range(0, values.Length)
            where check % 6 == 0 || check == values.Length - 1
            select Text($"{X(check):0.0} {Y(values[check]):0.0}"));

        int level = price.Length * 78 / 100; // In July both lines run level, with room for a word between them.

        return Picture(
            loan,
            Across,
            Y,
            [40, 70, 100, 130],
            ["Bitcoin", "Liquidation price, no guard", "Liquidation price, guard on"],
            Text($"""
            <title id="title">The liquidation price of one bitcoin loan without the guard and with it</title>
            <desc id="desc">Bitcoin falls from {price[0]:N0} to {price.Min():N0} USDT. Without the guard the lender sells on {sold:d MMMM yyyy}. With the guard the liquidation price moves down with bitcoin and is never reached.</desc>
            """),
            "The guard moves the liquidation price down",
            Text($"USDT for one bitcoin, loan opened on {start:d MMMM yyyy}"),
            Text($"""
            <path d="{Line(price)}" fill="none" stroke="#191919" stroke-width="2" stroke-linejoin="round"/>
            <path d="{Line(bare)}" fill="none" stroke="#d4380d" stroke-width="3"/>
            <path d="{Line(guarded)}" fill="none" stroke="#1668c7" stroke-width="3" stroke-linejoin="round"/>
            <circle cx="{X(bare.Length - 1):0.0}" cy="{Y(bare[^1]):0.0}" r="7" fill="#d4380d" stroke="#fff" stroke-width="2"/>
            <text x="{X(bare.Length - 1) - 14:0.0}" y="{Y(bare[^1]) - 11:0.0}" fill="#191919" text-anchor="end">sold {sold:d MMM yyyy}</text>
            <text x="{X(level):0.0}" y="{Y(guarded[level]) - 14:0.0}" fill="#191919" text-anchor="middle">not sold</text>
            """));
    }

    /// <summary>A year in which the coin fell: when the treasury without the guard is empty, and what it is short of in the end.</summary>
    /// <param name="payroll">What <see cref="PageData.Payroll"/> says: the money at the start and at every midnight after it.</param>
    public static string Payroll(JsonElement payroll)
    {
        double[] bare = Numbers(payroll.GetProperty("without")), guarded = Numbers(payroll.GetProperty("money")), dollars = Numbers(payroll.GetProperty("dollars"));
        DateTime start = payroll.GetProperty("start").GetDateTime();
        DateTime[] paydays = Paydays(payroll);

        double X(int day) => Across((double)day / (guarded.Length - 1));
        double Y(double usdt) => Up(usdt, -40_000, 170_000);
        DateTime Midnight(int day) => start.Date.AddDays(day);
        int tooLittle = Enumerable.Range(0, bare.Length).First(day => bare[day] < WagesLeft(payroll, Midnight(day))), empty = Array.FindIndex(bare, usdt => usdt < 0);
        int level = guarded.Length * 9 / 10; // Where the blue line has the white above it that a few words need.

        return Picture(
            payroll,
            Across,
            Y,
            [0, 50, 100, 150],
            _plans,
            Text($"""
            <title id="title">What one treasury is worth under three plans, and the wages it still has to pay</title>
            <desc id="desc">The treasury at every midnight UTC. The wages still to pay go down from {WagesLeft(payroll, start):N0} USDT to nothing in {paydays.Length} steps. Without the guard the treasury is worth less than those wages for the first time on {Midnight(tooLittle):d MMMM yyyy}, is empty on {Midnight(empty):d MMMM yyyy} and ends {-bare[^1]:N0} USDT short. With the guard it covers them on every day, and {guarded[^1]:N0} USDT are left. With all wages in dollars on day one it is {dollars[^1]:N0} USDT.</desc>
            """),
            Text($"Without the guard the money is gone in {Midnight(empty):MMMM}"),
            Text($"USDT, treasury in ether opened on {start:d MMMM yyyy}"),
            Text($"""
            {Plans(payroll, Across, Y)}
            <circle cx="{X(empty):0.0}" cy="{Y(bare[empty]):0.0}" r="7" fill="#d4380d" stroke="#fff" stroke-width="2"/>
            <text x="{X(empty) - 14:0.0}" y="{Y(bare[empty]) + 24:0.0}" fill="#191919" text-anchor="end">empty on {Midnight(empty):d MMM yyyy}</text>
            <text x="{_right - 8}" y="{Y(bare[^1]) + 6:0.0}" fill="#191919" text-anchor="end">{-bare[^1]:N0} short</text>
            <text x="{_right}" y="{Y(guarded[level]) - 32:0.0}" fill="#191919" text-anchor="end">all {paydays.Length} wages paid</text>
            """));
    }

    /// <summary>A year in which the coin rose. Every plan pays all wages then, so each line ends in what is left.</summary>
    /// <param name="payroll">What <see cref="PageData.Payroll"/> says about that year.</param>
    public static string PayrollRise(JsonElement payroll)
    {
        double bare = Numbers(payroll.GetProperty("without"))[^1], guarded = Numbers(payroll.GetProperty("money"))[^1], dollars = Numbers(payroll.GetProperty("dollars"))[^1];

        double X(double part) => Across(part * 0.86); // The last part of the width is for the figures.
        double Y(double usdt) => Up(usdt, 0, 350_000);
        string End(double usdt, string colour) => Text(
            $"""<circle cx="{X(1):0.0}" cy="{Y(usdt):0.0}" r="5" fill="{colour}" stroke="#fff" stroke-width="2"/><text x="{X(1) + 11:0.0}" y="{Y(usdt) + 6:0.0}" fill="#191919">{usdt:N0}</text>""");

        return Picture(
            payroll,
            X,
            Y,
            [0, 100, 200, 300],
            _plans,
            Text($"""
            <title id="title">What one treasury is worth under three plans in a year in which ether rose, and the wages it still has to pay</title>
            <desc id="desc">The treasury at every midnight UTC. Under all three plans it covers the wages still to pay on every day. After the last of the {Paydays(payroll).Length} wages {bare:N0} USDT are left without the guard, {guarded:N0} USDT with it, and {dollars:N0} USDT with all wages in dollars on day one.</desc>
            """),
            "When ether rises, the guard keeps part of the gain",
            Text($"USDT, treasury in ether opened on {payroll.GetProperty("start").GetDateTime():d MMMM yyyy}"),
            Text($"""
            {Plans(payroll, X, Y)}
            {End(bare, "#d4380d")}
            {End(dollars, "#0b8a7a")}
            {End(guarded, "#1668c7")}
            """),
            columns: 2);
    }

    /// <summary>The wages still to pay, and what the treasury is worth: without the guard, with it, and with all wages in dollars from the first day.</summary>
    private static string Plans(JsonElement payroll, Func<double, double> x, Func<double, double> y)
    {
        DateTime start = payroll.GetProperty("start").GetDateTime(), end = payroll.GetProperty("end").GetDateTime();
        string Line(string plan)
        {
            double[] money = Numbers(payroll.GetProperty(plan));
            return "M" + string.Join('L', money.Select((usdt, day) => Text($"{x((double)day / (money.Length - 1)):0.0} {y(usdt):0.0}")));
        }

        string wages = Text($"M{_left} {y(WagesLeft(payroll, start)):0.0}") + string.Concat(Paydays(payroll).Select(payday => Text($"H{x((payday - start) / (end - start)):0.0}V{y(WagesLeft(payroll, payday)):0.0}")));
        return Text($"""
            <path d="{wages}H{_left}Z" fill="#191919" fill-opacity=".07"/>
            <path d="{wages}" fill="none" stroke="#191919" stroke-width="2"/>
            <path d="{Line("without")}" fill="none" stroke="#d4380d" stroke-width="3" stroke-linejoin="round"/>
            <path d="{Line("dollars")}" fill="none" {_strokes[3]} stroke-width="3" stroke-linejoin="round"/>
            <path d="{Line("money")}" fill="none" stroke="#1668c7" stroke-width="3" stroke-linejoin="round"/>
            """);
    }

    private static DateTime[] Paydays(JsonElement payroll) => [.. payroll.GetProperty("paydays").EnumerateArray().Select(day => day.GetDateTime())];

    private static double WagesLeft(JsonElement payroll, DateTime at) => payroll.GetProperty("wage").GetDouble() * Paydays(payroll).Count(payday => payday > at);

    /// <summary>
    /// What the pictures have in common. A phone shows a README about 360 pixels wide. There this type is still 10 pixels high.
    /// <paramref name="x"/> takes a part of the year, from 0 to 1, and <paramref name="y"/> an amount.
    /// </summary>
    private static string Picture(JsonElement year, Func<double, double> x, Func<double, double> y, int[] thousands, string[] legend, string description, string heading, string unit, string lines, int columns = 1)
    {
        DateTime start = year.GetProperty("start").GetDateTime(), end = year.GetProperty("end").GetDateTime();
        double Month(int month) => x((start.AddMonths(month) - start) / (end - start));
        IEnumerable<string> grid = thousands.Select(thousand => Text(
            $"""<path d="M{_left} {y(thousand * 1000):0.0}H{_right}" stroke="#e4e4e4"/><text x="{_left - 8}" y="{y(thousand * 1000) + 6:0.0}" fill="#666" text-anchor="end">{(thousand == 0 ? "0" : $"{thousand}k")}</text>"""));
        IEnumerable<string> months = new[] { 0, 3, 6, 9 }.Select(month => Text(
            $"""<text x="{Month(month):0.0}" y="{_bottom + 25}" fill="#666" text-anchor="{(month == 0 ? "start" : "middle")}">{start.AddMonths(month):MMM yyyy}</text>"""));
        // One column fills the corner that every line leaves empty, two stand above all lines.
        (double X, double Y) Place(int row) => columns == 1 ? (300, _top + 24 + (26 * row)) : (_left + 10 + (238 * (row % 2)), _top + (26 * (row / 2)));
        IEnumerable<string> names = legend.Zip(_strokes, (name, stroke) => (name, stroke)).Select((line, row) => Text(
            $"""<path d="M{Place(row).X} {Place(row).Y}h26" {line.stroke} stroke-width="3"/><text x="{Place(row).X + 36}" y="{Place(row).Y + 6}" fill="#191919">{line.name}</text>"""));

        return Text($"""
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 420" width="600" height="420" font-family="system-ui, -apple-system, 'Segoe UI', sans-serif" font-size="17" role="img" aria-labelledby="title desc">
            {description}
            <rect width="600" height="420" fill="#fff"/>
            <text x="12" y="28" fill="#191919" font-size="19" font-weight="600">{heading}</text>
            <text x="12" y="54" fill="#666">{unit}</text>
            {string.Join('\n', grid.Concat(months).Concat(names))}
            {lines}
            </svg>

            """);
    }

    private static double Across(double part) => _left + ((_right - _left) * part);

    private static double Up(double usdt, double lowest, double highest) => _bottom - ((_bottom - _top) * (usdt - lowest) / (highest - lowest));

    /// <summary>The values up to the end of a line; after that there is none.</summary>
    private static double[] Numbers(JsonElement values) => [.. values.EnumerateArray().Where(value => value.ValueKind == JsonValueKind.Number).Select(value => value.GetDouble())];

    private static string Text(FormattableString text) => text.ToString(CultureInfo.InvariantCulture).ReplaceLineEndings("\n");
}
