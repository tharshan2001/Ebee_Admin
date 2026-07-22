#!/usr/bin/env node
// Patch sockjs-client@1.6.1 to swallow Permissions-Policy violations
// when registering the 'unload' listener. The library is abandoned
// (last release Aug 2022) and its IE-compat 'attachEvent' wrapper calls
// addEventListener('unload', ...) unconditionally. Chrome/Edge flag
// that under their Permissions-Policy. The unload handler is only
// needed for IE quirks — modern browsers clean up the WebSocket on
// page unload automatically.
//
// Vite's dev server pre-bundles deps into node_modules/.vite/deps/ and
// serves the BUNDLED file (not the original node_modules source). The
// bundle is regenerated only on package.json/lock changes or Vite
// restart, so we must patch the source AND delete the Vite cache.
//
//   lib/utils/event.js   (Node consumers, e.g. scripts)
//   dist/sockjs.min.js   (Vite's pre-bundled target)
//   dist/sockjs.js       (unminified dist, served in some setups)
//   .vite/deps/sockjs-client.js + .map   (Vite's cached bundle)
// See https://github.com/sockjs/sockjs-client/issues/547
import fs from 'node:fs';
import path from 'node:path';

const sockjs = path.resolve(process.cwd(), 'node_modules/sockjs-client');
const viteCache = path.resolve(process.cwd(), 'node_modules/.vite/deps');

function patch(file, before, after, label) {
  const target = path.isAbsolute(file) ? file : path.join(sockjs, file);
  if (!fs.existsSync(target)) {
    console.log(`[patch-sockjs] ${label}: not found, skipping`);
    return false;
  }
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

// 1) Unminified source — Node consumers (scripts, Playwright)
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

// 2) Minified dist bundle — source of truth for what Vite bundles
const minifiedBefore = `s.addEventListener(e,t,!1)`;
const minifiedAfter = `try{s.addEventListener(e,t,!1)}catch(e){}`;
patch('dist/sockjs.min.js', minifiedBefore, minifiedAfter, 'minified dist/sockjs.min.js');

// 3) Unminified dist bundle — served in some setups
const distBefore = `global.addEventListener(event, listener, false);`;
const distAfter = `try { global.addEventListener(event, listener, false); }
      catch (e) { /* modern browsers may block 'unload' via Permissions-Policy */ }`;
patch('dist/sockjs.js', distBefore, distAfter, 'unminified dist/sockjs.js');

// 4) Vite's pre-bundled cache — THIS is what the browser actually loads.
//    Deleting it forces Vite to re-bundle from the patched source on
//    the next request. The dev server does not watch node_modules/ for
//    individual file changes, so without this step the patch is
//    applied but never reaches the browser until Vite is restarted.
for (const ext of ['', '.map']) {
  const cached = path.join(viteCache, `sockjs-client${ext}`);
  if (fs.existsSync(cached)) {
    fs.unlinkSync(cached);
    console.log(`[patch-sockjs] removed Vite cache: ${path.relative(process.cwd(), cached)}`);
  } else {
    console.log(`[patch-sockjs] no Vite cache to remove: sockjs-client${ext}`);
  }
}
