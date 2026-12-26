#!/bin/sh
# Builds the backup address: the same page on a plain file host. It calls the Sprite when she is up and plays alone when she isn't.
# Usage: sh scripts/backup.sh https://<sprite-url> https://<backup-url> <new folder>
set -e
SPRITE="$1"; HERE="$2"; OUT="$3"
[ -n "$OUT" ] && [ ! -e "$OUT" ] || { echo "give a folder that does not exist yet"; exit 1; }
mkdir -p "$OUT/house"; cp -r public/. "$OUT/"
for f in house safety show lines choose; do cp "server/$f.js" "$OUT/house/"; done
curl -fsS -m 30 "$SPRITE/api/log" | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>console.log(JSON.stringify({saved:Date.now(),nights:JSON.parse(s).nights})))' > "$OUT/nights.json"
sed -e "s|<meta charset=\"utf-8\">|<meta charset=\"utf-8\"><meta name=\"sprite\" content=\"$SPRITE\">|" -e "s|content=\"$SPRITE/og.png\"|content=\"$HERE/og.png\"|" public/index.html > "$OUT/index.html"
CSP="default-src 'self'; connect-src 'self' $SPRITE; style-src 'self' 'unsafe-inline'; img-src 'self' data:; media-src 'self' blob:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'"
cat > "$OUT/_headers" <<H
/*
  Content-Security-Policy: $CSP
  X-Content-Type-Options: nosniff
  Referrer-Policy: no-referrer
  Permissions-Policy: camera=(), geolocation=(), microphone=()
/voice/*
  Cache-Control: public, max-age=604800
H
echo "/my-channel $SPRITE/my-channel 302" > "$OUT/_redirects"
node -e 'const [csp,sprite]=process.argv.slice(1),h=(source,o)=>({source,headers:Object.entries(o).map(([key,value])=>({key,value}))});console.log(JSON.stringify({cleanUrls:true,headers:[h("/(.*)",{"Content-Security-Policy":csp,"X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer","Permissions-Policy":"camera=(), geolocation=(), microphone=()"}),h("/voice/(.*)",{"Cache-Control":"public, max-age=604800"})],redirects:[{source:"/my-channel",destination:sprite+"/my-channel",permanent:false}]},null,2))' "$CSP" "$SPRITE" > "$OUT/vercel.json"
echo "built $OUT: $(find "$OUT" -type f | wc -l) files"
