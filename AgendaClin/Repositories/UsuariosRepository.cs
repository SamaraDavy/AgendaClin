using AgendaClin.Data;
using AgendaClin.Models;
using Microsoft.EntityFrameworkCore;

namespace AgendaClin.Repositories;

public class UsuariosRepository(AppDbContext db)
{
    public Task<Usuario?> Buscar(string login, CancellationToken ct) =>
        db.Usuarios.AsNoTracking().SingleOrDefaultAsync(x => x.Login == login, ct);
}
