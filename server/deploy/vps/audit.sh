#!/usr/bin/env bash
# Read-only security audit of the API host. Changes nothing.
#
#   ssh root@<vps> 'bash -s' < server/deploy/vps/audit.sh
#
# Every line starts with OK, WARN or INFO, so the output can be pasted back and
# read at a glance. Run it before touching the firewall, and again after.
set -u

ok()   { printf 'OK    %s\n' "$*"; }
warn() { printf 'WARN  %s\n' "$*"; }
info() { printf 'INFO  %s\n' "$*"; }
have() { command -v "$1" >/dev/null 2>&1; }

echo "== host"
info "kernel running: $(uname -r)"
latest=$(ls /lib/modules 2>/dev/null | sort -V | tail -1)
[ -n "$latest" ] && [ "$latest" != "$(uname -r)" ] && warn "a newer kernel is installed ($latest): a reboot is pending"
[ -f /var/run/reboot-required ] && warn "/var/run/reboot-required exists"
[ -d "/lib/modules/$(uname -r)" ] && ok "modules for the running kernel are present" || warn "no /lib/modules/$(uname -r): netfilter modules cannot load"
[ -s /proc/sys/kernel/modprobe ] && ok "kernel modprobe path is set" || warn "/proc/sys/kernel/modprobe is empty: netfilter modules are NOT autoloaded (this locked ufw out on 2026-12-05)"
[ -f /etc/modules-load.d/ufw.conf ] && ok "ufw preloads its modules (/etc/modules-load.d/ufw.conf)" || warn "no /etc/modules-load.d/ufw.conf"

echo "== firewall"
if have ufw; then
  st=$(ufw status 2>/dev/null | head -1)
  case "$st" in *active*) ok "ufw: $st" ;; *) warn "ufw: $st" ;; esac
  info "ufw default policy: $(ufw status verbose 2>/dev/null | grep -i '^Default')"
  ufw status numbered 2>/dev/null | sed -n '1,40p' | sed 's/^/INFO  /'
else
  warn "ufw is not installed"
fi

echo "== listening sockets (anything on 0.0.0.0 or :: is reachable unless filtered)"
if have ss; then
  ss -H -tulpn 2>/dev/null | awk '{print $1, $5, $7}' | sed 's/^/INFO  /'
  exposed=$(ss -H -tlnp 2>/dev/null | awk '$4 !~ /^(127\.|\[::1\]|::1)/ {print $4}' | sed 's/.*://' | sort -un | tr '\n' ' ')
  info "TCP ports open on a public address: ${exposed:-none}"
  for p in 5432 6379 8080 7880 9100 2375 2376; do
    echo " $exposed " | grep -q " $p " && warn "port $p is listening publicly (database, cache, API, SFU or metrics should sit behind Caddy or loopback)"
  done
fi

echo "== docker (published ports BYPASS ufw: Docker writes its own iptables rules)"
if have docker; then
  docker ps --format '{{.Names}}\t{{.Ports}}' 2>/dev/null | while IFS=$'\t' read -r name ports; do
    case "$ports" in
      *0.0.0.0:*|*:::*) warn "container $name publishes to all interfaces: $ports" ;;
      "") info "container $name: no published ports" ;;
      *) ok "container $name: $ports" ;;
    esac
  done
  docker ps --format '{{.Names}}' 2>/dev/null | while read -r n; do
    [ "$(docker inspect -f '{{.HostConfig.Privileged}}' "$n" 2>/dev/null)" = "true" ] && warn "container $n is privileged"
  done
else
  info "docker not installed"
fi

