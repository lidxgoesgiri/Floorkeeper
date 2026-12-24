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
    return 0;
}
catch (Exception error) when (error is UsageException or IOException or JsonException)
{
    Console.Error.WriteLine(error.Message);
    return 1;
}
