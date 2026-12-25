using System.Globalization;
using System.Text.Json;

namespace Floorkeeper.Site;

/// <summary>The picture at the top of the loan README: a year of bitcoin, and the price at which the lender sells, without the guard and with it.</summary>
internal static class Chart
{
    private const double _left = 52, _right = 588, _top = 84, _bottom = 384, _lowest = 40_000, _highest = 130_000;

    /// <param name="loan">What <see cref="PageData"/> wrote to <c>loan.json</c>.</param>
    public static string Draw(JsonElement loan)
    {
        JsonElement without = loan.GetProperty("without");
        double[] price = Numbers(loan.GetProperty("price")), bare = Numbers(without.GetProperty("floor")), guarded = Numbers(loan.GetProperty("floor"));
        DateTime start = loan.GetProperty("start").GetDateTime(), end = loan.GetProperty("end").GetDateTime(), sold = without.GetProperty("soldAt").GetDateTime();

        double X(int check) => _left + ((_right - _left) * check / (price.Length - 1));
        double Month(int month) => _left + ((_right - _left) * ((start.AddMonths(month) - start) / (end - start)));
        // One point a day is as fine as the picture can show.
        string Line(double[] values) => "M" + string.Join('L',
            from check in Enumerable.Range(0, values.Length)
            where check % 6 == 0 || check == values.Length - 1
            select Text($"{X(check):0.0} {Y(values[check]):0.0}"));
        IEnumerable<string> grid = new[] { 40, 70, 100, 130 }.Select(thousand => Text(
            $"""<path d="M{_left} {Y(thousand * 1000):0.0}H{_right}" stroke="#e4e4e4"/><text x="{_left - 8}" y="{Y(thousand * 1000) + 6:0.0}" fill="#666" text-anchor="end">{thousand}k</text>"""));
        IEnumerable<string> months = new[] { 0, 3, 6, 9 }.Select(month => Text(
            $"""<text x="{Month(month):0.0}" y="{_bottom + 25}" fill="#666" text-anchor="{(month == 0 ? "start" : "middle")}">{start.AddMonths(month):MMM yyyy}</text>"""));
        // The corner that bitcoin leaves empty when it falls below 100k.
        IEnumerable<string> legend = new[] { ("#191919", "Bitcoin"), ("#d4380d", "Liquidation price, no guard"), ("#1668c7", "Liquidation price, guard on") }.Select((line, row) => Text(
            $"""<path d="M300 {_top + 24 + (26 * row)}h26" stroke="{line.Item1}" stroke-width="3"/><text x="336" y="{_top + 30 + (26 * row)}" fill="#191919">{line.Item2}</text>"""));

        int level = price.Length * 78 / 100; // In July both lines run level, with room for a word between them.

        // A phone shows the README about 360 pixels wide. There this type is still 10 pixels high.
        return Text($"""
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 420" width="600" height="420" font-family="system-ui, -apple-system, 'Segoe UI', sans-serif" font-size="17" role="img" aria-labelledby="title desc">
            <title id="title">The liquidation price of one bitcoin loan without the guard and with it</title>
            <desc id="desc">Bitcoin falls from {price[0]:N0} to {price.Min():N0} USDT. Without the guard the lender sells on {sold:d MMMM yyyy}. With the guard the liquidation price moves down with bitcoin and is never reached.</desc>
            <rect width="600" height="420" fill="#fff"/>
            <text x="12" y="28" fill="#191919" font-size="19" font-weight="600">The guard moves the liquidation price down</text>
            <text x="12" y="54" fill="#666">USDT for one bitcoin, loan opened on {start:d MMMM yyyy}</text>
            {string.Join('\n', grid.Concat(months).Concat(legend))}
            <path d="{Line(price)}" fill="none" stroke="#191919" stroke-width="2" stroke-linejoin="round"/>
            <path d="{Line(bare)}" fill="none" stroke="#d4380d" stroke-width="3"/>
            <path d="{Line(guarded)}" fill="none" stroke="#1668c7" stroke-width="3" stroke-linejoin="round"/>
            <circle cx="{X(bare.Length - 1):0.0}" cy="{Y(bare[^1]):0.0}" r="7" fill="#d4380d" stroke="#fff" stroke-width="2"/>
            <text x="{X(bare.Length - 1) - 14:0.0}" y="{Y(bare[^1]) - 11:0.0}" fill="#191919" text-anchor="end">sold {sold:d MMM yyyy}</text>
            <text x="{X(level):0.0}" y="{Y(guarded[level]) - 14:0.0}" fill="#191919" text-anchor="middle">not sold</text>
            </svg>

            """);
    }

    private static double Y(double usdt) => _bottom - ((_bottom - _top) * (usdt - _lowest) / (_highest - _lowest));

    /// <summary>The values up to the end of the loan; after that there is none.</summary>
    private static double[] Numbers(JsonElement values) => [.. values.EnumerateArray().Where(value => value.ValueKind == JsonValueKind.Number).Select(value => value.GetDouble())];

    private static string Text(FormattableString text) => text.ToString(CultureInfo.InvariantCulture).ReplaceLineEndings("\n");
}
