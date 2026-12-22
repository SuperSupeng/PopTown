#!/bin/sh
# Run only local workerd processes. Use isolated state even on a developer laptop.
set -eu
export CI=true WRANGLER_SEND_METRICS=false WRANGLER_HIDE_BANNER=true
export PATH="$PWD/node_modules/.bin:$PATH"
work=$(mktemp -d "${TMPDIR:-/tmp}/poptown-edge.XXXXXXXX")
worker_pid=
pages_pid=
cleanup() {
  for pid in "$pages_pid" "$worker_pid"; do
    if [ -n "$pid" ]; then
      kill "$pid" 2>/dev/null || true
      wait "$pid" 2>/dev/null || true
    fi
  done
  if [ -n "$work" ]; then rm -rf -- "$work"; fi
}
trap cleanup EXIT
trap 'exit 1' INT TERM
wait_for_edge() {
  count=0
  until curl --max-time 2 --silent --fail "http://127.0.0.1:$1/readyz" | grep -q '"runtime":"cloudflare"'; do
    count=$((count+1))
    if ! kill -0 "$2" 2>/dev/null || [ "$count" -ge 35 ]; then
      cat "$work"/*.log >&2
      exit 1
    fi
    sleep 1
  done
}
node --input-type=module <<'JS'
import {createServer} from 'node:net'
for(const port of [8787,8788,9421,9422]){
  const listener=createServer()
  listener.on('error',()=>{ console.error('Local Cloudflare check needs port '+port); process.exitCode=1 })
  listener.listen(port,'127.0.0.1',()=>listener.close())
}
JS
if [ "${1:-}" = site ]; then
  node scripts/build-pages.mjs --site
  config=.wrangler/site/wrangler.jsonc
  wrangler deploy --dry-run --config "$config"
  wrangler dev --config "$config" --local --ip 127.0.0.1 --port 8787 --inspector-port 9421 \
    --persist-to "$work/state" --show-interactive-dev-session=false >"$work/worker.log" 2>&1 &
  worker_pid=$!
  pages_dir="$PWD/.wrangler/site/proxy"
else
  node scripts/build-pages.mjs
  pages_dir=build
  (cd worker && wrangler deploy --dry-run)
  (cd worker && exec wrangler dev --local --ip 127.0.0.1 --port 8787 --inspector-port 9421 \
      --persist-to "$work/state" --show-interactive-dev-session=false) >"$work/worker.log" 2>&1 &
  worker_pid=$!
fi
wait_for_edge 8787 "$worker_pid"
(cd cloudflare/pages && exec wrangler pages dev "$pages_dir" --service TOWN_BACKEND=poptown \
    --ip 127.0.0.1 --port 8788 --inspector-port 9422 --show-interactive-dev-session=false) >"$work/pages.log" 2>&1 &
pages_pid=$!
wait_for_edge 8788 "$pages_pid"
node scripts/check-cloudflare.mjs
if [ "${1:-}" = site ]; then
  node scripts/probe.mjs http://127.0.0.1:8788 --release --commit="${GITHUB_SHA:-local}"
else
  node scripts/probe.mjs http://127.0.0.1:8788 --release
  cleanup
  trap - EXIT
  exec sh "$0" site
fi
