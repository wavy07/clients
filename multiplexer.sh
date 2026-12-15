#!/usr/bin/env bash
# Install once:  sudo bash multiplexer.sh    Then use the "mux" command.
# Version 2026-12-15.1 - works behind the Cloudflare orange-cloud proxy (no 522 / no redirect loop / real visitor IP)
#   mux new | add DOMAIN PORT|FOLDER | store DOMAIN | fix [DOMAIN] | doctor | cf-update | cert DOMAIN CERT KEY | list | remove DOMAIN
set -euo pipefail
die() { echo "ERROR: $*" >&2; exit 1; }
err() { echo "ERROR: $*" >&2; }
[ "$(id -u)" -eq 0 ] || die "run with sudo"

AV=/etc/nginx/sites-available
EN=/etc/nginx/sites-enabled
CD=/etc/nginx/conf.d
APPS=/etc/nginx/mux-apps          # one snippet per site (the app part), shared by its http and https blocks
SSL=/etc/nginx/mux-ssl            # self-signed / Cloudflare Origin certificates
ACME=/var/www/mux-acme            # Let's Encrypt http challenge folder
CFCONF=$CD/00-mux-cloudflare.conf
DEFCONF=$CD/01-mux-default.conf

# Fallback list (used only when cloudflare.com/ips-v4 and ips-v6 cannot be downloaded)
CF4="173.245.48.0/20 103.21.244.0/22 103.22.200.0/22 103.31.4.0/22 141.101.64.0/18 108.162.192.0/18 190.93.240.0/20 188.114.96.0/20 197.234.240.0/22 198.41.128.0/17 162.158.0.0/15 104.16.0.0/13 104.24.0.0/14 172.64.0.0/13 131.0.72.0/22"
CF6="2400:cb00::/32 2606:4700::/32 2803:f800::/32 2405:b500::/32 2405:8100::/32 2a06:98c0::/29 2c0f:f248::/32"

others() { ss -Htlnp '( sport = :80 or sport = :443 )' | grep -v '"nginx"' || true; }
domain_ok() { [[ $1 =~ ^([a-z0-9-]+\.)+[a-z]{2,}$ ]] || die "bad domain: $1"; }
has_v6() { [ -e /proc/net/if_inet6 ]; }

