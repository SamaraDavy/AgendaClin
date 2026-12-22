using System.Globalization;
using AgendaClin.DTOs;
using AgendaClin.Enums;
using AgendaClin.Models;
using AgendaClin.Repositories;

namespace AgendaClin.Services;

public class AgendaService(IAgendaRepository agenda, IClienteRepository clientes,
    IProfissionalRepository profissionais, IServicoRepository servicos, IConvenioRepository convenios, HorarioClinica horario) : IAgendaService
{
    public async Task<IReadOnlyList<AgendamentoDto>> Listar(DateOnly de, DateOnly ate, int? profissional,
        StatusAgendamento? status, CancellationToken ct)
    {
        if (de.Year < 2000 || ate.Year > 9998 || ate < de || ate.DayNumber - de.DayNumber > 30)
            throw new RegraException(400, "Informe um período válido de até 31 dias.");
        return (await agenda.Listar(horario.ParaUtc(de.ToDateTime(TimeOnly.MinValue)),
            horario.ParaUtc(ate.AddDays(1).ToDateTime(TimeOnly.MinValue)), profissional, status, ct))
            .Select(Mapear).ToList();
    }

    public async Task<AgendamentoDto> Obter(int id, CancellationToken ct) => Mapear(await Buscar(id, ct));

    public async Task<AgendamentoDto> Agendar(int? id, AgendamentoEntrada entrada, int usuarioId, CancellationToken ct)
    {
        if (!DateTime.TryParseExact(entrada.Inicio, "yyyy-MM-dd'T'HH:mm", CultureInfo.InvariantCulture,
                DateTimeStyles.None, out var inicio) || inicio.Minute % 15 != 0 || inicio.Year > 9998)
            throw new RegraException(400, "Escolha um horário em intervalos de 15 minutos.");

        var inicioUtc = horario.ParaUtc(inicio);
        if (inicioUtc <= DateTime.UtcNow)
            throw new RegraException(400, "Escolha um horário futuro.");

        await using var transacao = await agenda.IniciarAlteracao(ct);
        var item = id is int existente ? await Buscar(existente, ct) : new Agendamento { UsuarioId = usuarioId };
        if (item.Status is not (StatusAgendamento.Agendado or StatusAgendamento.Confirmado))
            throw new RegraException(409, "Somente consultas agendadas ou confirmadas podem ser alteradas.");

        // Uma edição cadastral mantém o intervalo originalmente reservado.
        var manterIntervalo = id.HasValue && item.ServicoId == entrada.ServicoId && item.DataHora == inicioUtc;
        if (entrada.ClienteId.HasValue == (entrada.NovoPaciente is not null))
            throw new RegraException(400, "Selecione um paciente cadastrado ou informe os dados do novo paciente.");
        if (id.HasValue && entrada.NovoPaciente is not null)
            throw new RegraException(400, "Na edição, selecione um paciente cadastrado.");

        if (entrada.NovoPaciente is { } novo)
        {
            var nome = novo.Nome?.Trim() ?? "";
            var telefone = novo.Telefone?.Trim() ?? "";
            if (nome.Length is < 1 or > 120 || telefone.Length is < 1 or > 32)
                throw new RegraException(400, "Informe o nome e o telefone do paciente.");

            var telefoneNormalizado = NormalizarTelefone(telefone);
            var existentes = await clientes.ListarTodos(ct);
            if (existentes.Any(c => string.Equals(c.Nome.Trim(), nome, StringComparison.OrdinalIgnoreCase)
                && NormalizarTelefone(c.Telefone) == telefoneNormalizado))
                throw new RegraException(409, "Já existe um paciente com esse nome e telefone. Selecione o paciente cadastrado.");

            // A nova entidade é persistida junto com a consulta, somente após validar a reserva.
            item.Cliente = new Cliente { Nome = nome, Telefone = telefone };
        }
        else
        {
            item.Cliente = await Cadastro<Cliente>(clientes.Buscar, entrada.ClienteId!.Value, "paciente", ct);
        }
        item.Profissional = await Cadastro<Profissional>(profissionais.Buscar, entrada.ProfissionalId, "profissional", ct);
        item.Servico = await Cadastro<Servico>(servicos.Buscar, entrada.ServicoId, "serviço", ct);
        item.Convenio = entrada.ConvenioId is int convenioId ? await Cadastro<Convenio>(convenios.Buscar, convenioId, "convênio", ct) : null;
        item.ClienteId = item.Cliente.Id;
        item.ProfissionalId = item.Profissional.Id;
        item.ServicoId = item.Servico.Id;
        item.ConvenioId = item.Convenio?.Id;

        var fim = manterIntervalo
            ? TimeZoneInfo.ConvertTimeFromUtc(item.Fim, horario.Fuso)
            : inicio.AddMinutes(item.Servico.DuracaoMinutos);
        if (inicio.DayOfWeek is DayOfWeek.Saturday or DayOfWeek.Sunday ||
            inicio.Hour < horario.Inicio || fim > inicio.Date.AddHours(horario.Fim))
            throw new RegraException(400, "A consulta precisa caber no expediente de segunda a sexta.");

        item.DataHora = inicioUtc;
        if (!manterIntervalo)
            item.Fim = horario.ParaUtc(fim);
        if (await agenda.TemConflito(item, ct))
            throw new RegraException(409, "O profissional ou o paciente já tem uma consulta nesse intervalo.");

        if (id is null)
            agenda.Adicionar(item);
        await agenda.Salvar(ct);
        await transacao.CommitAsync(ct);
        return Mapear(item);
    }

    public async Task<AgendamentoDto> AlterarStatus(int id, StatusAgendamento? status, CancellationToken ct)
    {
        if (status is null)
            throw new RegraException(400, "Informe o novo status.");

        await using var transacao = await agenda.IniciarAlteracao(ct);
        var item = await Buscar(id, ct);
        if (item.Status != status)
        {
            var permitido = item.Status switch
            {
                StatusAgendamento.Agendado => status is StatusAgendamento.Confirmado or StatusAgendamento.Cancelado
                    or StatusAgendamento.Realizado or StatusAgendamento.Faltou,
                StatusAgendamento.Confirmado => status is StatusAgendamento.Cancelado
                    or StatusAgendamento.Realizado or StatusAgendamento.Faltou,
                _ => false
            };
            if (!permitido)
                throw new RegraException(409, "Esta mudança de status não é permitida.");
            if (status is StatusAgendamento.Realizado or StatusAgendamento.Faltou && item.DataHora > DateTime.UtcNow)
                throw new RegraException(400, "O atendimento ou a falta pode ser registrado após o início da consulta.");

            item.Status = status.Value;
            await agenda.Salvar(ct);
        }
        await transacao.CommitAsync(ct);
        return Mapear(item);
    }

    private static string NormalizarTelefone(string telefone)
    {
        var digitos = string.Concat(telefone.Where(char.IsAsciiDigit));
        return digitos.Length > 0 ? digitos : telefone.Trim();
    }

    private async Task<T> Cadastro<T>(Func<int, CancellationToken, ValueTask<T?>> buscar, int id, string nome, CancellationToken ct) where T : class =>
        await buscar(id, ct) ?? throw new RegraException(400, $"Verifique o cadastro de {nome}.");

    private async Task<Agendamento> Buscar(int id, CancellationToken ct) =>
        await agenda.Buscar(id, ct) ?? throw new RegraException(404, "Agendamento não encontrado.");

    private AgendamentoDto Mapear(Agendamento x) => new(x.Id, horario.Formatar(x.DataHora), horario.Formatar(x.Fim), x.Status,
        new(x.Cliente.Id, x.Cliente.Nome, x.Cliente.Telefone),
        new(x.Profissional.Id, x.Profissional.Nome, x.Profissional.Especialidade),
        new(x.Servico.Id, x.Servico.Nome, x.Servico.DuracaoMinutos),
        x.Convenio is null ? null : new(x.Convenio.Id, x.Convenio.Nome));
}
