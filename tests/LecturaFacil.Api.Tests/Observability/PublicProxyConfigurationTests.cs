// SPDX-License-Identifier: Apache-2.0
using System.Text.RegularExpressions;

namespace LecturaFacil.Api.Tests.Observability;

/// <summary>
/// <c>/metrics</c> no se publica (US-17): el nginx público lo bloquea y la API no expone ningún puerto propio en el
/// compose; solo se llega a ella a través de nginx o desde la red interna de Docker.
/// </summary>
public sealed partial class PublicProxyConfigurationTests
{
    [Fact]
    public void Nginx_BlocksMetricsBeforeAnyOtherLocation()
    {
        var nginx = File.ReadAllText(RepositoryFile("src", "LecturaFacil.Web", "nginx.conf"));

        MetricsBlocked().IsMatch(nginx).ShouldBeTrue("nginx.conf debe tener 'location ^~ /metrics { return 404; }'.");
    }

    [Fact]
    public void Nginx_WhenProxyingToTheApi_ResolvesItsAddressAgainInsteadOfKeepingTheStartupOne()
    {
        var nginx = File.ReadAllText(RepositoryFile("src", "LecturaFacil.Web", "nginx.conf"));

        nginx.ShouldContain("resolver 127.0.0.11");
        nginx.ShouldContain("set $api_upstream http://api:8080;");
        ProxyPass().Matches(nginx).Select(match => match.Groups[1].Value).ShouldAllBe(target => target == "$api_upstream");
        ProxyPass().Matches(nginx).Count.ShouldBe(3);
    }

    [Fact]
    public void Compose_DoesNotPublishAnyPortOfTheApi()
    {
        var compose = File.ReadAllText(RepositoryFile("deploy", "docker-compose.yml"));
        var api = ApiService().Match(compose);

        api.Success.ShouldBeTrue();
        api.Value.ShouldNotContain("ports:");
        api.Value.ShouldNotContain("network_mode: host");
    }

    private static string RepositoryFile(params string[] parts)
    {
        for (var directory = new DirectoryInfo(AppContext.BaseDirectory); directory is not null; directory = directory.Parent)
        {
            var candidate = Path.Combine([directory.FullName, .. parts]);
            if (File.Exists(candidate))
            {
                return candidate;
            }
        }

        throw new FileNotFoundException($"No se encuentra {Path.Combine(parts)}.");
    }

    [GeneratedRegex(@"location\s+\^~\s+/metrics\s*\{\s*return\s+404;\s*\}")]
    private static partial Regex MetricsBlocked();

    [GeneratedRegex(@"proxy_pass\s+([^;]+);")]
    private static partial Regex ProxyPass();

    /// <summary>El bloque del servicio <c>api</c>: desde su nombre hasta el siguiente servicio de primer nivel.</summary>
    [GeneratedRegex(@"^  api:\n(?:(?:    .*)?\n)*", RegexOptions.Multiline)]
    private static partial Regex ApiService();
}
