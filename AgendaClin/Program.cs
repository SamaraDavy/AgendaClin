using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.OpenApi;
using System.Security.Claims;
using System.Text.Json.Serialization;
using System.Threading.RateLimiting;
using AgendaClin.Data;
using AgendaClin.Models;
using AgendaClin.Repositories;
using AgendaClin.Services;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Diagnostics.HealthChecks;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Diagnostics.HealthChecks;

var builder = WebApplication.CreateBuilder(args);
var connection = builder.Configuration.GetConnectionString("DefaultConnection")
    ?? throw new InvalidOperationException("Defina ConnectionStrings__DefaultConnection.");
builder.Services.AddDbContext<AppDbContext>(options => options.UseMySql(connection, new MySqlServerVersion(new Version(8, 4))));
builder.Services.AddScoped<IClienteRepository, ClienteRepository>();
builder.Services.AddScoped<IClienteService, ClienteService>();
builder.Services.AddScoped<IProfissionalRepository, ProfissionalRepository>();
builder.Services.AddScoped<IProfissionalService, ProfissionalService>();
builder.Services.AddScoped<IServicoRepository, ServicoRepository>();
builder.Services.AddScoped<IServicoService, ServicoService>();
builder.Services.AddScoped<IConvenioRepository, ConvenioRepository>();
builder.Services.AddScoped<IConvenioService, ConvenioService>();
builder.Services.AddScoped<IAgendaService, AgendaService>();
builder.Services.AddScoped<IAgendaRepository, AgendaRepository>();
builder.Services.AddScoped<IUsuarioRepository, UsuarioRepository>();
builder.Services.AddScoped<IUsuarioService, UsuarioService>();
builder.Services.AddScoped<IAuthService, AuthService>();
builder.Services.AddScoped<IPasswordHasher<Usuario>, PasswordHasher<Usuario>>();
builder.Services.AddSingleton(new HorarioClinica(builder.Configuration));

var protecao = builder.Services.AddDataProtection().SetApplicationName("AgendaClin");
if (builder.Configuration["DataProtection:KeyPath"] is { Length: > 0 } keyPath)
    protecao.PersistKeysToFileSystem(new DirectoryInfo(keyPath));

var tokens = new TokenService(builder.Configuration);
builder.Services.AddSingleton<ITokenService>(tokens);
builder.Services.AddAuthentication("AgendaClin")
.AddPolicyScheme("AgendaClin", null, options =>
{
    options.ForwardDefaultSelector = context =>
        context.Request.Headers.Authorization.ToString().StartsWith("Bearer ", StringComparison.OrdinalIgnoreCase)
            ? JwtBearerDefaults.AuthenticationScheme : CookieAuthenticationDefaults.AuthenticationScheme;
})
.AddJwtBearer(options =>
{
    options.TokenValidationParameters = tokens.Parametros();
    options.Events = new JwtBearerEvents
    {
        OnTokenValidated = async context =>
        {
            if (!await SessaoValida(context.HttpContext, context.Principal!))
                context.Fail("Sessão inválida.");
        }
    };
})
.AddCookie(options =>
{
    options.Cookie.Name = "AgendaClin.Sessao";
    options.Cookie.HttpOnly = true;
    options.Cookie.SameSite = SameSiteMode.Strict;
    options.Cookie.SecurePolicy = builder.Environment.IsDevelopment()
        ? CookieSecurePolicy.SameAsRequest : CookieSecurePolicy.Always;
    options.ExpireTimeSpan = TimeSpan.FromHours(8);
    options.SlidingExpiration = false;
    options.Events.OnValidatePrincipal = async context =>
    {
        if (!await SessaoValida(context.HttpContext, context.Principal!))
            context.RejectPrincipal();
    };
    options.Events.OnRedirectToLogin = context =>
    {
        context.Response.StatusCode = StatusCodes.Status401Unauthorized;
        return Task.CompletedTask;
    };
    options.Events.OnRedirectToAccessDenied = context =>
    {
        context.Response.StatusCode = StatusCodes.Status403Forbidden;
        return Task.CompletedTask;
    };
});
builder.Services.AddAuthorization();
builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = 429;
    options.AddPolicy("login", context => RateLimitPartition.GetFixedWindowLimiter(
        context.Connection.RemoteIpAddress?.ToString() ?? "local",
        _ => new FixedWindowRateLimiterOptions { PermitLimit = 15, Window = TimeSpan.FromMinutes(1) }));
});
builder.Services.AddControllers().AddJsonOptions(options =>
    options.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter(allowIntegerValues: false)));
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(options =>
{
    options.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
    {
        Type = SecuritySchemeType.Http, Scheme = "bearer", BearerFormat = "JWT"
    });
    options.AddSecurityRequirement(doc => new OpenApiSecurityRequirement
    {
        [new OpenApiSecuritySchemeReference("Bearer", doc)] = []
    });
});
builder.Services.AddProblemDetails();
builder.Services.AddHealthChecks().AddCheck<BancoHealthCheck>("mysql");

