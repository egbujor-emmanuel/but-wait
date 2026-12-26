#!/bin/sh
# Sends the last commit to a Sprite and restarts the show. Usage: sh scripts/deploy.sh <sprite>
set -e
export MSYS_NO_PATHCONV=1
S="${1:-but-wait}"; FLY="${FLY:-fly}"
git archive --format=tar.gz HEAD | "$FLY" sprites exec -s "$S" --no-port-forward --stdin -- /bin/sh -c '
  set -e; mkdir -p ~/next ~/data; rm -rf ~/next/*; tar xzf - -C ~/next; rm -rf ~/last; [ -d ~/app ] && mv ~/app ~/last; mv ~/next ~/app
  if sprite-env services get http >/dev/null 2>&1; then sprite-env services restart http; else
  sprite-env service register http --port 8080 --protocol http -- /bin/sh -c "cd /home/sprite/app && DATA_DIR=/home/sprite/data PORT=8080 exec node server/index.js"; fi
  sleep 2; curl -s http://127.0.0.1:8080/api/health; echo'
