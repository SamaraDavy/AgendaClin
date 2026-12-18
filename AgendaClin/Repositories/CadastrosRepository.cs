using AgendaClin.Data;
using Microsoft.EntityFrameworkCore;

namespace AgendaClin.Repositories;

public class CadastrosRepository(AppDbContext db)
{
    public IQueryable<T> Consultar<T>() where T : class => db.Set<T>().AsNoTracking();

    public ValueTask<T?> Buscar<T>(int id, CancellationToken ct) where T : class =>
        db.Set<T>().FindAsync([id], ct);

    public async Task Salvar<T>(T item, CancellationToken ct) where T : class
    {
        if (db.Entry(item).State == EntityState.Detached)
            db.Set<T>().Add(item);
        await db.SaveChangesAsync(ct);
    }
}
