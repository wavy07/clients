#!/usr/bin/env bash
# Install once:  sudo bash multiplexer.sh    Then use the "mux" command.
set -euo pipefail
die() { echo "ERROR: $*" >&2; exit 1; }
[ "$(id -u)" -eq 0 ] || die "run with sudo"
AV=/etc/nginx/sites-available
EN=/etc/nginx/sites-enabled

others() { ss -Htlnp '( sport = :80 or sport = :443 )' | grep -v '"nginx"' || true; }
domain_ok() { [[ $1 =~ ^([a-z0-9-]+\.)+[a-z]{2,}$ ]] || die "bad domain: $1"; }

add() {   # add DOMAIN PORT|FOLDER
  local d="${1,,}" t="$2" body v6=""
  domain_ok "$d"
  [ -z "$(others)" ] || die "port 80/443 is used by another program (for the store run: mux store DOMAIN)
$(others)"
  [ ! -e "$AV/$d" ] || die "$d already exists (mux remove $d)"
  ! grep -RqsE "server_name[^;]*[[:space:]]${d//./\\.}([[:space:];])" "$EN" /etc/nginx/conf.d || die "$d is already in nginx"
  if [[ $t =~ ^[0-9]+$ ]] && [ "$t" != 80 ] && [ "$t" != 443 ]; then
    body="location / {
        proxy_pass http://127.0.0.1:$t;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_read_timeout 120s;
    }"
  elif [[ $t =~ ^/[A-Za-z0-9._/-]+$ ]] && [ -f "$t/index.php" ]; then
    local sock
    command -v php >/dev/null && ls /run/php/php*-fpm.sock >/dev/null 2>&1 || apt-get install -y php-fpm php-sqlite3 php-curl php-mysql
    sock=$(ls /run/php/php*-fpm.sock | sort -V | tail -n1)
    body="root $t;
    index index.php index.html;
    location ~ /\\.(?!well-known) { deny all; }
    location ~* \\.(db|sqlite|sql|log|env|bak)\$ { deny all; }
    location / { try_files \$uri \$uri/ /index.php?\$query_string; }
    location ~ \\.php\$ {
        include snippets/fastcgi-php.conf;
        fastcgi_pass unix:$sock;
    }"
  elif [[ $t =~ ^/[A-Za-z0-9._/-]+$ ]] && [ -d "$t" ]; then
    body="root $t;
    index index.html;"
  else
    die "give a local port (not 80/443) or an existing folder"
  fi
  [ -e /proc/net/if_inet6 ] && v6="listen [::]:80;"
  printf '# mux\nserver {\n    listen 80;\n    %s\n    server_name %s;\n    client_max_body_size 25m;\n    %s\n}\n' "$v6" "$d" "$body" > "$AV/$d"
  ln -sf "$AV/$d" "$EN/$d"
  if nginx -t && systemctl start nginx && systemctl reload nginx && certbot --nginx -d "$d" --redirect; then
    echo "Done: https://$d"
  else
    rm -f "$AV/$d" "$EN/$d"; systemctl reload nginx || true
    echo "ERROR: failed and removed. Check the DNS A record and port 80, then try again." >&2
    return 1
  fi
}

store() {   # move the visibleTech store behind nginx
  local d="${1,,}" unit drop
  domain_ok "$d"
  unit=$(grep -lE 'store\.php"? +serve' /etc/systemd/system/*.service | head -n1 || true)
  [ -n "$unit" ] || die "store service not found; nothing changed"
  unit=$(basename "$unit"); drop="/etc/systemd/system/$unit.d"
  [ ! -e "$drop/zz-mux.conf" ] || die "store was already moved; use: mux add $d 8081"
  ! ss -Htln '( sport = :8081 )' | grep -q . || die "port 8081 is busy; nothing changed"
  mkdir -p "$drop"
  printf '[Service]\nEnvironment=STORE_BIND=127.0.0.1\nEnvironment=STORE_PORT=8081\n' > "$drop/zz-mux.conf"
  systemctl daemon-reload; systemctl restart "$unit"; sleep 3
  if ss -Htln '( sport = :8081 )' | grep -q '127.0.0.1' && add "$d" 8081; then return 0; fi
  echo "Restoring the store as it was..."
  systemctl stop nginx || true
  rm -f "$drop/zz-mux.conf"; systemctl daemon-reload; systemctl restart "$unit"
  die "store not moved"
}

wizard() {
  local d t
  echo "Apps running on local ports:"
  ss -Htlnp | grep -v -E '"(nginx|sshd|systemd-resolve)"' | awk '{print "  " $4, $6}' || true
  read -rp "Domain: " d
  read -rp "Port of the app, or website folder: " t
  add "$d" "$t"
}

def=install
[ "$(basename "$0")" = mux ] && def=new
case "${1:-$def}" in
  new) wizard ;;
  install)
    apt-get update -y
    apt-get install -y nginx certbot python3-certbot-nginx || true
    command -v nginx >/dev/null && command -v certbot >/dev/null || die "install failed"
    if command -v ufw >/dev/null && ufw status | grep -q '^Status: active'; then ufw allow 80/tcp; ufw allow 443/tcp; fi
    install -m 755 "$0" /usr/local/bin/mux
    systemctl enable nginx
    echo "Installed. Command: mux"
    if [ -z "$(others)" ]; then systemctl start nginx; else
      echo "WARNING: these still use port 80/443. Move them first (store: mux store DOMAIN):"; others
    fi ;;
  add) [ $# -eq 3 ] || die "mux add DOMAIN PORT|FOLDER"; add "$2" "$3" ;;
  store) [ $# -eq 2 ] || die "mux store DOMAIN"; store "$2" ;;
  list) grep -H -E 'server_name|proxy_pass|root ' "$EN"/* ;;
  remove)
    [ $# -eq 2 ] || die "mux remove DOMAIN"; domain_ok "$2"
    head -n1 "$AV/$2" | grep -qx '# mux' || die "$2 was not added by mux"
    rm -f "$AV/$2" "$EN/$2"; nginx -t && systemctl reload nginx; echo "Removed $2" ;;
  *) die "commands: new, add, store, list, remove" ;;
esac
