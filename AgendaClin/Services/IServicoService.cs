using AgendaClin.DTOs;

namespace AgendaClin.Services;

public interface IServicoService
{
    Task<List<ServicoDto>> ListarTodos(CancellationToken ct);
    Task<ServicoDto> Criar(ServicoEntrada entrada, CancellationToken ct);
    Task<ServicoDto> Atualizar(int id, ServicoEntrada entrada, CancellationToken ct);
}
