using System.ComponentModel.DataAnnotations;
using AgendaClin.Enums;

namespace AgendaClin.DTOs;

public record LoginDto([Required, StringLength(100)] string Login, [Required, StringLength(256)] string Senha);
public record SessaoDto(string Nome, PerfilUsuario Perfil);
public record ClienteDto(int Id, string Nome, string Telefone);
public record ProfissionalDto(int Id, string Nome, string Especialidade);
public record ServicoDto(int Id, string Nome, int DuracaoMinutos);
public record ConvenioDto(int Id, string Nome);

public record ClienteEntrada([Required, StringLength(120)] string Nome, [Required, StringLength(32)] string Telefone);
public record ProfissionalEntrada([Required, StringLength(120)] string Nome, [Required, StringLength(120)] string Especialidade);
public record ServicoEntrada([Required, StringLength(120)] string Nome, [Range(15, 480)] int DuracaoMinutos);
public record ConvenioEntrada([Required, StringLength(120)] string Nome);

public record AgendamentoEntrada(
    [Range(1, int.MaxValue)] int ClienteId,
    [Range(1, int.MaxValue)] int ProfissionalId,
    [Range(1, int.MaxValue)] int ServicoId,
    [Range(1, int.MaxValue)] int? ConvenioId,
    [Required, RegularExpression(@"\d{4}-\d{2}-\d{2}T\d{2}:\d{2}")] string Inicio);
public record StatusEntrada(StatusAgendamento? Status);
public record AgendamentoDto(
    int Id, string Inicio, string Fim, StatusAgendamento Status,
    ClienteDto Cliente, ProfissionalDto Profissional, ServicoDto Servico, ConvenioDto? Convenio);
public record ConfiguracaoDto(string FusoHorario, int InicioExpediente, int FimExpediente, string Hoje);
