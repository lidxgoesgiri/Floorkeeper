using System.Diagnostics;

namespace Floorkeeper.Tests.Repo;

internal static class DotnetCommand
{
    /// <summary>Runs <c>dotnet</c> in the backend folder and fails the test with its output when it does not succeed.</summary>
    public static async Task RunAsync(params string[] arguments)
    {
        ProcessStartInfo start = new("dotnet", arguments)
        {
            WorkingDirectory = Backend(),
            RedirectStandardOutput = true,
            RedirectStandardError = true,
        };

        // Build servers outlive the command and keep its output open, which would hang the reads below.
        start.Environment["MSBUILDDISABLENODEREUSE"] = "1";
        start.Environment["UseSharedCompilation"] = "false";

        using Process process = Process.Start(start)!;
        Task<string> output = process.StandardOutput.ReadToEndAsync();
        Task<string> errors = process.StandardError.ReadToEndAsync();
        await process.WaitForExitAsync();
        Assert.True(process.ExitCode == 0, $"dotnet {string.Join(' ', arguments)}\n{await output}\n{await errors}");
    }

    private static string Backend()
    {
        DirectoryInfo? folder = new(AppContext.BaseDirectory);
        while (folder is not null && !File.Exists(Path.Combine(folder.FullName, "Floorkeeper.slnx")))
        {
            folder = folder.Parent;
        }

        return folder?.FullName ?? throw new InvalidOperationException("Floorkeeper.slnx was not found above the test folder.");
    }
}
