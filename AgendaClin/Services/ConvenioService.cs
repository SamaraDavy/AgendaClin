using AgendaClin.DTOs;
using AgendaClin.Models;
using AgendaClin.Repositories;

namespace AgendaClin.Services;

public class ConvenioService(IConvenioRepository repository) : IConvenioService
{
    public async Task<List<ConvenioDto>> ListarTodos(CancellationToken ct) =>
        (await repository.ListarTodos(ct)).ConvertAll(Mapear);

    public Task<ConvenioDto> Criar(ConvenioEntrada entrada, CancellationToken ct) =>
        Salvar(new Convenio(), entrada, ct);

    public async Task<ConvenioDto> Atualizar(int id, ConvenioEntrada entrada, CancellationToken ct)
    {
        var item = await repository.Buscar(id, ct) ?? throw new RegraException(404, "Cadastro não encontrado.");
        return await Salvar(item, entrada, ct);
    }

    private async Task<ConvenioDto> Salvar(Convenio item, ConvenioEntrada entrada, CancellationToken ct)
    {
        item.Nome = entrada.Nome.Trim();
        if (item.Id == 0) repository.Adicionar(item);
        await repository.Salvar(ct);
        return Mapear(item);
    }

    private static ConvenioDto Mapear(Convenio item) => new(item.Id, item.Nome);
}
