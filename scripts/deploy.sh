#!/bin/sh
# Sends the last commit to a Sprite and restarts the show. Usage: sh scripts/deploy.sh <sprite>
# The new copy is checked before it replaces the old one, so a broken upload never takes her off air.
set -e
export MSYS_NO_PATHCONV=1
S="${1:-but-wait}"; FLY="${FLY:-fly}"; V=$(git rev-parse --short HEAD); PACK=".git/deploy-$V.tgz"
git archive --format=tar.gz -o "$PACK" HEAD
SUM=$(sha256sum "$PACK" | cut -d' ' -f1)
"$FLY" sprites file push -s "$S" "$PACK" "/home/sprite/deploy-$V.tgz"
"$FLY" sprites exec -s "$S" --no-port-forward -- /bin/sh -c "
  set -e; cd ~; echo '$SUM  deploy-$V.tgz' | sha256sum -c -
  mkdir -p data releases/$V; tar xzf deploy-$V.tgz -C releases/$V; test -f releases/$V/server/index.js
  [ -L app ] || mv app app-before-releases; ln -sfn releases/$V app
  if sprite-env services get http | grep -q server/index.js; then sprite-env services restart http >/dev/null; else
  sprite-env services create http --http-port 8080 --restart always --env DATA_DIR=/home/sprite/data --env PORT=8080 -- /bin/sh -c 'cd /home/sprite/app && exec node server/index.js' >/dev/null; fi
  sleep 3; curl -s --retry 5 --retry-connrefused http://127.0.0.1:8080/api/health; echo; readlink app"
