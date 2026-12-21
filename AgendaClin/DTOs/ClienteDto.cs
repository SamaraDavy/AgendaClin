using System.ComponentModel.DataAnnotations;

namespace AgendaClin.DTOs;

public record ClienteDto(int Id, string Nome, string Telefone);

public record ClienteEntrada([Required, StringLength(120)] string Nome, [Required, StringLength(32)] string Telefone);
