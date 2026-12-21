using AgendaClin.DTOs;

namespace AgendaClin.Services;

public interface IProfissionalService
{
    Task<List<ProfissionalDto>> ListarTodos(CancellationToken ct);
    Task<ProfissionalDto> Criar(ProfissionalEntrada entrada, CancellationToken ct);
    Task<ProfissionalDto> Atualizar(int id, ProfissionalEntrada entrada, CancellationToken ct);
}
