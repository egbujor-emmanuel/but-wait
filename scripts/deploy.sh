#!/bin/sh
# Sends the last commit to a Sprite and restarts the show. Usage: sh scripts/deploy.sh <sprite>
set -e
export MSYS_NO_PATHCONV=1
S="${1:-but-wait}"; FLY="${FLY:-fly}"
git archive --format=tar.gz HEAD | "$FLY" sprites exec -s "$S" --no-port-forward --stdin -- /bin/sh -c '
  set -e; mkdir -p ~/next ~/data; rm -rf ~/next/*; tar xzf - -C ~/next; rm -rf ~/last; [ -d ~/app ] && mv ~/app ~/last; mv ~/next ~/app
  if sprite-env services get http | grep -q server/index.js; then sprite-env services restart http >/dev/null; else
  sprite-env services create http --http-port 8080 --restart always --env DATA_DIR=/home/sprite/data --env PORT=8080 -- /bin/sh -c "cd /home/sprite/app && exec node server/index.js" >/dev/null; fi
  sleep 3; curl -s --retry 5 --retry-connrefused http://127.0.0.1:8080/api/health; echo'
