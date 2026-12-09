using AgendaClin.Enums;
using AgendaClin.Models;
using AgendaClin.Enums;

namespace AgendaClin.Models;

public class Agendamento
{
    public int Id { get; set; }
    public DateTime DataHora { get; set; }
    public StatusAgendamento Status { get; set; } = StatusAgendamento.Agendado;

    public int ClienteId { get; set; }
    public Cliente? Cliente { get; set; }

    public int ProfissionalId { get; set; }
    public Profissional? Profissional { get; set; }

    public int ServicoId { get; set; }
    public Servico? Servico { get; set; }

    public int ConvenioId { get; set; }
    public Convenio? Convenio { get; set; }

    public int UsuarioId { get; set; }
    public Usuario? Usuario { get; set; }
}