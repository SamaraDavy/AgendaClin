using AgendaClin.DTOs;

namespace AgendaClin.Services;

public interface IUsuarioService
{
    Task<List<RecepcionistaDto>> Listar(CancellationToken ct);
    Task<RecepcionistaDto> Criar(RecepcionistaEntrada entrada, CancellationToken ct);
    Task<RecepcionistaDto> AlterarStatus(int id, StatusUsuarioEntrada entrada, CancellationToken ct);
    Task<RecepcionistaDto> Editar(int id, RecepcionistaEntrada entrada, CancellationToken ct);
}
