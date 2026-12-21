using AgendaClin.DTOs;
using AgendaClin.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace AgendaClin.Controllers;

[ApiController, Route("api/[controller]")]
public class AuthController(IAuthService auth, ITokenService tokens, IUsuarioService usuarios) : ControllerBase
{
    [HttpPost("login"), EnableRateLimiting("login")]
    [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
    public async Task<IActionResult> Login(LoginDto dto, CancellationToken ct)
    {
        var usuario = await auth.Autenticar(dto.Login, dto.Senha, ct);
        if (usuario == null) return Problem(statusCode: 401, detail: "Usuário ou senha inválidos.");
        return Ok(new { token = tokens.Emitir(usuario), usuario = usuario.Login });
    }

    [Authorize(Roles = "Administrador"), HttpPost("registrar")]
    public Task<RecepcionistaDto> Registrar(RecepcionistaEntrada dto, CancellationToken ct) =>
        usuarios.Criar(dto, ct);
}
