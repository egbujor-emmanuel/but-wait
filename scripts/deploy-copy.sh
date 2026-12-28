#!/bin/sh
# Puts the last commit on the stand-by copy at Vercel. Usage: sh scripts/deploy-copy.sh
# It is packed outside the repository, because only the copy needs a package, a function and a timer.
set -e
STAGE="$(mktemp -d)"; ROOT="$(git rev-parse --show-toplevel)"
git archive HEAD public server cloud | tar -x -C "$STAGE"
mkdir -p "$STAGE/api" "$STAGE/static" "$STAGE/.vercel"
cp "$ROOT/.vercel/project.json" "$STAGE/.vercel/"
mv "$STAGE/cloud/vercel.json" "$STAGE/cloud/package.json" "$STAGE/"
echo "export { default } from '../cloud/index.js';" > "$STAGE/api/index.js"
echo "The channel itself is served by api/index.js." > "$STAGE/static/about.txt"
cd "$STAGE" && vercel deploy --prod --yes
