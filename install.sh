#!/bin/bash
# visibleTech Store - installer + VPS manager.   bash <(curl -fsSL https://raw.githubusercontent.com/wavy07/clients/main/install.sh)
[ "$EUID" -eq 0 ] || { echo "Run as root."; exit 1; }
REPO="https://raw.githubusercontent.com/wavy07/clients/main"
DIR=/etc/visibleTech-store; BIN=/usr/local/bin/visibleTech-store.php; SVC=visibleTech-store
C0=$'\e[0m'; CG=$'\e[32m'; CR=$'\e[31m'; CY=$'\e[33m'; CC=$'\e[36m'; CB=$'\e[1m'
st() { STORE_DIR=$DIR php $BIN "$@"; local r=$?; id vstore >/dev/null 2>&1 && chown -R vstore:vstore $DIR 2>/dev/null; return $r; }
harden_service() {  # run the store as an unprivileged user + sandbox it (works for old installs too)
  id vstore >/dev/null 2>&1 || useradd --system --no-create-home --shell /usr/sbin/nologin vstore
  mkdir -p $DIR; chown -R vstore:vstore $DIR; chmod 700 $DIR; chmod 600 $DIR/*.db $DIR/settings.json 2>/dev/null
  local f=/etc/systemd/system/$SVC.service
  sed -i "s|^ExecStart=.*|ExecStart=$(command -v php) $BIN serve|" $f; rm -f /usr/local/bin/visibleTech-store.py   # old Python installs are switched to the PHP store here
  grep -q '^Environment=STORE_BIND=' $f || sed -i '/^Environment=STORE_DIR=/a Environment=STORE_BIND=0.0.0.0' $f
  grep -q '^User=vstore' $f || sed -i '/^\[Service\]/a User=vstore\nGroup=vstore\nNoNewPrivileges=true\nPrivateTmp=true\nProtectSystem=strict\nProtectHome=true\nReadWritePaths='"$DIR"'\nProtectKernelTunables=true\nProtectControlGroups=true\nRestrictSUIDSGID=true\nAmbientCapabilities=CAP_NET_BIND_SERVICE\nCapabilityBoundingSet=CAP_NET_BIND_SERVICE' $f
  grep -q '^RestrictNamespaces=' $f || sed -i '/^\[Service\]/a PrivateDevices=true\nProtectKernelModules=true\nProtectKernelLogs=true\nRestrictNamespaces=true\nRestrictRealtime=true\nLockPersonality=true\nRestrictAddressFamilies=AF_INET AF_INET6 AF_UNIX' $f   # extra sandboxing (also applied to old installs)
  systemctl daemon-reload
}
dl() {  # download + reject 404 pages
  local t; t=$(mktemp); curl -fsSL --proto '=https' --tlsv1.2 --max-time 30 "$REPO/$1" -o "$t" && [ -s "$t" ] && ! head -c 20 "$t" | grep -q "404" && install -m "$3" -o root -g root "$t" "$2" || { rm -f "$t"; return 1; }; rm -f "$t"; }
installed() { [ -f /etc/systemd/system/$SVC.service ]; }
ensure_php() {  # the store is written in PHP: php-cli + sqlite + curl (PeterPay requests are sent with PHP cURL)
  need_mods() { local m; m=$(php -m 2>/dev/null); echo "$m" | grep -qix curl && echo "$m" | grep -qix pdo_sqlite && echo "$m" | grep -qix mbstring; }
  command -v php >/dev/null && need_mods && return 0
  echo "Installing PHP..."; apt-get update -y >/dev/null 2>&1; DEBIAN_FRONTEND=noninteractive apt-get install -y php-cli php-curl php-sqlite3 php-mbstring >/dev/null 2>&1
  command -v php >/dev/null && need_mods || echo "${CR}Could not install PHP - run: apt-get install -y php-cli php-curl php-sqlite3 php-mbstring${C0}"
}
store_nginx() {  # $1 = domain, $2 = local port
  local dom=$1
  cat > /etc/nginx/conf.d/visibleTech-store.conf <<EOF
limit_req_zone \$binary_remote_addr zone=vs_req:10m rate=10r/s;
server {
    listen 80;
    server_name $dom;
    server_tokens off;
    client_max_body_size 1m;
    client_body_timeout 15s;
    client_header_timeout 15s;
    location ~ ^/a_[0-9a-f]+/ {   # admin panel only: big config uploads allowed
        client_max_body_size 25m;
        limit_req zone=vs_req burst=40 nodelay;
        proxy_pass http://127.0.0.1:$2;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-Proto \$scheme;
    }
    location / {
        limit_req zone=vs_req burst=30 nodelay;
        proxy_pass http://127.0.0.1:$2;
        proxy_read_timeout 30s;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-Proto \$scheme;
    }
}
EOF
}
has_mux() { [ -x /usr/local/bin/mux ]; }   # the multiplexer owns ports 80/443
cur_port() { grep -shoP 'STORE_PORT=\K[0-9]+' /etc/systemd/system/$SVC.service.d/zz-mux.conf /etc/systemd/system/$SVC.service | head -1; }
free_port() { local p; for p in $(seq 8081 8099); do
  ss -Hltn "( sport = :$p )" | grep -q . || grep -Rqs "127.0.0.1:$p;" /etc/nginx/sites-enabled || { echo $p; return; }; done; return 1; }
mux_domain() {  # add the store to the multiplexer's nginx; other websites stay online
  local dom=$1 mail=$2 port conf=/etc/nginx/conf.d/visibleTech-store.conf site=/etc/nginx/sites-available/$1
  local unit=/etc/systemd/system/$SVC.service bak; bak=$(mktemp -d)
  port=$(cur_port); { [ -n "$port" ] && [ "$port" != 80 ]; } || port=$(free_port) || { echo "${CR}No free port${C0}"; return 1; }
  cp -a $unit $bak/unit; cp -a $conf $bak/conf 2>/dev/null; cp -a $unit.d/zz-mux.conf $bak/drop 2>/dev/null
  head -n1 "$site" 2>/dev/null | grep -qx '# mux' && { cp "$site" $bak/site; rm -f "$site" /etc/nginx/sites-enabled/$dom; }
  mux_undo() { rm -f $conf; cp -a $bak/unit $unit; [ -f $bak/conf ] && cp -a $bak/conf $conf
    [ -f $bak/drop ] && cp -a $bak/drop $unit.d/zz-mux.conf
    [ -f $bak/site ] && { cp $bak/site "$site"; ln -sf "$site" /etc/nginx/sites-enabled/$dom; }
    grep -qx "Environment=STORE_PORT=80" $unit && systemctl stop nginx   # give port 80 back to the store
    systemctl daemon-reload; systemctl restart $SVC; systemctl reload nginx 2>/dev/null
    echo "${CY}Domain was NOT changed; the previous setup is restored.${C0}"; }
  rm -f $unit.d/zz-mux.conf
  sed -i '/^Environment=STORE_PORT=/d;/^Environment=STORE_BIND=/d' $unit
  sed -i "/^Environment=STORE_DIR=/a Environment=STORE_PORT=$port\nEnvironment=STORE_BIND=127.0.0.1" $unit
  harden_service; systemctl restart $SVC
  store_nginx "$dom" "$port"
  if nginx -t && systemctl start nginx && systemctl reload nginx && certbot --nginx -d "$dom" -m "$mail" --agree-tos --non-interactive --redirect; then
    echo "$dom" > $DIR/domain; echo "${CG}✅ Live: https://$dom${C0}"
  else mux_undo; fi
}
install_store() {
  local port bind=0.0.0.0
  if has_mux; then
    bind=127.0.0.1; port=$(cur_port)
    { [ -n "$port" ] && [ "$port" != 80 ]; } || port=$(free_port) || { echo "${CR}No free port${C0}"; return; }
    echo "${CG}Multiplexer found: the store will use local port $port.${C0}"
  else read -p "Port for the website [80]: " port; port=${port:-80}; fi
  [[ "$port" =~ ^[0-9]+$ ]] || { echo "${CR}Invalid port${C0}"; return; }
  ss -ltn "( sport = :$port )" | grep -q LISTEN && ! systemctl is-active -q $SVC && { echo "${CR}Port $port is in use (nginx/apache?). Pick another port.${C0}"; return; }
  command -v curl >/dev/null || { apt-get update -y >/dev/null; apt-get install -y curl >/dev/null; }
  ensure_php
  mkdir -p $DIR
  dl store.php $BIN 755 || { echo "${CR}Cannot download store.php from $REPO${C0}"; return; }
  dl index.html $DIR/index.html 644 || { echo "${CR}Cannot download index.html${C0}"; return; }
  dl app.js $DIR/app.js 644 || { echo "${CR}Cannot download app.js${C0}"; return; }
  dl admin.html $DIR/admin.html 644 || { echo "${CR}Cannot download admin.html${C0}"; return; }
  cat > /etc/systemd/system/$SVC.service <<EOF
[Unit]
Description=visibleTech Store
After=network.target
[Service]
Environment=STORE_DIR=$DIR
Environment=STORE_PORT=$port
Environment=STORE_BIND=$bind
ExecStart=$(command -v php) $BIN serve
Restart=always
RestartSec=2
LimitNOFILE=65535
[Install]
WantedBy=multi-user.target
EOF
  st show >/dev/null; harden_service; systemctl enable --now $SVC >/dev/null 2>&1; sleep 1
  dl install.sh /usr/local/bin/store 755; ln -sf /usr/local/bin/store /usr/local/bin/vstore   # type: store
  has_mux && { echo "${CB}👉 Now choose option 13 to set the store domain.${C0}"; return; }
  command -v ufw >/dev/null && ufw allow "$port"/tcp >/dev/null 2>&1
  admin_info
  systemctl is-active -q $SVC && echo "${CB}👉 Type  store  anytime to open this menu.${C0}"; echo "${CG}✅ Store running: http://$(curl -s4 ifconfig.me):$port  (open port $port in your provider firewall)${C0}" || journalctl -u $SVC -n 15 --no-pager
}
set_domain() {
  read -p "Domain [tz.visibletech.space]: " dom; dom=${dom:-tz.visibletech.space}
  [[ "$dom" =~ ^[A-Za-z0-9.-]+\.[A-Za-z]{2,}$ ]] || { echo "${CR}Invalid domain${C0}"; return; }
  read -p "Email for the HTTPS certificate: " mail; [ -n "$mail" ] || { echo "${CR}Email required${C0}"; return; }
  local ip dip; ip=$(curl -s4 --max-time 8 ifconfig.me); dip=$(getent ahostsv4 "$dom" | awk 'NR==1{print $1}')
  if [ "$ip" != "$dip" ]; then echo "${CY}⚠️ $dom points to '${dip:-nothing}' but this server is $ip.${C0}"
    echo "   Add an A record  $dom -> $ip  at your DNS, wait a few minutes, then try again."; read -p "Continue anyway? (y/n): " y; [ "$y" = y ] || return; fi
  has_mux && { mux_domain "$dom" "$mail"; return; }
  systemctl stop $SVC; systemctl stop nginx 2>/dev/null
  for p in 80 443; do o=$(ss -H -ltnp "( sport = :$p )" | grep -oP 'users:\(\("\K[^"]+' | head -1)
    [ -n "$o" ] && { echo "${CR}❌ Port $p is used by '$o' (e.g. the HAProxy multiplexer / V2Ray nginx on this VPS).${C0}"
      echo "   The domain needs 80/443 free. Use another VPS for the store, or free those ports first."; systemctl start $SVC; return; }; done
  vt_back() { rm -f /etc/nginx/conf.d/visibleTech-store.conf; systemctl stop nginx 2>/dev/null; rm -f $DIR/domain   # undo: store goes back to plain http on port 80, so the site is never left down
    sed -i '/^Environment=STORE_PORT=/d;/^Environment=STORE_BIND=/d' /etc/systemd/system/$SVC.service; sed -i '/^Environment=STORE_DIR=/a Environment=STORE_PORT=80\nEnvironment=STORE_BIND=0.0.0.0' /etc/systemd/system/$SVC.service
    systemctl daemon-reload; systemctl restart $SVC; echo "${CY}Domain/HTTPS was NOT set up. Store is back on http://$(curl -s4 --max-time 8 ifconfig.me)/ (port 80).${C0}"; }
  apt-get update -y >/dev/null 2>&1; DEBIAN_FRONTEND=noninteractive apt-get install --reinstall -y -o Dpkg::Options::="--force-confmiss" nginx nginx-common certbot python3-certbot-nginx >/dev/null 2>&1
  mkdir -p /etc/nginx/conf.d
  [ -s /etc/nginx/nginx.conf ] || { echo "${CR}nginx is broken (no /etc/nginx/nginx.conf). Run: apt-get purge -y nginx nginx-common nginx-core; rm -rf /etc/nginx; apt-get install -y nginx${C0}"; vt_back; return; }
  store_nginx "$dom" 8081
  nginx -t || { echo "${CR}nginx config test failed${C0}"; vt_back; return; }
  sed -i '/^Environment=STORE_PORT=/d;/^Environment=STORE_BIND=/d' /etc/systemd/system/$SVC.service
  sed -i '/^Environment=STORE_DIR=/a Environment=STORE_PORT=8081\nEnvironment=STORE_BIND=127.0.0.1' /etc/systemd/system/$SVC.service
  harden_service; systemctl start $SVC; systemctl enable --now nginx >/dev/null 2>&1; systemctl reload nginx
  command -v ufw >/dev/null && { ufw allow 80/tcp; ufw allow 443/tcp; } >/dev/null 2>&1
  if certbot --nginx -d "$dom" -m "$mail" --agree-tos --non-interactive --redirect; then echo "$dom" > $DIR/domain
    echo "${CG}✅ Live: https://$dom${C0}  (webhook base is now https://$dom/api/webhook/...)"
  else echo "${CR}Certificate failed (check that the DNS A record of $dom points to this server).${C0}"; vt_back; fi
}
edit_packages() {
  while true; do
    echo; st list; echo; echo " p) price   n) package name (Siku 7)   w) sub-name (Wiki 1)   r) recommended tag   t) speed title / range / footer   0) back"
    read -p " 👉 " e; case $e in
      p) read -p "Package number: " n; read -p "New price (0 = free): " v; st edit "$n" price "$v" ;;
      n) read -p "Package number: " n; read -p "New name: " v; st edit "$n" label "$v" ;;
      w) read -p "Package number: " n; read -p "New sub-name: " v; st edit "$n" small "$v" ;;
      r) read -p "Package number to mark recommended: " n; st edit "$n" best 1 ;;
      t) read -p "Speed plan number (1 or 2): " n; read -p "Field (title/range/footer): " f; read -p "New value: " v; st plan "$n" "$f" "$v" ;;
      0) return ;;
    esac; done
}
admin_info() {  # prints the web admin address + login; $1 = reset -> new password
  local out base pw; out=$(st admin $1); pw=$(echo "$out" | awk '/^NEWPASS/{print $2}')
  if [ -f $DIR/domain ]; then base="https://$(cat $DIR/domain)"; else base="http://$(curl -s4 --max-time 8 ifconfig.me):$(grep -oP 'STORE_PORT=\K[0-9]+' /etc/systemd/system/$SVC.service)"; fi
  echo "${CB}🔐 Web admin:${C0} ${CY}$base/$(echo "$out" | awk '/^PATH/{print $2}')${C0}"; echo "   User: $(echo "$out" | awk '/^USER/{print $2}')"
  [ -n "$pw" ] && echo "   Password: ${CY}$pw${C0}  (shown once - save it)" || echo "   Password: hidden (menu 14 -> reset to get a new one)"
}
wipe_all() {  # removes the store completely from this VPS (files, nginx site, domain + certificate, and nginx/certbot if nothing else uses them)
  echo "${CR}${CB}⚠ This permanently deletes the store from this VPS:${C0}"
  echo "   service, program, website files, settings, ALL orders and ALL config stock ($DIR),"
  echo "   the nginx site + domain config + HTTPS certificate, and nginx/certbot themselves if no other website uses them"
  read -p "Type DELETE to confirm: " y; [ "$y" = DELETE ] || { echo "Cancelled."; return; }
  local dom="" f o=0
  [ -f $DIR/domain ] && dom=$(cat $DIR/domain)
  [ -z "$dom" ] && dom=$(grep -h -m1 -oP 'server_name\s+\K[^; ]+' /etc/nginx/conf.d/visibleTech-store.conf 2>/dev/null)
  systemctl disable --now $SVC 2>/dev/null
  rm -f /etc/systemd/system/$SVC.service; systemctl daemon-reload
  # domain + certificate
  if [ -n "$dom" ]; then
    command -v certbot >/dev/null && certbot delete --cert-name "$dom" --non-interactive >/dev/null 2>&1
    rm -rf "/etc/letsencrypt/live/$dom" "/etc/letsencrypt/archive/$dom" "/etc/letsencrypt/renewal/$dom.conf"
  fi
  # nginx site files (every place our config could be)
  rm -f /etc/nginx/conf.d/visibleTech-store.conf /etc/nginx/sites-enabled/visibleTech-store* /etc/nginx/sites-available/visibleTech-store*
  # is nginx used by anything else (V2Ray panel, other sites)?  then keep it
  for f in /etc/nginx/conf.d/*.conf /etc/nginx/sites-enabled/*; do [ -e "$f" ] && [ "$(basename "$f")" != default ] && o=1; done
  has_mux && o=1
  if command -v nginx >/dev/null; then
    if [ $o = 0 ]; then
      systemctl disable --now nginx 2>/dev/null
      DEBIAN_FRONTEND=noninteractive apt-get purge -y nginx nginx-common nginx-core certbot python3-certbot-nginx >/dev/null 2>&1
      apt-get autoremove -y >/dev/null 2>&1; rm -rf /etc/nginx /var/www/html/index.nginx-debian.html
      [ -d /etc/letsencrypt/live ] && [ -z "$(ls -A /etc/letsencrypt/live 2>/dev/null | grep -v README)" ] && rm -rf /etc/letsencrypt
      echo "   nginx + certbot removed"
    else
      nginx -t >/dev/null 2>&1 && systemctl reload nginx 2>/dev/null
      echo "   ${CY}nginx kept: other sites/configs on this VPS still use it (store site removed from it)${C0}"
    fi
  fi
  rm -rf "$DIR"; rm -f $BIN /usr/local/bin/store /usr/local/bin/vstore; id vstore >/dev/null 2>&1 && userdel vstore 2>/dev/null
  echo "${CG}✅ Everything deleted. Nothing of the store is left on this VPS.${C0}"; exit 0
}
need() { installed || { echo "${CY}Install first (option 1).${C0}"; return 1; }; }
ddos() {  # store ddos on|off : strict limits while under attack
  local c=/etc/nginx/conf.d/visibleTech-store.conf n=/etc/visibleTech-store/nginx.normal r
  [ -f $c ] || { echo "No nginx config: set up Domain + HTTPS first (option 13)."; return 1; }
  case $1 in
    on) grep -q '# ddos-on' $c && { echo "Attack mode is already ON"; return; }
      cp $c $n
      sed -i 's/rate=10r\/s/rate=5r\/s/; s/burst=30 nodelay/burst=20 nodelay/' $c
      for r in 173.245.48.0/20 103.21.244.0/22 103.22.200.0/22 103.31.4.0/22 141.101.64.0/18 108.162.192.0/18 190.93.240.0/20 188.114.96.0/20 197.234.240.0/22 198.41.128.0/17 162.158.0.0/15 104.16.0.0/13 104.24.0.0/14 172.64.0.0/13 131.0.72.0/22; do
        sed -i "/server_tokens off;/a \    set_real_ip_from $r;" $c; done
      sed -i '/server_tokens off;/a \    # ddos-on\n    real_ip_header CF-Connecting-IP;\n    limit_conn vs_conn 20;' $c
      sed -i '1i limit_conn_zone $binary_remote_addr zone=vs_conn:10m;' $c
      nginx -t && systemctl reload nginx && echo "Attack mode ON" || { cp $n $c; echo "Failed, normal config kept"; } ;;
    off) grep -q '# ddos-on' $c || { echo "Attack mode is already OFF"; return; }
      cp $n $c; nginx -t && systemctl reload nginx && echo "Attack mode OFF" ;;
    *) echo "Use: store ddos on|off" ;;
  esac
}
menu() {
  while true; do
    clear; echo "${CB}${CC}╔══════════════════════════════════════╗"; echo "║      visibleTech STORE MANAGER       ║"; echo "╚══════════════════════════════════════╝${C0}"
    systemctl is-active -q $SVC && echo " Status: ${CG}running${C0}" || echo " Status: ${CR}stopped / not installed${C0}"
    echo " 1) Install / Repair      7) Edit packages / prices
 2) Show settings         8) Contact (name / WhatsApp / YouTube)
 3) Add configs (stock)   9) Payment API + webhook URL
 4) Stock                10) Update from GitHub
 5) Latest orders        11) Restart / logs
 6) Confirm order paid   12) Uninstall
 13) Domain + HTTPS
 14) Web admin address / reset password
 15) ${CR}DELETE everything${C0} (script + all files + orders/stock)     0) Exit"
    read -p " 👉 " o
    case $o in
      1) install_store ;;
      2) need && st show ;;
      3) need && { read -p "Folder (each file = 1 config) OR file (one config per line): " f; read -p "Speed (middle/normal): " sp; read -p "Duration id (wiki1/wiki2/mwezi1): " du; [ -e "$f" ] && st addconfigs "$f" "$sp" "$du" || echo "${CR}Not found${C0}"; } ;;
      4) need && st stock ;;
      5) need && st orders ;;
      6) need && { read -p "Order token: " t; st confirm "$t"; } ;;
      7) need && edit_packages ;;
      8) need && { read -p "Key (name/whatsapp/youtube/network): " k; read -p "Value: " v; st set "$k" "$v"; } ;;
      9) need && { read -p "Provider API URL (SonicPesa: https://api.sonicpesa.com): " u; read -p "API key (epk_... / pk_...): " k; read -p "API secret / X-Secret-Key (Enter to skip): " sk; read -p "Webhook signing secret (Enter to skip): " ws; st set pay_api_url "$u"; st set pay_api_key "$k"; [ -n "$sk" ] && st set pay_api_secret "$sk"; [ -n "$ws" ] && st set pay_secret "$ws"
         echo "Webhook (POST order_id + status=success|failed): http://YOUR-DOMAIN/api/webhook/$(st show | grep -oP '"webhook_secret":\s*"\K[^"]+')"; } ;;
      10) need && { ensure_php; dl store.php $BIN 755 && dl index.html $DIR/index.html 644 && dl app.js $DIR/app.js 644 && dl admin.html $DIR/admin.html 644 && dl install.sh /usr/local/bin/store 755 && harden_service && systemctl restart $SVC && echo "${CG}Updated (settings, orders and stock kept).${C0}" || echo "${CR}Update failed${C0}"; } ;;
      11) need && { systemctl restart $SVC; journalctl -u $SVC -n 15 --no-pager; } ;;
      12) read -p "Remove service and program? Orders/stock in $DIR are kept (y/n): " y; [ "$y" = y ] && { systemctl disable --now $SVC; rm -f /etc/nginx/conf.d/visibleTech-store.conf /etc/systemd/system/$SVC.service $BIN /usr/local/bin/store /usr/local/bin/vstore; rm -rf /etc/systemd/system/$SVC.service.d; systemctl daemon-reload; systemctl reload nginx 2>/dev/null; } ;;
      13) need && set_domain ;;
      14) need && { admin_info; read -p "Reset the admin password? (y/n): " y; [ "$y" = y ] && admin_info reset; } ;;
      15) wipe_all ;;
      0) exit 0 ;;
    esac
    read -p "Press Enter..." _
  done
}
if [ "$1" = ddos ]; then ddos "$2"; exit; fi
menu
