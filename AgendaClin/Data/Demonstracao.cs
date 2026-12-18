using AgendaClin.Enums;
using AgendaClin.Models;
using AgendaClin.Services;
using Microsoft.EntityFrameworkCore;

namespace AgendaClin.Data;

internal static class Demonstracao
{
    public static async Task Criar(AppDbContext db, HorarioClinica horario)
    {
        if (await db.Clientes.AnyAsync() || await db.Profissionais.AnyAsync() ||
            await db.Servicos.AnyAsync() || await db.Convenios.AnyAsync())
            return;
        var usuario = await db.Usuarios.OrderBy(x => x.Id).FirstOrDefaultAsync();
        if (usuario is null)
            return;

        string[] nomes = ["Ana Beatriz Lima", "Bruno Martins", "Camila Rodrigues", "Diego Almeida",
            "Elisa Ferreira", "Felipe Costa", "Gabriela Nunes", "Henrique Santos", "Isabela Rocha",
            "João Mendes", "Mariana Lopes", "Rafael Souza", "Sofia Ribeiro"];
        var pacientes = nomes.Select((nome, index) => new Cliente
            { Nome = nome, Telefone = $"(00) 90000-{index + 1:0000}" }).ToArray();
        Profissional[] profissionais =
        [
            new() { Nome = "Dra. Helena Duarte", Especialidade = "Clínica geral" },
            new() { Nome = "Dr. Lucas Ribeiro", Especialidade = "Cardiologia" },
            new() { Nome = "Dra. Beatriz Ramos", Especialidade = "Pediatria" },
            new() { Nome = "Dr. André Martins", Especialidade = "Dermatologia" }
        ];
        Servico[] servicos =
        [
            new() { Nome = "Consulta clínica", DuracaoMinutos = 45 },
            new() { Nome = "Consulta cardiológica", DuracaoMinutos = 45 },
            new() { Nome = "Consulta pediátrica", DuracaoMinutos = 60 },
            new() { Nome = "Retorno", DuracaoMinutos = 30 }
        ];
        Convenio[] convenios = [new() { Nome = "Convênio Vida" }, new() { Nome = "Plano Bem-Estar" }];
        db.AddRange(pacientes);
        db.AddRange(profissionais);
        db.AddRange(servicos);
        db.AddRange(convenios);

        var segunda = horario.Hoje.AddDays(-(((int)horario.Hoje.DayOfWeek + 6) % 7));
        (int Dia, int Hora, int Minuto, int Profissional, StatusAgendamento Status)[] eventos =
        [
            (0, 8, 30, 0, StatusAgendamento.Confirmado), (0, 11, 0, 2, StatusAgendamento.Agendado),
            (1, 9, 0, 1, StatusAgendamento.Confirmado), (1, 13, 0, 3, StatusAgendamento.Agendado),
            (2, 8, 0, 2, StatusAgendamento.Agendado), (2, 10, 0, 0, StatusAgendamento.Confirmado),
            (2, 12, 0, 1, StatusAgendamento.Cancelado), (3, 9, 30, 3, StatusAgendamento.Confirmado),
            (3, 11, 30, 1, StatusAgendamento.Agendado), (4, 8, 30, 2, StatusAgendamento.Agendado),
            (4, 10, 30, 0, StatusAgendamento.Confirmado), (0, 14, 0, 3, StatusAgendamento.Agendado),
            (1, 15, 0, 1, StatusAgendamento.Agendado)
        ];
        for (var i = 0; i < eventos.Length; i++)
        {
            var (dia, hora, minuto, profissional, status) = eventos[i];
            var inicio = segunda.AddDays(dia).ToDateTime(new TimeOnly(hora, minuto));
            var servico = servicos[profissional];
            var fim = inicio.AddMinutes(servico.DuracaoMinutos);
            if (inicio.Hour < horario.Inicio || fim > inicio.Date.AddHours(horario.Fim))
                continue;
            db.Agendamentos.Add(new()
            {
                DataHora = horario.ParaUtc(inicio),
                Fim = horario.ParaUtc(fim),
                Status = status,
                Cliente = pacientes[i],
                Profissional = profissionais[profissional],
                Servico = servico,
                Convenio = i % 3 == 0 ? null : convenios[i % convenios.Length],
                Usuario = usuario
            });
        }
        await db.SaveChangesAsync();
    }
}
