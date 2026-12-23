using AgendaClin.Models;

namespace AgendaClin.Repositories;

public interface IUsuarioRepository
{
    Task<Usuario?> BuscarPorId(int id, CancellationToken ct);
    Task<Usuario?> Buscar(string login, CancellationToken ct);
    Task<Usuario?> BuscarRecepcionista(int id, CancellationToken ct);
    Task<List<Usuario>> Listar(CancellationToken ct);
    Task<Usuario?> AlterarStatus(int id, bool ativo, CancellationToken ct);
    Task<bool> Salvar(Usuario usuario, CancellationToken ct);
}
