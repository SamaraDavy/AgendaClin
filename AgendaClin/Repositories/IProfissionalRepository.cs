using AgendaClin.Models;

namespace AgendaClin.Repositories;

public interface IProfissionalRepository
{
    Task<List<Profissional>> ListarTodos(CancellationToken ct);
    ValueTask<Profissional?> Buscar(int id, CancellationToken ct);
    void Adicionar(Profissional item);
    Task Salvar(CancellationToken ct);
}
