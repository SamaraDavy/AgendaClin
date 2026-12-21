namespace AgendaClin.DTOs;

public record ConfiguracaoDto(string FusoHorario, int InicioExpediente, int FimExpediente, string Hoje);
