using System.ComponentModel.DataAnnotations;
using AgendaClin.Data;
using AgendaClin.Enums;
using AgendaClin.Models;
using AgendaClin.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using MySqlConnector;

namespace AgendaClin.Controllers;

public record RecepcionistaDto(int Id, string Nome, string Login);
public record RecepcionistaEntrada(
    [Required, StringLength(120)] string Nome,
    [Required, StringLength(100)] string Login,
    [StringLength(256)] string? Senha);

[ApiController, Route("api/usuarios"), Authorize(Roles = nameof(PerfilUsuario.Administrador))]
public class UsuariosController(AppDbContext db, IPasswordHasher<Usuario> hasher) : ControllerBase
{
    private IQueryable<Usuario> Recepcao => db.Usuarios.Where(u => u.Perfil == PerfilUsuario.Recepcao);

    [HttpGet]
    public Task<List<RecepcionistaDto>> Listar(CancellationToken ct) =>
        Recepcao.OrderBy(u => u.Nome).Select(u => new RecepcionistaDto(u.Id, u.Nome, u.Login)).ToListAsync(ct);

    [HttpPost]
    public Task<RecepcionistaDto> Criar(RecepcionistaEntrada entrada, CancellationToken ct) =>
        Salvar(new Usuario { Perfil = PerfilUsuario.Recepcao }, entrada, ct);

    [HttpPut("{id:int}")]
    public async Task<RecepcionistaDto> Editar(int id, RecepcionistaEntrada entrada, CancellationToken ct)
    {
        var usuario = await Recepcao.SingleOrDefaultAsync(u => u.Id == id, ct)
            ?? throw new RegraException(404, "Recepcionista não encontrado.");
        return await Salvar(usuario, entrada, ct);
    }

    private async Task<RecepcionistaDto> Salvar(Usuario usuario, RecepcionistaEntrada entrada, CancellationToken ct)
    {
        usuario.Nome = entrada.Nome.Trim();
        usuario.Login = entrada.Login.Trim().ToLowerInvariant();
        if (usuario.Login.Any(char.IsWhiteSpace))
            throw new RegraException(400, "O login não pode conter espaços.");

        if (usuario.Id == 0 || !string.IsNullOrEmpty(entrada.Senha))
        {
            if (string.IsNullOrWhiteSpace(entrada.Senha) || entrada.Senha.Length < 12)
                throw new RegraException(400, "Informe uma senha de 12 a 256 caracteres.");
            usuario.SenhaHash = hasher.HashPassword(usuario, entrada.Senha);
        }
        if (usuario.Id == 0) db.Usuarios.Add(usuario);
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException ex) when (ex.InnerException is MySqlException { Number: 1062 })
        {
            throw new RegraException(409, "Esse login já está em uso.");
        }
        return new(usuario.Id, usuario.Nome, usuario.Login);
    }
}
