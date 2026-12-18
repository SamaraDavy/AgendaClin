FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src
COPY AgendaClin/AgendaClin.csproj AgendaClin/
RUN dotnet restore AgendaClin/AgendaClin.csproj
COPY AgendaClin/ AgendaClin/
RUN dotnet publish AgendaClin/AgendaClin.csproj -c Release --no-restore -o /app

FROM mcr.microsoft.com/dotnet/aspnet:10.0
WORKDIR /app
COPY --from=build /app .
RUN chmod -R a=rX /app
RUN mkdir /keys && chown "$APP_UID" /keys && chmod 700 /keys
USER $APP_UID
ENV ASPNETCORE_HTTP_PORTS=8080
EXPOSE 8080
ENTRYPOINT ["dotnet", "AgendaClin.dll"]
