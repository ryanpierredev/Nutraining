#!/bin/sh
set -eu

[ "${RENEWED_LINEAGE:-}" = /etc/letsencrypt-nutraining/live/nutraining-ip ] || exit 0
/usr/sbin/nginx -t
/usr/bin/systemctl reload nginx.service
