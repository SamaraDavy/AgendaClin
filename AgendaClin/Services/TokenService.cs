using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Security.Cryptography;
using AgendaClin.Models;
using Microsoft.IdentityModel.Tokens;

namespace AgendaClin.Services;

public interface ITokenService
{
    string Emitir(Usuario usuario);
}

public class TokenService(IConfiguration config) : ITokenService
{
    private readonly SymmetricSecurityKey chave = new(config["Jwt:Key"] is { Length: > 0 } key
        ? Convert.FromBase64String(key) : RandomNumberGenerator.GetBytes(32));
    private readonly string emissor = config["Jwt:Issuer"] ?? "AgendaClin";
    private readonly string audiencia = config["Jwt:Audience"] ?? "AgendaClin.Api";

    public TokenValidationParameters Parametros()
    {
        if (chave.KeySize < 256) throw new InvalidOperationException("Jwt__Key requer pelo menos 32 bytes.");
        return new()
        {
            ValidateIssuerSigningKey = true, IssuerSigningKey = chave,
            ValidAlgorithms = [SecurityAlgorithms.HmacSha256],
            ValidateIssuer = true, ValidIssuer = emissor,
            ValidateAudience = true, ValidAudience = audiencia,
            ValidateLifetime = true, ClockSkew = TimeSpan.FromSeconds(15)
        };
    }

    public string Emitir(Usuario usuario)
    {
        var token = new JwtSecurityToken(emissor, audiencia,
        [
            new Claim(ClaimTypes.NameIdentifier, usuario.Id.ToString()),
            new Claim(ClaimTypes.Name, usuario.Nome),
            new Claim(ClaimTypes.Role, usuario.Perfil.ToString()),
            new Claim("versaoSenha", AuthService.VersaoSenha(usuario.SenhaHash)),
            new Claim("versaoAcesso", usuario.VersaoAcesso.ToString(System.Globalization.CultureInfo.InvariantCulture)),
            new Claim(JwtRegisteredClaimNames.Jti, Guid.NewGuid().ToString())
        ], expires: DateTime.UtcNow.AddMinutes(15),
           signingCredentials: new SigningCredentials(chave, SecurityAlgorithms.HmacSha256));
        return new JwtSecurityTokenHandler().WriteToken(token);
    }
}
