using AgendaClin.DTOs;
using AgendaClin.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace AgendaClin.Controllers;

[ApiController, Authorize, Route("api/[controller]")]
public class ProfissionaisController(IProfissionalService service) : ControllerBase
{
    [HttpGet]
    public Task<List<ProfissionalDto>> Get(CancellationToken ct) => service.ListarTodos(ct);

    [HttpPost, Authorize(Roles = "Administrador")]
    public Task<ProfissionalDto> Post(ProfissionalEntrada entrada, CancellationToken ct) => service.Criar(entrada, ct);

    [HttpPut("{id:int}"), Authorize(Roles = "Administrador")]
    public Task<ProfissionalDto> Put(int id, ProfissionalEntrada entrada, CancellationToken ct) => service.Atualizar(id, entrada, ct);
}
