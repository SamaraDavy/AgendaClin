using AgendaClin.DTOs;
using AgendaClin.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace AgendaClin.Controllers;

[ApiController, Authorize, Route("api/[controller]")]
public class ClientesController(IClienteService service) : ControllerBase
{
    [HttpGet]
    public Task<List<ClienteDto>> Get(CancellationToken ct) => service.ListarTodos(ct);

    [HttpPost]
    public Task<ClienteDto> Post(ClienteEntrada entrada, CancellationToken ct) => service.Criar(entrada, ct);

    [HttpPut("{id:int}")]
    public Task<ClienteDto> Put(int id, ClienteEntrada entrada, CancellationToken ct) => service.Atualizar(id, entrada, ct);
}
