using AgendaClin.Enums;
using Microsoft.AspNetCore.Identity;
using AgendaClin.DTOs;
using AgendaClin.Models;
using AgendaClin.Repositories;

namespace AgendaClin.Services;

public class UsuarioService(IUsuarioRepository repository, IPasswordHasher<Usuario> hasher) : IUsuarioService
{
    public async Task<List<RecepcionistaDto>> Listar(CancellationToken ct) =>
        (await repository.Listar(ct)).ConvertAll(u => new RecepcionistaDto(u.Id, u.Nome, u.Login, u.Ativo));

    public Task<RecepcionistaDto> Criar(RecepcionistaEntrada entrada, CancellationToken ct) =>
        Salvar(new Usuario { Perfil = PerfilUsuario.Recepcao }, entrada, ct);

    public async Task<RecepcionistaDto> Editar(int id, RecepcionistaEntrada entrada, CancellationToken ct)
    {
        var usuario = await repository.BuscarRecepcionista(id, ct)
            ?? throw new RegraException(404, "Recepcionista não encontrado.");
        return await Salvar(usuario, entrada, ct);
    }

    public async Task<RecepcionistaDto> AlterarStatus(int id, StatusUsuarioEntrada entrada, CancellationToken ct)
    {
        if (entrada.Ativo is not bool ativo)
            throw new RegraException(400, "Informe o status da conta.");
        var usuario = await repository.AlterarStatus(id, ativo, ct)
            ?? throw new RegraException(404, "Recepcionista não encontrado.");
        return new(usuario.Id, usuario.Nome, usuario.Login, usuario.Ativo);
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
        if (!await repository.Salvar(usuario, ct))
            throw new RegraException(409, "Esse login já está em uso.");
        return new(usuario.Id, usuario.Nome, usuario.Login, usuario.Ativo);
    }
}
