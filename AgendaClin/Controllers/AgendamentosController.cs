using System.Security.Claims;
using AgendaClin.DTOs;
using AgendaClin.Enums;
using AgendaClin.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace AgendaClin.Controllers;

[ApiController, Authorize, Route("api/agendamentos")]
public class AgendamentosController(IAgendaService service, HorarioClinica horario) : ControllerBase
{
    [HttpGet]
    public async Task<IReadOnlyList<AgendamentoDto>> Listar(
        DateOnly? de, DateOnly? ate, int? profissionalId, StatusAgendamento? status, CancellationToken ct)
    {
        var inicio = de ?? horario.Hoje;
        return await service.Listar(inicio, ate ?? inicio, profissionalId, status, ct);
    }

    [HttpGet("{id:int}")]
    public Task<AgendamentoDto> Obter(int id, CancellationToken ct) => service.Obter(id, ct);

    [HttpPost]
    public async Task<ActionResult<AgendamentoDto>> Criar(AgendamentoEntrada entrada, CancellationToken ct)
    {
        var item = await service.Agendar(null, entrada, UsuarioId, ct);
        return CreatedAtAction(nameof(Obter), new { id = item.Id }, item);
    }

    [HttpPut("{id:int}")]
    public Task<AgendamentoDto> Editar(int id, AgendamentoEntrada entrada, CancellationToken ct) =>
        service.Agendar(id, entrada, UsuarioId, ct);

    [HttpPatch("{id:int}/status")]
    public Task<AgendamentoDto> AlterarStatus(int id, StatusEntrada entrada, CancellationToken ct) =>
        service.AlterarStatus(id, entrada.Status, ct);

    private int UsuarioId => int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
}
