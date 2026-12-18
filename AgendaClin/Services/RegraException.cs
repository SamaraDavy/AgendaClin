namespace AgendaClin.Services;

public class RegraException(int status, string mensagem) : Exception(mensagem)
{
    public int Status { get; } = status;
}
