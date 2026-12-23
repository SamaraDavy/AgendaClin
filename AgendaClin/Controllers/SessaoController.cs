using System.Security.Claims;
using AgendaClin.DTOs;
using AgendaClin.Enums;
using AgendaClin.Services;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace AgendaClin.Controllers;

[ApiController, Route("api/sessao")]
public class SessaoController(IAuthService sessao) : ControllerBase
{
    [HttpPost("entrar"), EnableRateLimiting("login")]
    public async Task<ActionResult<SessaoDto>> Entrar(LoginDto entrada, CancellationToken ct)
    {
        var usuario = await sessao.Autenticar(entrada.Login, entrada.Senha, ct);
        if (usuario is null)
            return Problem(statusCode: 401, detail: "Usuário ou senha inválidos.");

        Claim[] claims =
        [
            new(ClaimTypes.NameIdentifier, usuario.Id.ToString()),
            new(ClaimTypes.Name, usuario.Nome),
            new("versaoSenha", AuthService.VersaoSenha(usuario.SenhaHash)),
            new("versaoAcesso", usuario.VersaoAcesso.ToString(System.Globalization.CultureInfo.InvariantCulture)),
            new(ClaimTypes.Role, usuario.Perfil.ToString())
        ];
        var identidade = new ClaimsIdentity(claims, CookieAuthenticationDefaults.AuthenticationScheme);
        await HttpContext.SignInAsync(new ClaimsPrincipal(identidade));
        return new SessaoDto(usuario.Nome, usuario.Perfil);
    }

    [HttpGet, Authorize]
    public SessaoDto Obter() => new(User.Identity!.Name!, Enum.Parse<PerfilUsuario>(User.FindFirstValue(ClaimTypes.Role)!));

    [HttpPost("sair"), Authorize]
    public async Task<IActionResult> Sair()
    {
        await HttpContext.SignOutAsync();
        return NoContent();
    }
}
