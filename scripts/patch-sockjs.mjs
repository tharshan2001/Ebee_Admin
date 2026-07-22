#!/usr/bin/env node
// Patch sockjs-client@1.6.1 to swallow Permissions-Policy violations
// when registering the 'unload' listener. The library is abandoned
// (last release Aug 2022) and the IE-compat wrapper at
// lib/utils/event.js calls addEventListener('unload', ...) unconditionally,
// which Chrome/Edge flag as a violation. The unload handler is only needed
// for IE quirks — modern browsers clean up the WebSocket on page unload
// automatically. See https://github.com/sockjs/sockjs-client/issues/547
import fs from 'node:fs';
import path from 'node:path';

const target = path.resolve(
  process.cwd(),
  'node_modules/sockjs-client/lib/utils/event.js'
);

if (!fs.existsSync(target)) {
  console.log('[patch-sockjs] sockjs-client not installed, skipping');
  process.exit(0);
}

const before = fs.readFileSync(target, 'utf8');

// Match the body of `attachEvent` and replace the bare addEventListener
// call with a try/catch that ignores the Permissions-Policy violation.
const original = `attachEvent: function(event, listener) {
    if (typeof global.addEventListener !== 'undefined') {
      global.addEventListener(event, listener, false);
    } else if (global.document && global.attachEvent) {`;

const patched = `attachEvent: function(event, listener) {
    if (typeof global.addEventListener !== 'undefined') {
      try { global.addEventListener(event, listener, false); }
      catch (e) { /* modern browsers may block 'unload' via Permissions-Policy */ }
    } else if (global.document && global.attachEvent) {`;

if (before.includes(patched)) {
  console.log('[patch-sockjs] already patched');
  process.exit(0);
}
if (!before.includes(original)) {
  console.log('[patch-sockjs] upstream source changed, skipping');
  process.exit(0);
}

fs.writeFileSync(target, before.replace(original, patched), 'utf8');
console.log('[patch-sockjs] patched lib/utils/event.js');
