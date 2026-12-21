using AgendaClin.DTOs;
using AgendaClin.Enums;

namespace AgendaClin.Services;

public interface IAgendaService
{
    Task<IReadOnlyList<AgendamentoDto>> Listar(DateOnly de, DateOnly ate, int? profissional,
        StatusAgendamento? status, CancellationToken ct);
    Task<AgendamentoDto> Obter(int id, CancellationToken ct);
    Task<AgendamentoDto> Agendar(int? id, AgendamentoEntrada entrada, int usuarioId, CancellationToken ct);
    Task<AgendamentoDto> AlterarStatus(int id, StatusAgendamento? status, CancellationToken ct);
}
