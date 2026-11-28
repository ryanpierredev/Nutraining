#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

if ! sudo test -x /opt/nutraining-certbot/bin/certbot ||
   ! sudo test -f /etc/letsencrypt-nutraining/renewal/nutraining-ip.conf; then
  echo 'A instalação dedicada do Certbot ou o cadastro nutraining-ip não foi encontrado.' >&2
  exit 1
fi

sudo install -D -m 0755 deploy/nutraining-tls-deploy-hook.sh \
  /etc/letsencrypt-nutraining/renewal-hooks/deploy/50-nutraining-nginx
sudo install -m 0644 deploy/nutraining-tls-renew.{service,timer} /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now nutraining-tls-renew.timer
sudo systemctl start nutraining-tls-renew.service
systemctl list-timers --all nutraining-tls-renew.timer
