using AgendaClin.DTOs;
using AgendaClin.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace AgendaClin.Controllers;

[ApiController, Authorize, Route("api/[controller]")]
public class ConveniosController(IConvenioService service) : ControllerBase
{
    [HttpGet]
    public Task<List<ConvenioDto>> Get(CancellationToken ct) => service.ListarTodos(ct);

    [HttpPost, Authorize(Roles = "Administrador")]
    public Task<ConvenioDto> Post(ConvenioEntrada entrada, CancellationToken ct) => service.Criar(entrada, ct);

    [HttpPut("{id:int}"), Authorize(Roles = "Administrador")]
    public Task<ConvenioDto> Put(int id, ConvenioEntrada entrada, CancellationToken ct) => service.Atualizar(id, entrada, ct);
}
