using AgendaClin.Models;
using Microsoft.EntityFrameworkCore;

namespace AgendaClin.Data;

public class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    public DbSet<Cliente> Clientes => Set<Cliente>();
    public DbSet<Profissional> Profissionais => Set<Profissional>();
    public DbSet<Servico> Servicos => Set<Servico>();
    public DbSet<Convenio> Convenios => Set<Convenio>();
    public DbSet<Usuario> Usuarios => Set<Usuario>();
    public DbSet<Agendamento> Agendamentos => Set<Agendamento>();
    public DbSet<BloqueioAgenda> BloqueiosAgenda => Set<BloqueioAgenda>();

    protected override void OnModelCreating(ModelBuilder model)
    {
        model.Entity<Usuario>().Property(x => x.Login).HasMaxLength(100);
        model.Entity<Usuario>().HasIndex(x => x.Login).IsUnique();
        model.Entity<Usuario>().Property(x => x.Nome).HasMaxLength(120);
        model.Entity<Usuario>().Property(x => x.SenhaHash).HasMaxLength(256);
        model.Entity<Cliente>().Property(x => x.Nome).HasMaxLength(120);
        model.Entity<Cliente>().Property(x => x.Telefone).HasMaxLength(32);
        model.Entity<Profissional>().Property(x => x.Nome).HasMaxLength(120);
        model.Entity<Profissional>().Property(x => x.Especialidade).HasMaxLength(120);
        model.Entity<Servico>().Property(x => x.Nome).HasMaxLength(120);
        model.Entity<Convenio>().Property(x => x.Nome).HasMaxLength(120);
        model.Entity<Agendamento>().HasIndex(x => new { x.ProfissionalId, x.DataHora, x.Fim });
        model.Entity<Agendamento>().HasIndex(x => new { x.ClienteId, x.DataHora, x.Fim });
        model.Entity<Agendamento>().HasIndex(x => x.DataHora);
        model.Entity<BloqueioAgenda>().HasData(new BloqueioAgenda { Id = 1 });

        foreach (var fk in model.Model.GetEntityTypes().SelectMany(e => e.GetForeignKeys()))
            fk.DeleteBehavior = DeleteBehavior.Restrict;
    }
}
