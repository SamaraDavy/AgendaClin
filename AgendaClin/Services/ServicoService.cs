using AgendaClin.DTOs;
using AgendaClin.Models;
using AgendaClin.Repositories;

namespace AgendaClin.Services;

public class ServicoService(IServicoRepository repository) : IServicoService
{
    public async Task<List<ServicoDto>> ListarTodos(CancellationToken ct) =>
        (await repository.ListarTodos(ct)).ConvertAll(Mapear);

    public Task<ServicoDto> Criar(ServicoEntrada entrada, CancellationToken ct) =>
        Salvar(new Servico(), entrada, ct);

    public async Task<ServicoDto> Atualizar(int id, ServicoEntrada entrada, CancellationToken ct)
    {
        var item = await repository.Buscar(id, ct) ?? throw new RegraException(404, "Cadastro não encontrado.");
        return await Salvar(item, entrada, ct);
    }

    private async Task<ServicoDto> Salvar(Servico item, ServicoEntrada entrada, CancellationToken ct)
    {
        if (entrada.DuracaoMinutos % 15 != 0)
            throw new RegraException(400, "Informe uma duração em múltiplos de 15 minutos.");
        item.Nome = entrada.Nome.Trim();
        item.DuracaoMinutos = entrada.DuracaoMinutos;
        if (item.Id == 0) repository.Adicionar(item);
        await repository.Salvar(ct);
        return Mapear(item);
    }

    private static ServicoDto Mapear(Servico item) => new(item.Id, item.Nome, item.DuracaoMinutos);
}
