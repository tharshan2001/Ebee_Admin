// Final E2E test using @stomp/stompjs (matches Ebee frontend)
import { Client } from '@stomp/stompjs';
import SockJS from 'sockjs-client';

const token = process.argv[2];
const orderId = process.argv[3];
const targetStatus = process.argv[4];

let broadcast = null;

const client = new Client({
  webSocketFactory: () => new SockJS('http://localhost:8085/ws'),
  reconnectDelay: 0,
  connectHeaders: { Authorization: `Bearer ${token}` },
  onConnect: () => {
    console.log('[stomp] CONNECTED');
    const sub = client.subscribe('/topic/deliveries', (msg) => {
      console.log('\n========== BROADCAST ==========');
      console.log('Headers:', msg.headers);
      console.log('Body:');
      console.log(msg.body);
      console.log('================================\n');
      broadcast = JSON.parse(msg.body);
    });
    console.log('[stomp] SUBSCRIBED to /topic/deliveries, sub.id=' + sub.id);

    setTimeout(() => triggerPatch(), 200);
    setTimeout(() => triggerPatch(), 500);
    setTimeout(() => triggerPatch(), 1000);
  },
  onStompError: (frame) => console.error('[stomp] ERROR:', frame.headers['message'], frame.body),
  onWebSocketClose: (e) => console.log('[ws] close:', e?.code, e?.reason),
});

let patchCount = 0;
function triggerPatch() {
  if (patchCount > 0) return;
  patchCount++;
  console.log(`\n[curl] PATCH /api/deliveries/${orderId}/status -> ${targetStatus}`);
  fetch(`http://localhost:8085/api/deliveries/${orderId}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
    body: JSON.stringify({ status: targetStatus }),
  })
    .then((r) => r.json())
    .then((d) => {
      console.log(`  success=${d.success}  newStatus=${d.data?.status}`);
    })
    .catch((e) => console.error('  PATCH failed:', e.message));
}

client.activate();

setTimeout(() => {
  if (!broadcast) {
    console.error('\n[FAIL] No broadcast received within 10s');
    process.exit(1);
  }
  console.log('\n[SUCCESS] Broadcast received:');
  console.log(`  order=${broadcast.orderNumber}  ${broadcast.previousStatus} -> ${broadcast.newStatus}`);
  process.exit(0);
}, 10000);
