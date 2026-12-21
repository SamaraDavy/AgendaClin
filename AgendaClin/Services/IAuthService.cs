using AgendaClin.Models;

namespace AgendaClin.Services;

public interface IAuthService
{
    Task<Usuario?> Autenticar(string login, string senha, CancellationToken ct);
}
