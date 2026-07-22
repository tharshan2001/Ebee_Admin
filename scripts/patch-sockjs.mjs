#!/usr/bin/env node
// Patch sockjs-client@1.6.1 to swallow Permissions-Policy violations
// when registering the 'unload' listener. The library is abandoned
// (last release Aug 2022) and its IE-compat 'attachEvent' wrapper calls
// addEventListener('unload', ...) unconditionally. Chrome/Edge flag
// that under their Permissions-Policy. The unload handler is only
// needed for IE quirks — modern browsers clean up the WebSocket on
// page unload automatically.
//
// Vite's dev server serves dist/sockjs.min.js (the minified bundle),
// so we must patch BOTH:
//   - lib/utils/event.js          (used by Node consumers, e.g. tests)
//   - dist/sockjs.min.js           (used by Vite/the browser)
// See https://github.com/sockjs/sockjs-client/issues/547
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(process.cwd(), 'node_modules/sockjs-client');

function patch(file, before, after, label) {
  const target = path.join(root, file);
  if (!fs.existsSync(target)) return false;
  const src = fs.readFileSync(target, 'utf8');
  if (src.includes(after)) {
    console.log(`[patch-sockjs] ${label}: already patched`);
    return true;
  }
  if (!src.includes(before)) {
    console.log(`[patch-sockjs] ${label}: upstream source changed, skipping`);
    return false;
  }
  fs.writeFileSync(target, src.replace(before, after), 'utf8');
  console.log(`[patch-sockjs] ${label}: patched`);
  return true;
}

// 1) Unminified source — used by Node consumers (Playwright? scripts?)
const unminifiedBefore = `attachEvent: function(event, listener) {
    if (typeof global.addEventListener !== 'undefined') {
      global.addEventListener(event, listener, false);
    } else if (global.document && global.attachEvent) {`;
const unminifiedAfter = `attachEvent: function(event, listener) {
    if (typeof global.addEventListener !== 'undefined') {
      try { global.addEventListener(event, listener, false); }
      catch (e) { /* modern browsers may block 'unload' via Permissions-Policy */ }
    } else if (global.document && global.attachEvent) {`;
patch('lib/utils/event.js', unminifiedBefore, unminifiedAfter, 'unminified lib/utils/event.js');

// 2) Minified bundle — what Vite actually serves to the browser
const minifiedBefore = `s.addEventListener(e,t,!1)`;
const minifiedAfter = `try{s.addEventListener(e,t,!1)}catch(e){}`;
patch('dist/sockjs.min.js', minifiedBefore, minifiedAfter, 'minified dist/sockjs.min.js');

// 3) Unminified dist bundle — served in some setups
const distBefore = `global.addEventListener(event, listener, false);`;
const distAfter = `try { global.addEventListener(event, listener, false); }
      catch (e) { /* modern browsers may block 'unload' via Permissions-Policy */ }`;
patch('dist/sockjs.js', distBefore, distAfter, 'unminified dist/sockjs.js');