# ---------- Cloudflare: real visitor address + maps used by every site ----------
cf_update() {
  local v4 v6 tmp old="" r
  v4=$(curl -fsS --max-time 15 https://www.cloudflare.com/ips-v4 2>/dev/null | grep -E '^[0-9.]+/[0-9]+$' || true)
  v6=$(curl -fsS --max-time 15 https://www.cloudflare.com/ips-v6 2>/dev/null | grep -E '^[0-9a-fA-F:]+/[0-9]+$' || true)
  [ -n "$v4" ] || v4=$(printf '%s\n' $CF4)
  [ -n "$v6" ] || v6=$(printf '%s\n' $CF6)
  tmp=$(mktemp)
  {
    echo "# mux: Cloudflare visitor address (refreshed weekly: mux cf-update). Only requests from these ranges may set the visitor address."
    for r in $v4 $v6; do echo "set_real_ip_from $r;"; done
    echo "real_ip_header CF-Connecting-IP;"
    echo "real_ip_recursive on;"
    echo '# 0 = no Cloudflare header = a direct visitor (only those get http -> https redirect, Cloudflare ones never loop)'
    echo 'map $http_cf_connecting_ip $mux_cf { default 1; "" 0; }'
    echo '# https as the visitor sees it (Cloudflare Flexible talks http to us)'
    echo 'map $http_cf_visitor $mux_proto { default $scheme; "~*https" https; }'
    echo 'map $http_upgrade $mux_conn { default upgrade; "" close; }'
  } > "$tmp"
  if [ -f "$CFCONF" ]; then old=$(mktemp); cp "$CFCONF" "$old"; fi
  install -m 644 "$tmp" "$CFCONF"; rm -f "$tmp"
  if nginx -t >/dev/null 2>&1; then
    [ -z "$old" ] || rm -f "$old"
    if systemctl is-active --quiet nginx; then systemctl reload nginx; fi
    echo "Cloudflare list updated ($(grep -c '^set_real_ip_from' "$CFCONF") ranges)"
  else
    if [ -n "$old" ]; then mv "$old" "$CFCONF"; else rm -f "$CFCONF"; fi
    echo "WARNING: nginx rejected the Cloudflare list (another real_ip setting exists?). Not applied: nginx -t" >&2
    return 1
  fi
}

# ---------- certificates ----------
selfsign() {   # selfsign NAME -> $SSL/NAME/selfsigned.{crt,key}  (accepted by Cloudflare SSL mode "Full")
  local n=$1 dir="$SSL/$1"
  if [ -s "$dir/selfsigned.crt" ] && [ -s "$dir/selfsigned.key" ]; then return 0; fi
  mkdir -p "$dir"; chmod 700 "$SSL"
  openssl req -x509 -newkey rsa:2048 -nodes -days 3650 -subj "/CN=$n" -addext "subjectAltName=DNS:$n" \
    -keyout "$dir/selfsigned.key" -out "$dir/selfsigned.crt" >/dev/null 2>&1 \
  || openssl req -x509 -newkey rsa:2048 -nodes -days 3650 -subj "/CN=$n" \
    -keyout "$dir/selfsigned.key" -out "$dir/selfsigned.crt" >/dev/null 2>&1 \
  || { err "openssl could not make a certificate"; return 1; }
  chmod 600 "$dir/selfsigned.key"
}
cert_kind() {
  if [ -s "$SSL/$1/custom.crt" ] && [ -s "$SSL/$1/custom.key" ]; then echo "custom (Origin CA)"
  elif [ -s "/etc/letsencrypt/live/$1/fullchain.pem" ]; then echo "Let's Encrypt"
  else echo "self-signed"; fi
}
cert_paths() {   # prints: CRT KEY   (custom > Let's Encrypt > self-signed)
  local d=$1
  case "$(cert_kind "$d")" in
    custom*) echo "$SSL/$d/custom.crt $SSL/$d/custom.key" ;;
    Let*)    echo "/etc/letsencrypt/live/$d/fullchain.pem /etc/letsencrypt/live/$d/privkey.pem" ;;
    *)       selfsign "$d"; echo "$SSL/$d/selfsigned.crt $SSL/$d/selfsigned.key" ;;
  esac
}
get_cert() {   # real certificate through the http challenge (works through Cloudflare too). Failure is not fatal.
  local d=$1
  if [ -s "/etc/letsencrypt/live/$d/fullchain.pem" ]; then return 0; fi
  command -v certbot >/dev/null || return 1
  mkdir -p "$ACME"
  if certbot certonly --webroot -w "$ACME" -d "$d" --non-interactive --agree-tos --register-unsafely-without-email \
       --deploy-hook "systemctl reload nginx" >/tmp/mux-certbot.log 2>&1; then return 0; fi
  tail -n 6 /tmp/mux-certbot.log >&2 || true
  return 1
}

# ---------- site files ----------
body_for() {   # prints the app part for a local port or a folder
  local t=$1 sock
  if [[ $t =~ ^[0-9]+$ ]] && [ "$t" != 80 ] && [ "$t" != 443 ]; then
    sed "s|@PORT@|$t|g" <<'EOF'
    location / {
        proxy_pass http://127.0.0.1:@PORT@;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $remote_addr;
        proxy_set_header X-Forwarded-Proto $mux_proto;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection $mux_conn;
        proxy_connect_timeout 10s;
        proxy_send_timeout 120s;
        proxy_read_timeout 120s;
    }
EOF
  elif [[ $t =~ ^/[A-Za-z0-9._/-]+$ ]] && [ -f "$t/index.php" ]; then
    if ! ls /run/php/php*-fpm.sock >/dev/null 2>&1; then apt-get install -y php-fpm php-sqlite3 php-curl php-mysql >&2; fi
    sock=$(ls /run/php/php*-fpm.sock | sort -V | tail -n1)
    sed -e "s|@ROOT@|$t|g" -e "s|@SOCK@|$sock|g" <<'EOF'
    root @ROOT@;
    index index.php index.html;
    location ~ /\.(?!well-known) { deny all; }
    location ~* \.(db|sqlite|sql|log|env|bak)$ { deny all; }
    location / { try_files $uri $uri/ /index.php?$query_string; }
    location ~ \.php$ {
        include snippets/fastcgi-php.conf;
        fastcgi_pass unix:@SOCK@;
    }
EOF
  elif [[ $t =~ ^/[A-Za-z0-9._/-]+$ ]] && [ -d "$t" ]; then
    printf '    root %s;\n    index index.html;\n' "$t"
  else
    err "give a local port (not 80/443) or an existing folder"; return 1
  fi
}

