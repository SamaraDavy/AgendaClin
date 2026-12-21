using AgendaClin.Models;

namespace AgendaClin.Repositories;

public interface IServicoRepository
{
    Task<List<Servico>> ListarTodos(CancellationToken ct);
    ValueTask<Servico?> Buscar(int id, CancellationToken ct);
    void Adicionar(Servico item);
    Task Salvar(CancellationToken ct);
}
