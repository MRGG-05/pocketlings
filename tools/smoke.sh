#!/bin/bash
d=$1; q=${2:-preset=low&webgl=1}
rm -f /tmp/smoke.png
out=$(cd /tmp/pw && DIST=$d W=640 H=360 WAIT=3000 timeout 280 node shot.mjs "$q" /tmp/smoke "" 2>&1 | grep -v "GL Driver")
echo "$out" | head -12
errs=$(echo "$out" | grep -c -E "error:|PAGEERROR|TIMEOUT")
size=$(stat -c %s /tmp/smoke.png 2>/dev/null || echo 0)
if echo "$out" | grep -q '"backend"' && [ "$errs" = "0" ] && [ "$size" -gt 30000 ]; then echo "RESULT=PASS size=$size"; else echo "RESULT=FAIL errs=$errs size=$size"; fi
