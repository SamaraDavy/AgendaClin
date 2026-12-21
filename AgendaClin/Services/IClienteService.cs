using AgendaClin.DTOs;

namespace AgendaClin.Services;

public interface IClienteService
{
    Task<List<ClienteDto>> ListarTodos(CancellationToken ct);
    Task<ClienteDto> Criar(ClienteEntrada entrada, CancellationToken ct);
    Task<ClienteDto> Atualizar(int id, ClienteEntrada entrada, CancellationToken ct);
}
