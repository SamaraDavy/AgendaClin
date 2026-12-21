using AgendaClin.Models;

namespace AgendaClin.Repositories;

public interface IConvenioRepository
{
    Task<List<Convenio>> ListarTodos(CancellationToken ct);
    ValueTask<Convenio?> Buscar(int id, CancellationToken ct);
    void Adicionar(Convenio item);
    Task Salvar(CancellationToken ct);
}