echo "== ssh (effective configuration)"
if have sshd; then
  cfg=$(sshd -T 2>/dev/null)
  v() { echo "$cfg" | awk -v k="$1" '$1==k {print $2; exit}'; }
  [ "$(v passwordauthentication)" = "no" ] && ok "PasswordAuthentication no" || warn "PasswordAuthentication $(v passwordauthentication)"
  case "$(v permitrootlogin)" in no) ok "PermitRootLogin no" ;; prohibit-password|without-password) ok "PermitRootLogin $(v permitrootlogin) (key only)" ;; *) warn "PermitRootLogin $(v permitrootlogin)" ;; esac
  [ "$(v pubkeyauthentication)" = "yes" ] && ok "PubkeyAuthentication yes" || warn "PubkeyAuthentication $(v pubkeyauthentication)"
  [ "$(v kbdinteractiveauthentication)" = "no" ] && ok "KbdInteractiveAuthentication no" || warn "KbdInteractiveAuthentication $(v kbdinteractiveauthentication)"
  info "port $(v port), MaxAuthTries $(v maxauthtries)"
fi
if have fail2ban-client; then
  systemctl is-active --quiet fail2ban && ok "fail2ban active ($(fail2ban-client status 2>/dev/null | grep 'Jail list' | sed 's/.*://'))" || warn "fail2ban installed but not active"
else
  warn "fail2ban is not installed"
fi

echo "== secrets on disk"
for f in /opt/yo/.env /opt/yo-bots/*.env /opt/socialize/*.json /opt/yo/*.json; do
  [ -e "$f" ] || continue
  perm=$(stat -c '%a' "$f"); own=$(stat -c '%U:%G' "$f")
  case "$perm" in 600|400) ok "$f  mode $perm  owner $own" ;; *) warn "$f  mode $perm  owner $own (want 600)" ;; esac
done
if [ -d /opt/yo ]; then
  find /opt/yo /opt/yo-bots -maxdepth 2 -type f \( -name '*.pem' -o -name '*.key' -o -name '*credentials*' -o -name '*service*account*' \) ! -name '*.sql' ! -path '*/migrations/*' 2>/dev/null | while read -r f; do
    perm=$(stat -c '%a' "$f"); case "$perm" in 600|400) ok "$f mode $perm" ;; *) warn "$f mode $perm (want 600)" ;; esac
  done
fi

echo "== the API service"
if systemctl cat yo-api >/dev/null 2>&1; then
  user=$(systemctl show yo-api -p User --value)
  [ -n "$user" ] && ok "yo-api runs as $user" || warn "yo-api runs as root (no User= in the unit)"
  info "systemd exposure: $(systemd-analyze security yo-api --no-pager 2>/dev/null | tail -1)"
else
  info "no yo-api unit on this host"
fi

echo "== updates"
if have unattended-upgrade || [ -f /etc/apt/apt.conf.d/20auto-upgrades ]; then
  grep -q 'Unattended-Upgrade "1"' /etc/apt/apt.conf.d/20auto-upgrades 2>/dev/null && ok "unattended security upgrades enabled" || warn "unattended upgrades not enabled"
fi
n=$(apt list --upgradable 2>/dev/null | grep -c upgradable)
[ "$n" -gt 10 ] && warn "$n packages upgradable" || info "$n packages upgradable"

echo "== caddy"
have caddy && caddy validate --config /etc/caddy/Caddyfile >/dev/null 2>&1 && ok "Caddyfile validates" || warn "Caddyfile does not validate or caddy is missing"
grep -q "TRUSTED_PROXIES" /opt/yo/.env 2>/dev/null && ok "TRUSTED_PROXIES is set: $(grep TRUSTED_PROXIES /opt/yo/.env | cut -d= -f2)" || warn "TRUSTED_PROXIES is not set in /opt/yo/.env: per-IP rate limits see only the proxy"
grep -q "^AUTH_DEV_CODES=true" /opt/yo/.env 2>/dev/null && warn "AUTH_DEV_CODES=true: anyone who knows a number can sign in as it" || ok "AUTH_DEV_CODES is off"
grep -q "^AUTH_TEST_CODES_UNTIL=." /opt/yo/.env 2>/dev/null && warn "$(grep "^AUTH_TEST_CODES_UNTIL=" /opt/yo/.env): until then anyone who knows a number can sign in as it"
