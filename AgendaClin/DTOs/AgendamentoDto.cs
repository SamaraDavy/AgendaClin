using System.ComponentModel.DataAnnotations;
using AgendaClin.Enums;

namespace AgendaClin.DTOs;

public record AgendamentoEntrada(
    [Range(1, int.MaxValue)] int? ClienteId,
    [Range(1, int.MaxValue)] int ProfissionalId,
    [Range(1, int.MaxValue)] int ServicoId,
    [Range(1, int.MaxValue)] int? ConvenioId,
    [Required, RegularExpression(@"\d{4}-\d{2}-\d{2}T\d{2}:\d{2}")] string Inicio,
    ClienteEntrada? NovoPaciente = null);

public record StatusEntrada(StatusAgendamento? Status);

public record AgendamentoDto(
    int Id, string Inicio, string Fim, StatusAgendamento Status,
    ClienteDto Cliente, ProfissionalDto Profissional, ServicoDto Servico, ConvenioDto? Convenio);
