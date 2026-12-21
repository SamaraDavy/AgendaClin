using AgendaClin.DTOs;
using AgendaClin.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace AgendaClin.Controllers;

[ApiController, Authorize, Route("api/configuracao")]
public class ConfiguracaoController(HorarioClinica horario) : ControllerBase
{
    [HttpGet]
    public ConfiguracaoDto Obter() => new(horario.Fuso.Id, horario.Inicio, horario.Fim,
        horario.Hoje.ToString("yyyy-MM-dd", System.Globalization.CultureInfo.InvariantCulture));
}
