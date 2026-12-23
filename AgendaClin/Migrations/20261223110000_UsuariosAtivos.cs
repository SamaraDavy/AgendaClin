using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace AgendaClin.Data.Migrations
{
    public partial class UsuariosAtivos : Migration
    {
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "Ativo", table: "Usuarios", type: "tinyint(1)",
                nullable: false, defaultValue: true);
            migrationBuilder.AddColumn<int>(
                name: "VersaoAcesso", table: "Usuarios", type: "int",
                nullable: false, defaultValue: 0);
        }

        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(name: "Ativo", table: "Usuarios");
            migrationBuilder.DropColumn(name: "VersaoAcesso", table: "Usuarios");
        }
    }
}