write_site() {   # write_site DOMAIN TARGET  -> both http and https answer with the app; nothing loops behind Cloudflare
  local d=$1 t=$2 crt key v6a="" v6b=""
  mkdir -p "$APPS" "$ACME"
  body_for "$t" > "$APPS/$d.conf.new" || { rm -f "$APPS/$d.conf.new"; return 1; }
  mv "$APPS/$d.conf.new" "$APPS/$d.conf"
  read -r crt key <<<"$(cert_paths "$d")"
  if has_v6; then v6a="listen [::]:80;"; v6b="listen [::]:443 ssl;"; fi
  cat > "$AV/$d" <<EOF
# mux
# target: $t
server {
    listen 80;
    $v6a
    server_name $d;
    client_max_body_size 25m;
    # Cloudflare visitors are NEVER redirected here (that is the "too many redirects" loop with Flexible SSL).
    # Only a direct visitor (no Cloudflare header) is sent to https; the certificate challenge is always answered.
    set \$mux_r "";
    if (\$mux_cf = 0) { set \$mux_r "R"; }
    if (\$uri ~ ^/\\.well-known/acme-challenge/) { set \$mux_r ""; }
    if (\$mux_r = R) { return 301 https://\$host\$request_uri; }
    location ^~ /.well-known/acme-challenge/ { root $ACME; default_type text/plain; }
    include $APPS/$d.conf;
}
server {
    listen 443 ssl;
    $v6b
    server_name $d;
    ssl_certificate $crt;
    ssl_certificate_key $key;
    ssl_protocols TLSv1.2 TLSv1.3;
    client_max_body_size 25m;
    location ^~ /.well-known/acme-challenge/ { root $ACME; default_type text/plain; }
    include $APPS/$d.conf;
}
EOF
}

apply() { nginx -t || return 1; if systemctl is-active --quiet nginx; then systemctl reload nginx; else systemctl start nginx; fi; }

default_site() {   # unknown host / direct IP: close the connection instead of showing someone else's site
  local v6a="" v6b=""
  has_v6 && { v6a="listen [::]:80 default_server;"; v6b="listen [::]:443 ssl default_server;"; } || true
  selfsign _default || return 1
  if [ -L "$EN/default" ]; then rm -f "$EN/default"; fi
  cat > "$DEFCONF" <<EOF
# mux: catch-all
server { listen 80 default_server; $v6a server_name _; return 444; }
server { listen 443 ssl default_server; $v6b server_name _; ssl_certificate $SSL/_default/selfsigned.crt; ssl_certificate_key $SSL/_default/selfsigned.key; return 444; }
EOF
  if ! nginx -t >/dev/null 2>&1; then rm -f "$DEFCONF"; echo "NOTE: catch-all server not added (another default_server exists) - fine."; fi
}

base_setup() {
  mkdir -p "$APPS" "$ACME" "$SSL"; chmod 700 "$SSL"
  if [ ! -f "$CFCONF" ]; then cf_update || true; fi
  if [ ! -f "$DEFCONF" ]; then default_site || true; fi
}

cf_hint() {
  cat <<'EOF'

Cloudflare settings that make it work:
  - DNS: the domain's A record = this server's IP, orange cloud ON.
  - SSL/TLS mode: "Full" (works now). "Flexible" also works. Use "Full (strict)" only after a Let's Encrypt
    certificate was installed, or after:  mux cert DOMAIN cert.pem key.pem   (Cloudflare Origin CA)
  - Your VPS provider firewall / security group must allow TCP 80 and 443.
  - If a payment provider's webhook (/api/webhook/...) is blocked, add a Cloudflare WAF "skip" rule for that path.
  - Problems? run:  mux doctor
EOF
}

target_of() {
  local f=$1 t
  t=$(sed -n 's/^# target: //p' "$f" | head -n1)
  [ -n "$t" ] || t=$(sed -n 's|.*proxy_pass http://127\.0\.0\.1:\([0-9]*\).*|\1|p' "$f" | head -n1)
  [ -n "$t" ] || t=$(sed -n 's|^[[:space:]]*root \(/[^;]*\);.*|\1|p' "$f" | head -n1)
  echo "$t"
}
is_mux() { [ -f "$AV/$1" ] && head -n1 "$AV/$1" | grep -qx '# mux'; }
has_sites() { local f; for f in "$AV"/*; do if [ -f "$f" ] && head -n1 "$f" | grep -qx '# mux'; then return 0; fi; done; return 1; }

# ---------- commands ----------
add() {   # add DOMAIN PORT|FOLDER
  local d="${1,,}" t="$2"
  domain_ok "$d"
  if [ -n "$(others)" ]; then
    err "port 80/443 is used by another program (for the store run: mux store DOMAIN)"; others >&2
    echo "If this is HAProxy from menu.sh: it must also accept Cloudflare's addresses. Run: mux doctor" >&2; return 1
  fi
  if [ -e "$AV/$d" ]; then err "$d already exists (repair it: mux fix $d   remove it: mux remove $d)"; return 1; fi
  if grep -RqsE "server_name[^;]*[[:space:]]${d//./\\.}([[:space:];])" "$EN" /etc/nginx/conf.d; then err "$d is already in nginx"; return 1; fi
  base_setup
  write_site "$d" "$t" || return 1
  ln -sf "$AV/$d" "$EN/$d"
  if ! apply; then
    rm -f "$AV/$d" "$EN/$d" "$APPS/$d.conf"; systemctl reload nginx 2>/dev/null || true
    err "nginx rejected the new site, nothing was changed (see the message above)"; return 1
  fi
  echo "Site is live on http and https. Asking Let's Encrypt for a real certificate..."
  if get_cert "$d"; then
    write_site "$d" "$t" && apply && echo "Let's Encrypt certificate installed."
  else
    echo "NOTE: no Let's Encrypt certificate (normal while the DNS is not ready). The site still works through Cloudflare (SSL mode Full or Flexible)."
  fi
  echo "Done: https://$d"
  cf_hint
}

fix() {   # fix [DOMAIN]: rewrite mux sites made by an older version (redirects, certificates, real IP)
  local f d t n=0 done_list=""
  base_setup; cf_update || true
  for f in "$AV"/*; do
    [ -f "$f" ] || continue
    head -n1 "$f" | grep -qx '# mux' || continue
    d=$(basename "$f")
    if [ -n "${1:-}" ] && [ "${1,,}" != "$d" ]; then continue; fi
    t=$(target_of "$f")
    if [ -z "$t" ]; then echo "skip $d: cannot read its target"; continue; fi
    if write_site "$d" "$t"; then ln -sf "$AV/$d" "$EN/$d"; n=$((n+1)); done_list="$done_list $d"; echo "fixed $d -> $t"; else echo "skip $d"; fi
  done
  [ "$n" -gt 0 ] || { echo "no mux site to fix"; return 0; }
  apply || { err "nginx rejected the result: run nginx -t"; return 1; }
  for d in $done_list; do
    if [ "$(cert_kind "$d")" = "self-signed" ] && get_cert "$d"; then write_site "$d" "$(target_of "$AV/$d")" && apply && echo "$d: Let's Encrypt certificate installed"; fi
  done
  echo "Fixed $n site(s)."
}

store() {   # move the visibleTech store behind nginx
  local d="${1,,}" unit drop
  domain_ok "$d"
  unit=$(grep -lE 'store\.php"? +serve' /etc/systemd/system/*.service 2>/dev/null | head -n1 || true)
  [ -n "$unit" ] || die "store service not found; nothing changed"
  unit=$(basename "$unit"); drop="/etc/systemd/system/$unit.d"
  if [ -e "$drop/zz-mux.conf" ]; then   # already moved: only (re)build the site
    if ! ss -Htln '( sport = :8081 )' | grep -q '127.0.0.1'; then systemctl restart "$unit"; sleep 3; fi
    if [ -e "$AV/$d" ]; then fix "$d"; else add "$d" 8081; fi
    return
  fi
  if ss -Htln '( sport = :8081 )' | grep -q .; then die "port 8081 is busy; nothing changed"; fi
  mkdir -p "$drop"
  printf '[Service]\nEnvironment=STORE_BIND=127.0.0.1\nEnvironment=STORE_PORT=8081\nEnvironment=PHP_CLI_SERVER_WORKERS=16\n' > "$drop/zz-mux.conf"
  systemctl daemon-reload; systemctl restart "$unit"; sleep 3
  if ss -Htln '( sport = :8081 )' | grep -q '127.0.0.1' && add "$d" 8081; then return 0; fi
  echo "Restoring the store as it was..."
  systemctl stop nginx || true
  rm -f "$drop/zz-mux.conf"; systemctl daemon-reload; systemctl restart "$unit"
  die "store not moved"
}

doctor() {
  local f d t c1 c2 any=0
  echo "== nginx =="
  if command -v nginx >/dev/null; then nginx -v 2>&1; else echo "nginx is NOT installed (run: sudo mux install)"; fi
  if systemctl is-active --quiet nginx; then echo "running"; else echo "NOT RUNNING -> Cloudflare gets error 522. Try: nginx -t ; systemctl start nginx ; journalctl -u nginx -n 20"; fi
  echo; echo "== who listens on 80 / 443 =="
  ss -Htlnp '( sport = :80 or sport = :443 )' | awk '{print "  " $4, $6}' || true
  if [ -n "$(others)" ]; then echo "!! something other than nginx holds 80/443 (HAProxy / stunnel / store?). Cloudflare only reaches what answers there:"; others; echo "   HAProxy (menu.sh): its port 80/443 rules must allow Cloudflare ranges, or move the website to nginx."; fi
  echo; echo "== firewall =="
  if command -v ufw >/dev/null; then ufw status 2>/dev/null | head -n 12 || true; fi
  iptables -S INPUT 2>/dev/null | grep -E 'dport (80|443)|^-P' || true
  echo "(also check your VPS provider's firewall / security group: TCP 80 and 443 must be open to everyone)"
  echo; echo "== Cloudflare visitor address =="
  if [ -f "$CFCONF" ]; then echo "$(grep -c '^set_real_ip_from' "$CFCONF") Cloudflare ranges loaded"; else echo "NOT configured -> run: mux fix"; fi
  echo; echo "== sites =="
  for f in "$AV"/*; do
    [ -f "$f" ] || continue; head -n1 "$f" | grep -qx '# mux' || continue
    any=1; d=$(basename "$f"); t=$(target_of "$f")
    c1=$(curl -s -m 10 -o /dev/null -w '%{http_code}' -H "Host: $d" http://127.0.0.1/ || true)
    c2=$(curl -sk -m 10 -o /dev/null -w '%{http_code}' --resolve "$d:443:127.0.0.1" "https://$d/" || true)
    echo "$d -> $t | local http=$c1 https=$c2 | cert: $(cert_kind "$d")"
    if [[ $t =~ ^[0-9]+$ ]] && ! ss -Htln "( sport = :$t )" | grep -q .; then echo "  !! nothing listens on port $t (the app is down -> 502, restart its service)"; fi
    if [ "$c1" = 000 ] || [ "$c2" = 000 ]; then echo "  !! this server did not answer itself on 80/443"; fi
  done
  [ "$any" = 1 ] || echo "no mux site yet"
  cf_hint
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
    apt-get install -y nginx certbot python3-certbot-nginx openssl curl || true
    command -v nginx >/dev/null && command -v certbot >/dev/null || die "install failed"
    if command -v ufw >/dev/null && ufw status | grep -q '^Status: active'; then ufw allow 80/tcp; ufw allow 443/tcp; fi
    if ! [ "$0" -ef /usr/local/bin/mux ]; then install -m 755 "$0" /usr/local/bin/mux; fi
    printf '#!/bin/sh\n/usr/local/bin/mux cf-update >/dev/null 2>&1\n' > /etc/cron.weekly/mux-cf-update; chmod 755 /etc/cron.weekly/mux-cf-update
    systemctl enable nginx
    base_setup
    echo "Installed. Command: mux"
    if [ -z "$(others)" ]; then
      if has_sites; then fix; else systemctl start nginx || true; fi
    else
      echo "WARNING: these still use port 80/443. Move them first (store: mux store DOMAIN):"; others
    fi ;;
  add) [ $# -eq 3 ] || die "mux add DOMAIN PORT|FOLDER"; add "$2" "$3" ;;
  store) [ $# -eq 2 ] || die "mux store DOMAIN"; store "$2" ;;
  fix) fix "${2:-}" ;;
  doctor) doctor ;;
  cf-update) cf_update ;;
  cert)   # cert DOMAIN CERT.pem KEY.pem  (Cloudflare Origin CA, for SSL mode "Full (strict)")
    [ $# -eq 4 ] || die "mux cert DOMAIN CERT.pem KEY.pem"; d="${2,,}"; domain_ok "$d"
    is_mux "$d" || die "$d was not added by mux"
    [ -f "$3" ] && [ -f "$4" ] || die "certificate or key file not found"
    mkdir -p "$SSL/$d"; chmod 700 "$SSL"
    install -m 600 "$3" "$SSL/$d/custom.crt"; install -m 600 "$4" "$SSL/$d/custom.key"
    write_site "$d" "$(target_of "$AV/$d")"; apply; echo "Certificate installed for $d" ;;
  list)
    for f in "$AV"/*; do
      if [ -f "$f" ] && head -n1 "$f" | grep -qx '# mux'; then d=$(basename "$f"); echo "$d -> $(target_of "$f")   [cert: $(cert_kind "$d")]"; fi
    done ;;
  remove)
    [ $# -eq 2 ] || die "mux remove DOMAIN"; domain_ok "$2"
    is_mux "$2" || die "$2 was not added by mux"
    rm -f "$AV/$2" "$EN/$2" "$APPS/$2.conf"; nginx -t && systemctl reload nginx; echo "Removed $2" ;;
  *) die "commands: new, add, store, fix, doctor, cf-update, cert, list, remove" ;;
esac
