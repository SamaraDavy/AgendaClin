using System.ComponentModel.DataAnnotations;

namespace AgendaClin.DTOs;

public record RecepcionistaDto(int Id, string Nome, string Login);
public record RecepcionistaEntrada(
    [Required, StringLength(120)] string Nome,
    [Required, StringLength(100)] string Login,
    [StringLength(256)] string? Senha);
