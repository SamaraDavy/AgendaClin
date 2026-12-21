using System.ComponentModel.DataAnnotations;

namespace AgendaClin.DTOs;

public record ServicoDto(int Id, string Nome, int DuracaoMinutos);

public record ServicoEntrada([Required, StringLength(120)] string Nome, [Range(15, 480)] int DuracaoMinutos);
