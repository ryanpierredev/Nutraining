#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
source scripts/node-runtime.sh

service=nutraining-api.service
if ! systemctl cat "$service" >/dev/null 2>&1; then
  echo "Serviço não instalado. Use scripts/install-ec2-service.sh para instalá-lo." >&2
  exit 1
fi

sudo install -D -m 0644 deploy/nutraining-api-availability.conf \
  "/etc/systemd/system/$service.d/30-availability.conf"
sudo systemctl daemon-reload
sudo systemctl enable --now "$service"
systemctl is-enabled "$service"
systemctl show "$service" --property=Restart --property=RestartUSec --property=StartLimitIntervalUSec
if [[ "$(systemctl show --property=Restart --value "$service")" != always ]]; then
  echo "Outra configuração está sobrescrevendo o reinício automático. Confira systemctl cat $service." >&2
  exit 1
fi
PORT=3101 node api/check-health.mjs
