using System.ComponentModel.DataAnnotations;

namespace AgendaClin.DTOs;

public record ConvenioDto(int Id, string Nome);

public record ConvenioEntrada([Required, StringLength(120)] string Nome);
