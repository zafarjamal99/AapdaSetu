#!/usr/bin/env bash
# Invoked as root on the dedicated Azure VM from operate.ps1.
set -euo pipefail
umask 077
root=/srv/aapdasetu
admin=/home/aapdaops
stage=${4:?staging directory required}
[[ $stage =~ ^\.aapda-[a-f0-9]{32}$ ]]
stage="$admin/$stage"
app=aapdasetu-api
network=aapdasetu
install -d -m 0700 "$root" "$root/backups" "$root/stores"
exec 9>/run/lock/aapdasetu.lock
flock -w 90 9
action=${1:?action required}
host=${2:?Azure hostname required}
[[ $host =~ ^aapdasetu-[a-z0-9]+\.[a-z0-9]+\.cloudapp\.azure\.com$ ]]
snapshot() {
    local target=$1
    [[ $target =~ ^[a-zA-Z0-9-]+\.sqlite3$ ]]
    local data
    data=$(readlink -e "$root/current")
    docker run --rm --user 10001:10001 --network none --read-only --cap-drop ALL \
        --security-opt no-new-privileges --mount "type=bind,src=$data,dst=/data" \
        --mount "type=bind,src=$root/backups,dst=/backup" \
        "$(cat "$root/image")" python -m scripts.backup "/backup/$target"
}
start_app() {
    local image=$1 data gateway
    local started
    started=$(date +%s%3N)
    data=$(readlink -e "$root/current")
    [[ $data == "$root/stores/"* ]]
    gateway=$(docker network inspect -f '{{(index .IPAM.Config 0).Gateway}}' "$network")
    docker run -d --name "$app" --network "$network" --restart unless-stopped \
        -p 127.0.0.1:8000:8000 --read-only --tmpfs /tmp:size=128m,mode=1777 \
        --init --stop-timeout 30 --pids-limit 256 --cap-drop ALL \
        --security-opt no-new-privileges --log-opt max-size=5m --log-opt max-file=3 \
        --mount "type=bind,src=$data,dst=/data" -e AAPDA_ENV=production \
        -e AAPDA_ORIGIN=https://aapdasetu-six.vercel.app -e "AAPDA_TRUSTED_PROXY=$gateway" \
        -e AAPDA_WEATHER_URL=https://api.open-meteo.com -e AAPDA_FLOOD_URL=https://flood-api.open-meteo.com \
        -e AAPDA_OSRM_URL=https://router.project-osrm.org "$image" || return 1
    for ((i=0; i<60; i++)); do
        if curl -fsS -H 'Host: aapdasetu-six.vercel.app' http://127.0.0.1:8000/api/health 2>/dev/null; then
            printf '%s\n' "$image" > "$root/image"
            echo
            echo "Container launch to first successful local health probe (ms): $(( $(date +%s%3N) - started ))"
            return 0
        fi
        sleep 2
    done
    docker logs --tail 20 "$app" >&2
    echo 'Health check failed. Inspect logs and retained pre-update snapshot before recovery.' >&2
    return 1
}
remove_container() {
    if docker container inspect "$app" >/dev/null 2>&1; then
        docker stop -t 30 "$app" >/dev/null
        docker rm "$app" >/dev/null
    fi
}
case "$action" in
    setup)
        . /etc/os-release
        [[ $ID == ubuntu && $VERSION_ID == 24.04 ]]
        export DEBIAN_FRONTEND=noninteractive
        apt-get update -qq
        apt-get install -y docker.io caddy unattended-upgrades
        unattended-upgrade
        systemctl enable --now docker
        if ! docker network inspect "$network" >/dev/null 2>&1; then docker network create "$network"; fi
        chown 10001:10001 "$root/backups"
        if [[ ! -L $root/current ]]; then
            install -d -m 0700 -o 10001 -g 10001 "$root/stores/initial"
            ln -s "$root/stores/initial" "$root/current"
        fi
        sed "s/{\$AAPDA_AZURE_HOST}/$host/" "$stage/Caddyfile" > "$root/Caddyfile"
        caddy validate --adapter caddyfile --config "$root/Caddyfile"
        install -m 0644 "$root/Caddyfile" /etc/caddy/Caddyfile
        systemctl enable --now caddy
        systemctl reload caddy
        ;;
    deploy)
        sha=${3:?commit required}
        [[ $sha =~ ^[a-f0-9]{40}$ ]]
        image="aapdasetu:$sha"
        docker load --input "$stage/image.tar"
        [[ $(docker image inspect --format '{{.Architecture}}' "$image") == amd64 ]]
        if [[ -f $root/current/aapda.sqlite3 && -f $root/image ]]; then
            snapshot "pre-update-$(date -u +%Y%m%dT%H%M%S%N).sqlite3"
        fi
        remove_container
        start_app "$image"
        ;;
    backup)
        name="backup-$(date -u +%Y%m%dT%H%M%S%N).sqlite3"
        snapshot "$name"
        install -o aapdaops -g aapdaops -m 0600 "$root/backups/$name" "$stage/$name"
        echo "$name"
        ;;
    restore)
        # Validate in a fresh directory, retaining the prior database, WAL and SHM together.
        image=$(cat "$root/image")
        fresh=$(mktemp -d "$root/stores/restored-XXXXXXXX")
        chown 10001:10001 "$fresh"
        install -o 10001 -g 10001 -m 0400 "$stage/restore.sqlite3" "$fresh/input.sqlite3"
        docker run --rm --read-only --cap-drop ALL --security-opt no-new-privileges --network none \
            --mount "type=bind,src=$fresh,dst=/data" "$image" python -m scripts.backup \
            /data/aapda.sqlite3 --source /data/input.sqlite3
        rm -- "$fresh/input.sqlite3"
        previous=$(readlink -e "$root/current")
        remove_container
        ln -sfnT "$fresh" "$root/current"
        if ! start_app "$image"; then
            remove_container
            ln -sfnT "$previous" "$root/current"
            start_app "$image"
            exit 1
        fi
        ;;
    restart) docker restart -t 30 "$app";;
    logs) docker logs --tail 80 "$app";;
    stats)
        docker stats --no-stream "$app"
        docker exec "$app" sh -c 'for f in memory.current memory.peak; do if test -r "/sys/fs/cgroup/$f"; then printf "%s bytes: " "$f"; cat "/sys/fs/cgroup/$f"; fi; done'
        curl -fsS -o /dev/null -w 'Loopback API health: HTTP %{http_code}, %{time_total}s\n' \
            -H 'Host: aapdasetu-six.vercel.app' http://127.0.0.1:8000/api/health
        df -h "$root"
        du -sh "$root/current/" "$root/backups"
        ;;
    receipt)
        [[ ${5:-} =~ ^[1-9][0-9]*$ && ${6:-} =~ ^[0-9a-f]{20}$ ]]
        docker exec -i "$app" python - "$5" "$6" < "$stage/check_receipt.py"
        ;;
    *) exit 2;;
esac