var app = builder.Build();
app.UseExceptionHandler();
app.Use(async (context, next) =>
{
    var res = context.Response;
    res.Headers["X-Content-Type-Options"] = "nosniff";
    res.Headers["Referrer-Policy"] = "no-referrer";
    res.Headers["X-Frame-Options"] = "DENY";
    var api = context.Request.Path.StartsWithSegments("/api");
    if (api)
        res.Headers.CacheControl = "no-store";

    // Um site de outra origem não pode enviar este cabeçalho sem permissão CORS.
    var metodo = context.Request.Method;
    if (api && !HttpMethods.IsGet(metodo) && !HttpMethods.IsHead(metodo)
        && context.Request.Headers["X-Agenda-Request"] != "1")
    {
        await Results.Problem(statusCode: 403, detail: "Envie X-Agenda-Request: 1.").ExecuteAsync(context);
        return;
    }

    try
    {
        await next(context);
    }
    catch (RegraException erro)
    {
        await Results.Problem(statusCode: erro.Status, detail: erro.Message).ExecuteAsync(context);
    }
});
if (app.Configuration.GetValue("Swagger:Enabled", false))
{
    app.UseSwagger();
    app.UseSwaggerUI(options =>
    {
        options.SwaggerEndpoint("/swagger/v1/swagger.json", "AgendaClin API");
        options.UseRequestInterceptor(
            "function (request) { request.headers['X-Agenda-Request'] = '1'; return request; }");
    });
}

app.UseDefaultFiles();
app.UseStaticFiles();
app.UseRateLimiter();
app.UseAuthentication();
app.UseAuthorization();
app.MapControllers();
app.MapHealthChecks("/health", new HealthCheckOptions());
await Inicializacao.Preparar(app);
await app.RunAsync();

static async Task<bool> SessaoValida(HttpContext context, ClaimsPrincipal principal)
{
    if (!int.TryParse(principal.FindFirstValue(ClaimTypes.NameIdentifier), out var id)) return false;
    var repository = context.RequestServices.GetRequiredService<IUsuarioRepository>();
    var usuario = await repository.BuscarPorId(id, context.RequestAborted);
    return usuario is { Ativo: true } && principal.IsInRole(usuario.Perfil.ToString())
        && principal.FindFirstValue("versaoAcesso") == usuario.VersaoAcesso.ToString(System.Globalization.CultureInfo.InvariantCulture)
        && principal.FindFirstValue("versaoSenha") == AuthService.VersaoSenha(usuario.SenhaHash);
}

internal class BancoHealthCheck(IServiceScopeFactory scopes) : IHealthCheck
{
    public async Task<HealthCheckResult> CheckHealthAsync(HealthCheckContext context, CancellationToken ct)
    {
        await using var scope = scopes.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        return await db.BloqueiosAgenda.AnyAsync(x => x.Id == 1, ct)
            ? HealthCheckResult.Healthy()
            : HealthCheckResult.Unhealthy("Banco indisponível ou sem migração aplicada.");
    }
}
