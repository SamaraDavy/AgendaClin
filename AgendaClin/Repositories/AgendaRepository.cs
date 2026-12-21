using AgendaClin.Data;
using AgendaClin.Enums;
using AgendaClin.Models;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;

namespace AgendaClin.Repositories;

public class AgendaRepository(AppDbContext db) : IAgendaRepository
{
    private IQueryable<Agendamento> ComCadastros => db.Agendamentos
        .Include(x => x.Cliente).Include(x => x.Profissional)
        .Include(x => x.Servico).Include(x => x.Convenio);

    public Task<List<Agendamento>> Listar(DateTime inicio, DateTime fim, int? profissional,
        StatusAgendamento? status, CancellationToken ct) => ComCadastros.AsNoTracking()
        .Where(x => x.DataHora >= inicio && x.DataHora < fim
            && (profissional == null || x.ProfissionalId == profissional)
            && (status == null || x.Status == status))
        .OrderBy(x => x.DataHora).ThenBy(x => x.Id).ToListAsync(ct);

    public Task<Agendamento?> Buscar(int id, CancellationToken ct) =>
        ComCadastros.SingleOrDefaultAsync(x => x.Id == id, ct);

    public async Task<IDbContextTransaction> IniciarAlteracao(CancellationToken ct)
    {
        var transaction = await db.Database.BeginTransactionAsync(System.Data.IsolationLevel.ReadCommitted, ct);
        try
        {
            // Todas as escritas na agenda passam por esta linha, inclusive entre instâncias.
            var bloqueio = await db.BloqueiosAgenda.FromSqlRaw(
                "SELECT Id FROM BloqueiosAgenda WHERE Id = 1 FOR UPDATE").AsNoTracking().ToListAsync(ct);
            if (bloqueio.Count != 1)
                throw new InvalidOperationException("O controle de concorrência da agenda precisa ser inicializado.");
            return transaction;
        }
        catch
        {
            await transaction.DisposeAsync();
            throw;
        }
    }

    public Task<bool> TemConflito(Agendamento item, CancellationToken ct) =>
        db.Agendamentos.AnyAsync(x => x.Id != item.Id && x.Status != StatusAgendamento.Cancelado
            && (x.ProfissionalId == item.ProfissionalId || x.ClienteId == item.ClienteId)
            && x.DataHora < item.Fim && x.Fim > item.DataHora, ct);

    public void Adicionar(Agendamento item) => db.Agendamentos.Add(item);
    public Task Salvar(CancellationToken ct) => db.SaveChangesAsync(ct);
}
