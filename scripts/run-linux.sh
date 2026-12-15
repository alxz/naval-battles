#!/usr/bin/env bash
# Cane, Salt & Gunpowder (repository naval-battles) on a Linux server. From the repository root:
#   bash scripts/run-linux.sh dev       dev server with live reload    -> http://<server>:5173
#   bash scripts/run-linux.sh preview   build, then serve the built game -> http://<server>:4173
#   bash scripts/run-linux.sh test      unit tests and the build only
#   bash scripts/run-linux.sh update    git pull, packages, islands, tests
#   bash scripts/run-linux.sh host      the game server (E1-5a: ONE way to start): build, then serve the game and the sea -> http://<server>:4200/?join
#                                      Settings (bots, speed, seed, side) are changed on the admin page http://<server>:4200/admin?token=<token>
#                                      (token: printed at the start, kept in client/host-logs/admin-token.txt); they are kept between starts.
#                                      Options are optional: bash scripts/run-linux.sh host --port 4200 --no-build --deflate
#                                      Host log: http://<server>:4200/log  and  client/host-logs/
#   bash scripts/run-linux.sh arena     headless bot arena, run after run; logs -> http://<server>:4180
#                                      (more options: bash scripts/run-linux.sh arena --minutes 120 --runs 4)
# Open the address from any computer, iPad or iPhone in the same network.
# To keep it running after you log out, start it inside tmux:  tmux new -s naval
set -euo pipefail
cd "$(dirname "$0")/.."
export PATH="$HOME/.local/bin:$PATH"
mode="${1:-dev}"
address=$(hostname -I 2>/dev/null | awk '{print $1}')

case "$mode" in
  dev)
    echo "== Open http://${address:-<server>}:5173 (Ctrl+C stops)"
    cd client && npx vite --host 0.0.0.0 --port 5173
    ;;
  preview)
    (cd client && npm run build)
    echo "== Open http://${address:-<server>}:4173 (Ctrl+C stops)"
    cd client && npx vite preview --host 0.0.0.0 --port 4173
    ;;
  test)
    cd client && npm test && npm run build
    ;;
  update)
    git pull
    (cd client && npm ci)
    uv run --with numpy --with pillow tools/make_islands.py
    (cd client && npm test)
    ;;
  host|serve)
    echo "== Players open http://${address:-<server>}:4200/?join (each player types his own name in the lobby; the first one presses START; Ctrl+C stops; open the port once: sudo ufw allow 4200/tcp)"
    echo "== Admin page: http://${address:-<server>}:4200/admin?token=<the token printed below>  (host log: /log, also client/host-logs/)"
    cd client && npm run serve -- "${@:2}"
    ;;
  arena)
    echo "== Arena logs at http://${address:-<server>}:4180 (Ctrl+C stops; open the port once: sudo ufw allow 4180/tcp)"
    cd client && npm run headless-arena -- "${@:2}"
    ;;
  *)
    echo "Use: bash scripts/run-linux.sh dev | preview | test | update | host (or serve) | arena" >&2
    exit 1
    ;;
esac
