using AgendaClin.DTOs;
using AgendaClin.Models;
using AgendaClin.Repositories;
using AgendaClin.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace AgendaClin.Controllers;

[ApiController, Authorize, Route("api")]
public class CadastrosController(CadastrosRepository cadastros, HorarioClinica horario) : ControllerBase
{
    [HttpGet("configuracao")]
    public ConfiguracaoDto Configuracao() => new(horario.Fuso.Id, horario.Inicio, horario.Fim,
        horario.Hoje.ToString("yyyy-MM-dd", System.Globalization.CultureInfo.InvariantCulture));

    [HttpGet("clientes")]
    public Task<List<ClienteDto>> Clientes(CancellationToken ct) => cadastros.Consultar<Cliente>()
        .OrderBy(x => x.Nome).Select(x => new ClienteDto(x.Id, x.Nome, x.Telefone)).ToListAsync(ct);

    [HttpPost("clientes")]
    public Task<ClienteDto> CriarCliente(ClienteEntrada entrada, CancellationToken ct) =>
        SalvarCliente(new Cliente(), entrada, ct);

    [HttpPut("clientes/{id:int}")]
    public async Task<ClienteDto> EditarCliente(int id, ClienteEntrada entrada, CancellationToken ct) =>
        await SalvarCliente(await Buscar<Cliente>(id, ct), entrada, ct);

    [HttpGet("profissionais")]
    public Task<List<ProfissionalDto>> Profissionais(CancellationToken ct) => cadastros.Consultar<Profissional>()
        .OrderBy(x => x.Nome).Select(x => new ProfissionalDto(x.Id, x.Nome, x.Especialidade)).ToListAsync(ct);

    [HttpPost("profissionais"), Authorize(Roles = "Administrador")]
    public Task<ProfissionalDto> CriarProfissional(ProfissionalEntrada entrada, CancellationToken ct) =>
        SalvarProfissional(new Profissional(), entrada, ct);

    [HttpPut("profissionais/{id:int}"), Authorize(Roles = "Administrador")]
    public async Task<ProfissionalDto> EditarProfissional(int id, ProfissionalEntrada entrada, CancellationToken ct) =>
        await SalvarProfissional(await Buscar<Profissional>(id, ct), entrada, ct);

    [HttpGet("servicos")]
    public Task<List<ServicoDto>> Servicos(CancellationToken ct) => cadastros.Consultar<Servico>()
        .OrderBy(x => x.Nome).Select(x => new ServicoDto(x.Id, x.Nome, x.DuracaoMinutos)).ToListAsync(ct);

    [HttpPost("servicos"), Authorize(Roles = "Administrador")]
    public Task<ServicoDto> CriarServico(ServicoEntrada entrada, CancellationToken ct) =>
        SalvarServico(new Servico(), entrada, ct);

    [HttpPut("servicos/{id:int}"), Authorize(Roles = "Administrador")]
    public async Task<ServicoDto> EditarServico(int id, ServicoEntrada entrada, CancellationToken ct) =>
        await SalvarServico(await Buscar<Servico>(id, ct), entrada, ct);

    [HttpGet("convenios")]
    public Task<List<ConvenioDto>> Convenios(CancellationToken ct) => cadastros.Consultar<Convenio>()
        .OrderBy(x => x.Nome).Select(x => new ConvenioDto(x.Id, x.Nome)).ToListAsync(ct);

    [HttpPost("convenios"), Authorize(Roles = "Administrador")]
    public Task<ConvenioDto> CriarConvenio(ConvenioEntrada entrada, CancellationToken ct) =>
        SalvarConvenio(new Convenio(), entrada, ct);

    [HttpPut("convenios/{id:int}"), Authorize(Roles = "Administrador")]
    public async Task<ConvenioDto> EditarConvenio(int id, ConvenioEntrada entrada, CancellationToken ct) =>
        await SalvarConvenio(await Buscar<Convenio>(id, ct), entrada, ct);

    private async Task<ClienteDto> SalvarCliente(Cliente item, ClienteEntrada entrada, CancellationToken ct)
    {
        item.Nome = entrada.Nome.Trim();
        item.Telefone = entrada.Telefone.Trim();
        await cadastros.Salvar(item, ct);
        return new(item.Id, item.Nome, item.Telefone);
    }

    private async Task<ProfissionalDto> SalvarProfissional(Profissional item, ProfissionalEntrada entrada, CancellationToken ct)
    {
        item.Nome = entrada.Nome.Trim();
        item.Especialidade = entrada.Especialidade.Trim();
        await cadastros.Salvar(item, ct);
        return new(item.Id, item.Nome, item.Especialidade);
    }

    private async Task<ServicoDto> SalvarServico(Servico item, ServicoEntrada entrada, CancellationToken ct)
    {
        if (entrada.DuracaoMinutos % 15 != 0)
            throw new RegraException(400, "Informe uma duração em múltiplos de 15 minutos.");
        item.Nome = entrada.Nome.Trim();
        item.DuracaoMinutos = entrada.DuracaoMinutos;
        await cadastros.Salvar(item, ct);
        return new(item.Id, item.Nome, item.DuracaoMinutos);
    }

    private async Task<ConvenioDto> SalvarConvenio(Convenio item, ConvenioEntrada entrada, CancellationToken ct)
    {
        item.Nome = entrada.Nome.Trim();
        await cadastros.Salvar(item, ct);
        return new(item.Id, item.Nome);
    }

    private async Task<T> Buscar<T>(int id, CancellationToken ct) where T : class =>
        await cadastros.Buscar<T>(id, ct) ?? throw new RegraException(404, "Cadastro não encontrado.");
}
