using AgendaClin.Enums;

namespace AgendaClin.Models;

public class Usuario
{
    public int Id { get; set; }
    public string Nome { get; set; } = string.Empty;
    public string Login { get; set; } = string.Empty;
    public string SenhaHash { get; set; } = string.Empty;
    public PerfilUsuario Perfil { get; set; }
    public bool Ativo { get; set; } = true;
    public int VersaoAcesso { get; set; }

    public List<Agendamento> Agendamentos { get; set; } = new();
}