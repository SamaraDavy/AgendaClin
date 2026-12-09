namespace AgendaClin.Models;

public class Servico
{
    public int Id { get; set; }
    public string Nome { get; set; } = string.Empty;
    public int DuracaoMinutos { get; set; }

    public List<Agendamento> Agendamentos { get; set; } = new();
}