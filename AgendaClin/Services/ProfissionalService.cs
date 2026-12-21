using AgendaClin.DTOs;
using AgendaClin.Models;
using AgendaClin.Repositories;

namespace AgendaClin.Services;

public class ProfissionalService(IProfissionalRepository repository) : IProfissionalService
{
    public async Task<List<ProfissionalDto>> ListarTodos(CancellationToken ct) =>
        (await repository.ListarTodos(ct)).ConvertAll(Mapear);

    public Task<ProfissionalDto> Criar(ProfissionalEntrada entrada, CancellationToken ct) =>
        Salvar(new Profissional(), entrada, ct);

    public async Task<ProfissionalDto> Atualizar(int id, ProfissionalEntrada entrada, CancellationToken ct)
    {
        var item = await repository.Buscar(id, ct) ?? throw new RegraException(404, "Cadastro não encontrado.");
        return await Salvar(item, entrada, ct);
    }

    private async Task<ProfissionalDto> Salvar(Profissional item, ProfissionalEntrada entrada, CancellationToken ct)
    {
        item.Nome = entrada.Nome.Trim();
        item.Especialidade = entrada.Especialidade.Trim();
        if (item.Id == 0) repository.Adicionar(item);
        await repository.Salvar(ct);
        return Mapear(item);
    }

    private static ProfissionalDto Mapear(Profissional item) => new(item.Id, item.Nome, item.Especialidade);
}
