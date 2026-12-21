using AgendaClin.Data;
using AgendaClin.Models;
using Microsoft.EntityFrameworkCore;

namespace AgendaClin.Repositories;

public class ClienteRepository(AppDbContext db) : IClienteRepository
{
    public Task<List<Cliente>> ListarTodos(CancellationToken ct) =>
        db.Clientes.AsNoTracking().OrderBy(x => x.Nome).ToListAsync(ct);

    public ValueTask<Cliente?> Buscar(int id, CancellationToken ct) => db.Clientes.FindAsync([id], ct);

    public void Adicionar(Cliente item) => db.Clientes.Add(item);
    public Task Salvar(CancellationToken ct) => db.SaveChangesAsync(ct);
}
