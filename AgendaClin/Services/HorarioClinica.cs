using System.Globalization;

namespace AgendaClin.Services;

public class HorarioClinica
{
    public HorarioClinica(IConfiguration config)
    {
        Fuso = TimeZoneInfo.FindSystemTimeZoneById(config["Agenda:FusoHorario"] ?? "America/Sao_Paulo");
        Inicio = config.GetValue("Agenda:InicioExpediente", 8);
        Fim = config.GetValue("Agenda:FimExpediente", 18);
        if (Inicio < 0 || Fim > 23 || Inicio >= Fim)
            throw new InvalidOperationException("Configure um expediente válido em Agenda.");
    }

    public TimeZoneInfo Fuso { get; }
    public int Inicio { get; }
    public int Fim { get; }
    public DateOnly Hoje => DateOnly.FromDateTime(TimeZoneInfo.ConvertTimeFromUtc(DateTime.UtcNow, Fuso));

    public DateTime ParaUtc(DateTime horario)
    {
        if (Fuso.IsInvalidTime(horario) || Fuso.IsAmbiguousTime(horario))
            throw new RegraException(400, "O horário é inválido ou ambíguo no fuso da clínica.");
        return TimeZoneInfo.ConvertTimeToUtc(horario, Fuso);
    }

    public string Formatar(DateTime utc) => TimeZoneInfo.ConvertTimeFromUtc(utc, Fuso)
        .ToString("yyyy-MM-dd'T'HH:mm", CultureInfo.InvariantCulture);
}
