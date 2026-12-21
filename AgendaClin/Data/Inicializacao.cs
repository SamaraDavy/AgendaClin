using AgendaClin.Enums;
using AgendaClin.Models;
using AgendaClin.Services;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace AgendaClin.Data;

public static class Inicializacao
{
    public static async Task Preparar(WebApplication app)
    {
        await using var scope = app.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        if (app.Configuration.GetValue("Database:MigrateOnStartup", false))
            await db.Database.MigrateAsync();

        var login = app.Configuration["Admin:Login"]?.Trim().ToLowerInvariant();
        var senha = app.Configuration["Admin:Password"];
        var nome = app.Configuration["Admin:Name"]?.Trim();
        if (senha is not null)
        {
            if (string.IsNullOrWhiteSpace(login) || login.Length > 100 || senha.Length is < 12 or > 256 || nome?.Length > 120)
                throw new InvalidOperationException("Configure Admin__Login e uma senha inicial de 12 a 256 caracteres.");

            if (!await db.Usuarios.AnyAsync(x => x.Login == login))
            {
                var usuario = new Usuario
                {
                    Nome = string.IsNullOrWhiteSpace(nome) ? "Administração" : nome,
                    Login = login,
                    Perfil = PerfilUsuario.Administrador
                };
                usuario.SenhaHash = scope.ServiceProvider.GetRequiredService<IPasswordHasher<Usuario>>()
                    .HashPassword(usuario, senha);
                db.Usuarios.Add(usuario);
                await db.SaveChangesAsync();
            }
        }

        var apresentacao = app.Configuration.GetValue("Demo:Apresentacao", false);
        if (apresentacao && !await db.Usuarios.AnyAsync(u => u.Login == "recepcao"))
        {
            var senhaRecepcao = app.Configuration["Demo:SenhaRecepcao"];
            if (string.IsNullOrWhiteSpace(senhaRecepcao) || senhaRecepcao.Length is < 12 or > 256 || senhaRecepcao == senha)
                throw new InvalidOperationException("Configure uma senha exclusiva para a recepção da demonstração.");
            var conta = new Usuario { Nome = "Recepção Demo", Perfil = PerfilUsuario.Recepcao, Login = "recepcao" };
            conta.SenhaHash = scope.ServiceProvider.GetRequiredService<IPasswordHasher<Usuario>>()
                .HashPassword(conta, senhaRecepcao);
            db.Usuarios.Add(conta);
            await db.SaveChangesAsync();
        }

        if (apresentacao || (app.Environment.IsDevelopment() && app.Configuration.GetValue("Demo:Seed", false)))
            await Demonstracao.Criar(db, scope.ServiceProvider.GetRequiredService<HorarioClinica>());
    }
}
