using AgendaClin.Models;
using AgendaClin.Enums;
using Microsoft.EntityFrameworkCore.Storage;

namespace AgendaClin.Repositories;

public interface IAgendaRepository
{
    Task<List<Agendamento>> Listar(DateTime inicio, DateTime fim, int? profissional,
        StatusAgendamento? status, CancellationToken ct);
    Task<Agendamento?> Buscar(int id, CancellationToken ct);
    Task<IDbContextTransaction> IniciarAlteracao(CancellationToken ct);
    Task<bool> TemConflito(Agendamento item, CancellationToken ct);
    void Adicionar(Agendamento item);
    Task Salvar(CancellationToken ct);
}
