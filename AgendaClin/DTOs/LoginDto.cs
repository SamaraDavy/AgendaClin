using System.ComponentModel.DataAnnotations;
using AgendaClin.Enums;

namespace AgendaClin.DTOs;

public record LoginDto([Required, StringLength(100)] string Login, [Required, StringLength(256)] string Senha);

public record SessaoDto(string Nome, PerfilUsuario Perfil);
