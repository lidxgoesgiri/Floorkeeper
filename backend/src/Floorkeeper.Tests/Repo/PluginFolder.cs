namespace Floorkeeper.Tests.Repo;

/// <summary>Builds the plugin with the command from the README, once for the whole class.</summary>
public sealed class PluginFolder : IAsyncLifetime
{
    private readonly DirectoryInfo _root = Directory.CreateTempSubdirectory("floorkeeper-plugin-");

    public string Path => _root.FullName;

    public async Task InitializeAsync()
    {
        await DotnetCommand.RunAsync("tool", "restore");
        await DotnetCommand.RunAsync("build", "src/Floorkeeper.Strategies", "-c", "Release", "-o", Path);
    }

    public Task DisposeAsync()
    {
        _root.Delete(recursive: true);
        return Task.CompletedTask;
    }
}
