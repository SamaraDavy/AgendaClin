using AgendaClin.Enums;
using MySqlConnector;
using AgendaClin.Data;
using AgendaClin.Models;
using Microsoft.EntityFrameworkCore;

namespace AgendaClin.Repositories;

public class UsuarioRepository(AppDbContext db) : IUsuarioRepository
{
    private IQueryable<Usuario> Recepcao => db.Usuarios.Where(u => u.Perfil == PerfilUsuario.Recepcao);

    public Task<Usuario?> BuscarPorId(int id, CancellationToken ct) =>
        db.Usuarios.AsNoTracking().SingleOrDefaultAsync(u => u.Id == id, ct);

    public Task<Usuario?> Buscar(string login, CancellationToken ct) =>
        db.Usuarios.AsNoTracking().SingleOrDefaultAsync(x => x.Login == login, ct);

    public Task<Usuario?> BuscarRecepcionista(int id, CancellationToken ct) =>
        Recepcao.SingleOrDefaultAsync(u => u.Id == id, ct);

    public Task<List<Usuario>> Listar(CancellationToken ct) =>
        Recepcao.AsNoTracking().OrderBy(u => u.Nome).ToListAsync(ct);

    public async Task<Usuario?> AlterarStatus(int id, bool ativo, CancellationToken ct)
    {
        // Alterar o status e revogar as sessões na mesma operação atômica.
        await Recepcao.Where(u => u.Id == id && u.Ativo != ativo)
            .ExecuteUpdateAsync(setters => setters
                .SetProperty(u => u.Ativo, ativo)
                .SetProperty(u => u.VersaoAcesso, u => u.VersaoAcesso + 1), ct);
        return await Recepcao.AsNoTracking().SingleOrDefaultAsync(u => u.Id == id, ct);
    }

    public async Task<bool> Salvar(Usuario usuario, CancellationToken ct)
    {
        if (usuario.Id == 0) db.Usuarios.Add(usuario);
        try
        {
            await db.SaveChangesAsync(ct);
            return true;
        }
        catch (DbUpdateException ex) when (ex.InnerException is MySqlException { Number: 1062 })
        {
            return false;
        }
    }
}
