#!/bin/bash
set -euo pipefail
umask 077
: "${Admin__Password:?Defina a senha do administrador no Render}"
: "${Demo__SenhaRecepcao:?Defina a senha da recepcao no Render}"
export Admin__Login=admin ASPNETCORE_URLS="http://0.0.0.0:${PORT:-10000}"
dir=$(mktemp -d /tmp/agenda.XXXXXXXX)
secret=$(openssl rand -hex 24)
export DataProtection__KeyPath="$dir/keys"
mkdir "$dir/keys" "$dir/db"
export ConnectionStrings__DefaultConnection="Server=127.0.0.1;Port=3306;Database=agenda_demo;User=agenda;Password=$secret;SslMode=Required;DateTimeKind=Utc;MaximumPoolSize=6"
cat > "$dir/init.sql" <<SQL
ALTER USER 'root'@'localhost' ACCOUNT LOCK;
CREATE DATABASE agenda_demo CHARACTER SET utf8mb4;
CREATE USER 'agenda'@'127.0.0.1' IDENTIFIED BY '$secret';
GRANT ALL ON agenda_demo.* TO 'agenda'@'127.0.0.1';
SQL
args=(--no-defaults --datadir="$dir/db" --socket="$dir/db.sock" --pid-file="$dir/db.pid"
    --secure-file-priv=NULL --bind-address=127.0.0.1 --mysqlx=OFF --skip-log-bin --skip-name-resolve
    --performance-schema=OFF --innodb-buffer-pool-size=32M --innodb-redo-log-capacity=16M
    --innodb-log-buffer-size=4M --max-connections=12 --table-open-cache=128 --key-buffer-size=2M)
mysqld "${args[@]}" --initialize-insecure
mysqld "${args[@]}" --init-file="$dir/init.sql" &
db=$!
api=''
cleanup() {
    if [[ -n "$api" ]]; then kill "$api" 2>/dev/null || true; fi
    kill "$db" 2>/dev/null || true
    wait || true
}
trap cleanup EXIT
trap 'exit 0' TERM INT
for i in {1..90}; do
    kill -0 "$db"
    if MYSQL_PWD="$secret" mysql --no-defaults --ssl-mode=REQUIRED -h127.0.0.1 -uagenda agenda_demo -e 'SELECT VERSION()' 2>/dev/null; then
        rm -f "$dir/init.sql"
        "$DOTNET_ROOT/dotnet" AgendaClin.dll &
        api=$!
        wait -n
        exit 1
    fi
    sleep 1
done
echo 'O MySQL nao ficou pronto.' >&2
exit 1
