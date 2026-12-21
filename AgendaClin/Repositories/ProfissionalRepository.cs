using AgendaClin.Data;
using AgendaClin.Models;
using Microsoft.EntityFrameworkCore;

namespace AgendaClin.Repositories;

public class ProfissionalRepository(AppDbContext db) : IProfissionalRepository
{
    public Task<List<Profissional>> ListarTodos(CancellationToken ct) =>
        db.Profissionais.AsNoTracking().OrderBy(x => x.Nome).ToListAsync(ct);

    public ValueTask<Profissional?> Buscar(int id, CancellationToken ct) => db.Profissionais.FindAsync([id], ct);

    public void Adicionar(Profissional item) => db.Profissionais.Add(item);
    public Task Salvar(CancellationToken ct) => db.SaveChangesAsync(ct);
}
