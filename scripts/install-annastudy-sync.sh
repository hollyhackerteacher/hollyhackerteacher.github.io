#!/usr/bin/env bash
set -euo pipefail
node_bin="$(command -v node || true)"
if [[ -z "$node_bin" ]] || ! "$node_bin" -e 'process.exit(Number(process.versions.node.split(".")[0]) < 22 ? 1 : 0)'; then
  echo "Node.js 22 or newer is required." >&2
  exit 1
fi
install -d -m 0755 /opt/annastudy
install -d -m 0700 /etc/annastudy
temp_dir="$(mktemp -d)"
trap 'rm -rf -- "$temp_dir"' EXIT
curl -fsSL 'https://raw.githubusercontent.com/hollyhackerteacher/hollyhackerteacher.github.io/04db5602ec0b711c356f106c199b18910834f006/scripts/annastudy-sync.mjs' -o "$temp_dir/sync.mjs"
"$node_bin" --check "$temp_dir/sync.mjs"
install -m 0644 "$temp_dir/sync.mjs" /opt/annastudy/sync.mjs

if [[ ! -s /etc/annastudy/password ]]; then
  read -r -s -p 'Set the password for username Anna: ' password </dev/tty
  printf '\n' >/dev/tty
  [[ -n "$password" ]] || { echo "Password cannot be empty." >&2; exit 1; }
  (umask 077; printf '%s' "$password" >/etc/annastudy/password)
  unset password
fi

cat >/opt/annastudy/start.sh <<'START'
#!/bin/sh
set -eu
ANNASTUDY_PASSWORD="$(cat "$CREDENTIALS_DIRECTORY/password")"
export ANNASTUDY_PASSWORD
exec "$1" /opt/annastudy/sync.mjs
START
chmod 0755 /opt/annastudy/start.sh
cat >/etc/systemd/system/annastudy-sync.service <<UNIT
[Unit]
Description=AnnaStudy progress sync
After=network.target

[Service]
DynamicUser=yes
StateDirectory=annastudy
LoadCredential=password:/etc/annastudy/password
Environment=ANNASTUDY_DATA=/var/lib/annastudy
Environment=PORT=8791
ExecStart=/opt/annastudy/start.sh "$node_bin"
Restart=on-failure

[Install]
WantedBy=multi-user.target
UNIT
systemctl daemon-reload
systemctl enable annastudy-sync.service
systemctl restart annastudy-sync.service
curl -fsS --max-time 5 --retry 5 --retry-connrefused -o /dev/null -w 'Local sync check: HTTP %{http_code}\n' -X OPTIONS -H 'Origin: https://www.fireboltservices.com' http://127.0.0.1:8791/login
