using AgendaClin.DTOs;
using AgendaClin.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace AgendaClin.Controllers;

[ApiController, Route("api/[controller]"), Authorize(Roles = "Administrador")]
public class UsuariosController(IUsuarioService service) : ControllerBase
{
    [HttpGet]
    public Task<List<RecepcionistaDto>> Get(CancellationToken ct) => service.Listar(ct);

    [HttpPost]
    public Task<RecepcionistaDto> Post(RecepcionistaEntrada entrada, CancellationToken ct) => service.Criar(entrada, ct);

    [HttpPatch("{id:int}/status")]
    public Task<RecepcionistaDto> Patch(int id, StatusUsuarioEntrada entrada, CancellationToken ct) =>
        service.AlterarStatus(id, entrada, ct);

    [HttpPut("{id:int}")]
    public Task<RecepcionistaDto> Put(int id, RecepcionistaEntrada entrada, CancellationToken ct) => service.Editar(id, entrada, ct);
}
