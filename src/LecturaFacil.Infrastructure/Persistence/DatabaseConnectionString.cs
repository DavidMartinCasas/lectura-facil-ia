// SPDX-License-Identifier: Apache-2.0
using System.Data.Common;
using Npgsql;

namespace LecturaFacil.Infrastructure.Persistence;

/// <summary>
/// Construye la cadena de conexión a partir de una base sin credenciales y de las credenciales por separado.
/// <see cref="NpgsqlConnectionStringBuilder"/> escapa cada valor, así que una contraseña con <c>;</c> o <c>=</c>
/// no rompe la cadena ni puede inyectar otras claves.
/// <para>
/// También desactiva el cifrado GSSAPI (Kerberos) salvo que la base diga otra cosa: el proyecto no usa Kerberos y, por
/// defecto, Npgsql intenta cargar la librería nativa <c>libgssapi_krb5</c> en cada conexión, que la imagen de la API no
/// trae (sale un aviso en el log y es una carga nativa innecesaria).
/// </para>
/// </summary>
public static class DatabaseConnectionString
{
    public static string Build(string? baseConnectionString, string? database, string? username, string? password)
    {
        var builder = new NpgsqlConnectionStringBuilder(baseConnectionString ?? string.Empty);

        if (string.IsNullOrWhiteSpace(builder.Host))
        {
            throw new InvalidOperationException("The database connection string must define a host.");
        }

        if (!string.IsNullOrEmpty(database))
        {
            builder.Database = database;
        }

        if (!string.IsNullOrEmpty(username))
        {
            builder.Username = username;
        }

        if (!string.IsNullOrEmpty(password))
        {
            builder.Password = password;
        }

        if (!SetsGssEncryptionMode(baseConnectionString))
        {
            builder.GssEncryptionMode = GssEncryptionMode.Disable;
        }

        return builder.ConnectionString;
    }

    /// <summary>
    /// Si la base fija el modo de cifrado GSS. <see cref="NpgsqlConnectionStringBuilder"/> no distingue un valor por
    /// defecto de uno escrito, así que se miran las claves tal como vienen («GSS Encryption Mode» o «GssEncryptionMode»).
    /// </summary>
    private static bool SetsGssEncryptionMode(string? baseConnectionString)
    {
        var keys = new DbConnectionStringBuilder { ConnectionString = baseConnectionString ?? string.Empty }.Keys;
        return keys.Cast<string>().Any(key =>
            string.Equals(key.Replace(" ", string.Empty, StringComparison.Ordinal), nameof(NpgsqlConnectionStringBuilder.GssEncryptionMode), StringComparison.OrdinalIgnoreCase));
    }
}
