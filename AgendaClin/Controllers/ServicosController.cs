using AgendaClin.DTOs;
using AgendaClin.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace AgendaClin.Controllers;

[ApiController, Authorize, Route("api/[controller]")]
public class ServicosController(IServicoService service) : ControllerBase
{
    [HttpGet]
    public Task<List<ServicoDto>> Get(CancellationToken ct) => service.ListarTodos(ct);

    [HttpPost, Authorize(Roles = "Administrador")]
    public Task<ServicoDto> Post(ServicoEntrada entrada, CancellationToken ct) => service.Criar(entrada, ct);

    [HttpPut("{id:int}"), Authorize(Roles = "Administrador")]
    public Task<ServicoDto> Put(int id, ServicoEntrada entrada, CancellationToken ct) => service.Atualizar(id, entrada, ct);
}
