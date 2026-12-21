using AgendaClin.Data;
using AgendaClin.Models;
using Microsoft.EntityFrameworkCore;

namespace AgendaClin.Repositories;

public class ConvenioRepository(AppDbContext db) : IConvenioRepository
{
    public Task<List<Convenio>> ListarTodos(CancellationToken ct) =>
        db.Convenios.AsNoTracking().OrderBy(x => x.Nome).ToListAsync(ct);

    public ValueTask<Convenio?> Buscar(int id, CancellationToken ct) => db.Convenios.FindAsync([id], ct);

    public void Adicionar(Convenio item) => db.Convenios.Add(item);
    public Task Salvar(CancellationToken ct) => db.SaveChangesAsync(ct);
}
