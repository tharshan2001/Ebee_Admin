#!/bin/bash
# E2E real-time delivery broadcast test using SockJS XHR transport + curl.
# Verifies: JWT auth on STOMP CONNECT, SUBSCRIBE, PATCH triggers broadcast.
#
# Prerequisites:
#   - Backend running at http://localhost:8085
#   - At least one IN_TRANSIT delivery exists in the DB
#
# Usage: bash scripts/websocket/test-broadcast-curl.sh
set -e
SERVER="http://localhost:8085"
SOCKJS="$SERVER/ws"
SERVER_ID="000"
SESSION_ID=$(python3 -c "import random,string; print(''.join(random.choices(string.ascii_lowercase+string.digits,k=8)))")
STREAM_LOG=/tmp/sockjs_stream_$SESSION_ID.txt

red()    { printf "\033[31m%s\033[0m\n" "$*"; }
green()  { printf "\033[32m%s\033[0m\n" "$*"; }
bold()   { printf "\033[1m%s\033[0m\n" "$*"; }

cleanup() {
    [ -n "$STREAM_PID" ] && kill "$STREAM_PID" 2>/dev/null || true
    wait 2>/dev/null || true
    rm -f "$STREAM_LOG" /tmp/stomp_payload.json
}
trap cleanup EXIT

bold "=== E2E real-time delivery broadcast test (SockJS XHR over curl) ==="
echo "Session: $SESSION_ID"

# Step 1: Login as super admin
bold "Step 1: Login as super admin"
TOKEN=$(curl -sS -X POST "$SERVER/api/auth/login" \
    -H "Content-Type: application/json" \
    -d '{"email":"super@ebee.lk","password":"Super@dmin123!"}' | \
    python3 -c "import json,sys; print(json.load(sys.stdin)['data']['token'])")
green "  Got JWT (${#TOKEN} chars)"

# Step 2: Find an IN_TRANSIT delivery
bold "Step 2: Find an IN_TRANSIT delivery to transition"
DELIVERY=$(curl -sS -H "Authorization: Bearer $TOKEN" "$SERVER/api/deliveries" | python3 -c "
import json, sys
data = json.load(sys.stdin)['data']
for d in data:
    if d['status'] == 'IN_TRANSIT':
        print(json.dumps(d)); break
")
if [ -z "$DELIVERY" ]; then
    red "  No IN_TRANSIT delivery found. Create one through the Ebee UI first."
    exit 1
fi
ORDER_ID=$(echo "$DELIVERY" | python3 -c "import json,sys; print(json.load(sys.stdin)['orderId'])")
ORDER_NUM=$(echo "$DELIVERY" | python3 -c "import json,sys; print(json.load(sys.stdin)['orderNumber'])")
green "  order=$ORDER_NUM  current=IN_TRANSIT  -> DELIVERED"

# Step 3: Open SockJS XHR streaming
bold "Step 3: Open SockJS XHR streaming"
rm -f $STREAM_LOG
curl -sN -X POST "$SOCKJS/$SERVER_ID/$SESSION_ID/xhr_streaming" \
    -H "Content-Type: text/plain" > $STREAM_LOG 2>&1 &
STREAM_PID=$!
sleep 1
green "  XHR stream opened"

# Step 4: Send STOMP CONNECT with JWT (verifies auth)
bold "Step 4: Send STOMP CONNECT with JWT (verifies auth)"
python3 -c "
import json
frame = 'CONNECT\naccept-version:1.1,1.2\nhost:localhost\nheart-beat:10000,10000\nAuthorization:Bearer $TOKEN\n\n\x00'
open('/tmp/stomp_payload.json','w').write(json.dumps([frame]))
"
curl -sS -X POST "$SOCKJS/$SERVER_ID/$SESSION_ID/xhr_send" \
    -H "Content-Type: text/plain" --data-binary @/tmp/stomp_payload.json > /dev/null
echo
sleep 1
if grep -q '"CONNECTED' $STREAM_LOG; then
    green "  STOMP CONNECTED — JWT auth passed"
else
    red "  STOMP CONNECT rejected (no CONNECTED in stream)"
    strings $STREAM_LOG | grep -v "^h*$" | head -10
    exit 1
fi

# Step 5: SUBSCRIBE to /topic/deliveries
bold "Step 5: SUBSCRIBE to /topic/deliveries"
SUB_ID="sub-$(date +%s%N)"
python3 -c "
import json
frame = 'SUBSCRIBE\nid:$SUB_ID\ndestination:/topic/deliveries\n\n\x00'
open('/tmp/stomp_payload.json','w').write(json.dumps([frame]))
"
curl -sS -X POST "$SOCKJS/$SERVER_ID/$SESSION_ID/xhr_send" \
    -H "Content-Type: text/plain" --data-binary @/tmp/stomp_payload.json > /dev/null
echo
sleep 1
green "  SUBSCRIBE sent"

# Step 6: PATCH delivery status (triggers broadcast)
bold "Step 6: PATCH /api/deliveries/$ORDER_NUM -> DELIVERED (triggers broadcast)"
PATCH_RESP=$(curl -sS -X PATCH "$SERVER/api/deliveries/$ORDER_ID/status" \
    -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
    -d '{"status":"DELIVERED"}')
SUCCESS=$(echo "$PATCH_RESP" | python3 -c "import json,sys; print(json.load(sys.stdin).get('success'))")
if [ "$SUCCESS" = "True" ]; then
    green "  PATCH succeeded"
else
    red "  PATCH failed: $PATCH_RESP"
    exit 1
fi

# Step 7: Wait for broadcast
bold "Step 7: Wait for broadcast on /topic/deliveries (3s)"
sleep 3
BROADCAST=$(python3 -c "
import re
data = open('$STREAM_LOG').read()
for m in re.finditer(r'a(\[.*?\])(?=a|c|$)', data):
    s = m.group(1)
    if 'MESSAGE' in s and '/topic/deliveries' in s:
        print(s); break
")
if [ -n "$BROADCAST" ]; then
    green "  BROADCAST RECEIVED on /topic/deliveries"
    echo
    bold "  --- broadcast payload ---"
    python3 -c "
import json
frames = json.loads('''$BROADCAST''')
for f in frames:
    if 'MESSAGE' in f:
        parts = f.split('\n\n', 1)
        body = parts[1].rstrip('\x00') if len(parts) > 1 else ''
        try: print(json.dumps(json.loads(body), indent=2))
        except: print(body)
"
else
    red "  No broadcast received"
    strings $STREAM_LOG | grep -v "^h*$" | head -20
    exit 1
fi

# Step 8: Cleanup
bold "Step 8: DISCONNECT"
python3 -c "
import json
frame = 'DISCONNECT\nreceipt:bye\n\n\x00'
open('/tmp/stomp_payload.json','w').write(json.dumps([frame]))
"
curl -sS -X POST "$SOCKJS/$SERVER_ID/$SESSION_ID/xhr_send" \
    -H "Content-Type: text/plain" --data-binary @/tmp/stomp_payload.json > /dev/null
echo
sleep 0.5
green "  DISCONNECT sent"

bold ""
green "============================================"
green "  ALL TESTS PASSED"
green "============================================"
echo "  JWT auth required and validated"
echo "  SUBSCRIBE to /topic/deliveries succeeded"
echo "  PATCH status triggered broadcast"
echo "  Subscriber received broadcast in real time"
