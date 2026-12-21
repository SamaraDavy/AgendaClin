using AgendaClin.DTOs;
using AgendaClin.Models;
using AgendaClin.Repositories;

namespace AgendaClin.Services;

public class ClienteService(IClienteRepository repository) : IClienteService
{
    public async Task<List<ClienteDto>> ListarTodos(CancellationToken ct) =>
        (await repository.ListarTodos(ct)).ConvertAll(Mapear);

    public Task<ClienteDto> Criar(ClienteEntrada entrada, CancellationToken ct) =>
        Salvar(new Cliente(), entrada, ct);

    public async Task<ClienteDto> Atualizar(int id, ClienteEntrada entrada, CancellationToken ct)
    {
        var item = await repository.Buscar(id, ct) ?? throw new RegraException(404, "Cadastro não encontrado.");
        return await Salvar(item, entrada, ct);
    }

    private async Task<ClienteDto> Salvar(Cliente item, ClienteEntrada entrada, CancellationToken ct)
    {
        item.Nome = entrada.Nome.Trim();
        item.Telefone = entrada.Telefone.Trim();
        if (item.Id == 0) repository.Adicionar(item);
        await repository.Salvar(ct);
        return Mapear(item);
    }

    private static ClienteDto Mapear(Cliente item) => new(item.Id, item.Nome, item.Telefone);
}
