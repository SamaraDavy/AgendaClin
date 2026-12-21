using AgendaClin.Models;

namespace AgendaClin.Repositories;

public interface IClienteRepository
{
    Task<List<Cliente>> ListarTodos(CancellationToken ct);
    ValueTask<Cliente?> Buscar(int id, CancellationToken ct);
    void Adicionar(Cliente item);
    Task Salvar(CancellationToken ct);
}
