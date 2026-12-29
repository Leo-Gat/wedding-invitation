#!/bin/bash
# 고정 IP 문자 중계 서버(Ubuntu 24.04)를 처음 켤 때 한 번 돌리는 스크립트.
# 아래 두 값을 바꿔서 쓴다. 바꾼 사본은 저장소에 올리지 않는다.
RELAY_TOKEN='여기에-긴-암호'
STATIC_IP='0.0.0.0'

set -e
apt-get update
apt-get install -y caddy
cat > /etc/caddy/Caddyfile <<EOF
${STATIC_IP//./-}.sslip.io {
	@ok {
		method POST
		path /messages/v4/send-many/detail
		header X-Relay-Token "${RELAY_TOKEN}"
	}
	handle @ok {
		reverse_proxy https://api.solapi.com {
			header_up Host api.solapi.com
			header_up -X-Relay-Token
			header_up -X-Forwarded-For
		}
	}
	handle {
		respond 403
	}
}
EOF
chmod 640 /etc/caddy/Caddyfile
chgrp caddy /etc/caddy/Caddyfile
systemctl restart caddy
