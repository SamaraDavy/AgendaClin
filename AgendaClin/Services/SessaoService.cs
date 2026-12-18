using AgendaClin.Models;
using AgendaClin.Repositories;
using Microsoft.AspNetCore.Identity;

namespace AgendaClin.Services;

public class SessaoService(UsuariosRepository usuarios, IPasswordHasher<Usuario> hasher)
{
    private static readonly Usuario Referencia = new();
    private static readonly string HashReferencia =
        new PasswordHasher<Usuario>().HashPassword(Referencia, Guid.NewGuid().ToString("N"));

    public async Task<Usuario?> Autenticar(string login, string senha, CancellationToken ct)
    {
        var usuario = await usuarios.Buscar(login.Trim().ToLowerInvariant(), ct);
        var resultado = hasher.VerifyHashedPassword(usuario ?? Referencia, usuario?.SenhaHash ?? HashReferencia, senha);
        return resultado == PasswordVerificationResult.Failed ? null : usuario;
    }
}
