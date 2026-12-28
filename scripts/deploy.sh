#!/bin/sh
# Sends the last commit to a Sprite and restarts the show. Usage: sh scripts/deploy.sh <sprite>
# The new copy is checked before it replaces the old one, so a broken upload never takes her off air.
# Her recordings are large and rarely change, so they are sent only when the Sprite's copies fail their checksums.
set -e
export MSYS_NO_PATHCONV=1
S="${1:-but-wait}"; FLY="${FLY:-fly}"; V=$(git rev-parse --short HEAD); PACK="$(git rev-parse --git-dir)/deploy-$V.tgz"
on() { "$FLY" sprites exec -s "$S" --no-port-forward -- /bin/sh -c "$1"; }
git archive --format=tar.gz -o "$PACK" HEAD ':!public/voice' ':!evidence/papers'
SUM=$(sha256sum "$PACK" | cut -d' ' -f1)
"$FLY" sprites file push -s "$S" "$PACK" "/home/sprite/deploy-$V.tgz"
on "set -e; cd ~; echo '$SUM  deploy-$V.tgz' | sha256sum -c -; mkdir -p data voice-reel releases/$V; tar xzf deploy-$V.tgz -C releases/$V; test -f releases/$V/server/index.js"
CHECK="cd ~/voice-reel && tr -d '\r' < ../releases/$V/scripts/voice.sums | sha256sum -c --quiet - >/dev/null 2>&1 && echo complete || echo missing"
if on "$CHECK" | grep -q missing; then "$FLY" sprites file push -r -s "$S" public/voice/ /home/sprite/voice-reel/; on "$CHECK" | grep -q complete; fi
on "
  set -e; cd ~; ln -sfn /home/sprite/voice-reel releases/$V/public/voice
  [ -L app ] || [ ! -e app ] || mv app app-before-releases; ln -sfn releases/$V app
  if sprite-env services get http | grep -q server/index.js; then sprite-env services restart http >/dev/null; else
  sprite-env services create http --http-port 8080 --restart always --env DATA_DIR=/home/sprite/data --env PORT=8080 -- /bin/sh -c 'cd /home/sprite/app && exec node server/index.js' >/dev/null; fi
  sleep 3; curl -s --retry 5 --retry-connrefused http://127.0.0.1:8080/api/health; echo; readlink app"
