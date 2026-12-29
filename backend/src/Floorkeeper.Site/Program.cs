using System.Text.Json;
using Floorkeeper.Site;
using Floorkeeper.Tool;

if (args is not [string output])
{
    Console.Error.WriteLine("Usage: <folder for loan.json and payroll.json>");
    return 1;
}

try
{
    await PageData.WriteAsync("entries", output);
    await File.WriteAllTextAsync("entries/loan/chart.svg", Chart.Loan(JsonElement.Parse(await File.ReadAllTextAsync($"{output}/loan.json"))));
    await File.WriteAllTextAsync("entries/payroll/chart.svg", Chart.Payroll(JsonElement.Parse(await File.ReadAllTextAsync($"{output}/payroll.json"))));
    await File.WriteAllTextAsync("entries/payroll/chart-2023.svg", Chart.PayrollRise(PageData.Payroll("entries/payroll", "eth-2023")));
    return 0;
}
catch (Exception error) when (error is UsageException or IOException or JsonException)
{
    Console.Error.WriteLine(error.Message);
    return 1;
}
