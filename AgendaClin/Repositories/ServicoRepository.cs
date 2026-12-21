using AgendaClin.Data;
using AgendaClin.Models;
using Microsoft.EntityFrameworkCore;

namespace AgendaClin.Repositories;

public class ServicoRepository(AppDbContext db) : IServicoRepository
{
    public Task<List<Servico>> ListarTodos(CancellationToken ct) =>
        db.Servicos.AsNoTracking().OrderBy(x => x.Nome).ToListAsync(ct);

    public ValueTask<Servico?> Buscar(int id, CancellationToken ct) => db.Servicos.FindAsync([id], ct);

    public void Adicionar(Servico item) => db.Servicos.Add(item);
    public Task Salvar(CancellationToken ct) => db.SaveChangesAsync(ct);
}
