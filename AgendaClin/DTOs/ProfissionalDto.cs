using System.ComponentModel.DataAnnotations;

namespace AgendaClin.DTOs;

public record ProfissionalDto(int Id, string Nome, string Especialidade);

public record ProfissionalEntrada([Required, StringLength(120)] string Nome, [Required, StringLength(120)] string Especialidade);
