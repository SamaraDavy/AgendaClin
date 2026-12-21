using AgendaClin.DTOs;

namespace AgendaClin.Services;

public interface IConvenioService
{
    Task<List<ConvenioDto>> ListarTodos(CancellationToken ct);
    Task<ConvenioDto> Criar(ConvenioEntrada entrada, CancellationToken ct);
    Task<ConvenioDto> Atualizar(int id, ConvenioEntrada entrada, CancellationToken ct);
}
