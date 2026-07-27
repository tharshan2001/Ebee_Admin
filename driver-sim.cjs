#!/usr/bin/env node
// Driver Location Simulator using SockJS + STOMP
// Long continuous route following Galle Road, Colombo

const SockJS = require('sockjs-client');
const Stomp = require('stompjs');

const BASE_URL = 'https://ebee.lk';
const WS_URL = 'https://ebee.lk/ws';

// Long continuous route along Galle Road (Colombo) - many points for smooth movement
const ROUTE = [
  // Starting from Fort
  { lat: 6.9271, lng: 79.8412 },
  { lat: 6.9265, lng: 79.8420 },
  { lat: 6.9258, lng: 79.8430 },
  { lat: 6.9252, lng: 79.8440 },
  { lat: 6.9245, lng: 79.8450 },
  { lat: 6.9238, lng: 79.8460 },
  { lat: 6.9232, lng: 79.8470 },
  { lat: 6.9225, lng: 79.8480 },
  // Passing Union Place
  { lat: 6.9218, lng: 79.8490 },
  { lat: 6.9212, lng: 79.8500 },
  { lat: 6.9205, lng: 79.8510 },
  { lat: 6.9198, lng: 79.8520 },
  // Bambalapitiya
  { lat: 6.9192, lng: 79.8530 },
  { lat: 6.9185, lng: 79.8540 },
  { lat: 6.9178, lng: 79.8550 },
  { lat: 6.9172, lng: 79.8560 },
  { lat: 6.9165, lng: 79.8570 },
  // Wellawatte
  { lat: 6.9158, lng: 79.8580 },
  { lat: 6.9152, lng: 79.8590 },
  { lat: 6.9145, lng: 79.8600 },
  { lat: 6.9138, lng: 79.8610 },
  // Dehiwala
  { lat: 6.9132, lng: 79.8620 },
  { lat: 6.9125, lng: 79.8630 },
  { lat: 6.9118, lng: 79.8640 },
  { lat: 6.9112, lng: 79.8650 },
  { lat: 6.9105, lng: 79.8660 },
  // Mount Lavinia
  { lat: 6.9098, lng: 79.8670 },
  { lat: 6.9092, lng: 79.8680 },
  { lat: 6.9085, lng: 79.8690 },
  { lat: 6.9078, lng: 79.8700 },
  { lat: 6.9072, lng: 79.8710 },
  // Continuing south
  { lat: 6.9065, lng: 79.8720 },
  { lat: 6.9058, lng: 79.8730 },
  { lat: 6.9052, lng: 79.8740 },
  { lat: 6.9045, lng: 79.8750 },
  // Ratmalana
  { lat: 6.9038, lng: 79.8760 },
  { lat: 6.9032, lng: 79.8770 },
  { lat: 6.9025, lng: 79.8780 },
  // Moratuwa
  { lat: 6.9018, lng: 79.8790 },
  { lat: 6.9012, lng: 79.8800 },
  { lat: 6.9005, lng: 79.8810 },
  { lat: 6.8998, lng: 79.8820 },
  { lat: 6.8992, lng: 79.8830 },
  // Panadura area
  { lat: 6.8985, lng: 79.8840 },
  { lat: 6.8978, lng: 79.8850 },
  { lat: 6.8972, lng: 79.8860 },
  { lat: 6.8965, lng: 79.8870 },
  // Return journey (going back north)
  { lat: 6.8972, lng: 79.8860 },
  { lat: 6.8978, lng: 79.8850 },
  { lat: 6.8985, lng: 79.8840 },
  { lat: 6.8992, lng: 79.8830 },
  { lat: 6.8998, lng: 79.8820 },
  { lat: 6.9005, lng: 79.8810 },
  { lat: 6.9012, lng: 79.8800 },
  { lat: 6.9018, lng: 79.8790 },
  { lat: 6.9025, lng: 79.8780 },
  { lat: 6.9032, lng: 79.8770 },
  { lat: 6.9038, lng: 79.8760 },
  { lat: 6.9045, lng: 79.8750 },
  { lat: 6.9052, lng: 79.8740 },
  { lat: 6.9058, lng: 79.8730 },
  { lat: 6.9065, lng: 79.8720 },
  { lat: 6.9072, lng: 79.8710 },
  { lat: 6.9078, lng: 79.8700 },
  { lat: 6.9085, lng: 79.8690 },
  { lat: 6.9092, lng: 79.8680 },
  { lat: 6.9098, lng: 79.8670 },
  { lat: 6.9105, lng: 79.8660 },
  { lat: 6.9112, lng: 79.8650 },
  { lat: 6.9118, lng: 79.8640 },
  { lat: 6.9125, lng: 79.8630 },
  { lat: 6.9132, lng: 79.8620 },
  { lat: 6.9138, lng: 79.8610 },
  { lat: 6.9145, lng: 79.8600 },
  { lat: 6.9152, lng: 79.8590 },
  { lat: 6.9158, lng: 79.8580 },
  { lat: 6.9165, lng: 79.8570 },
  { lat: 6.9172, lng: 79.8560 },
  { lat: 6.9178, lng: 79.8550 },
  { lat: 6.9185, lng: 79.8540 },
  { lat: 6.9192, lng: 79.8530 },
  { lat: 6.9198, lng: 79.8520 },
  { lat: 6.9205, lng: 79.8510 },
  { lat: 6.9212, lng: 79.8500 },
  { lat: 6.9218, lng: 79.8490 },
  { lat: 6.9225, lng: 79.8480 },
  { lat: 6.9232, lng: 79.8470 },
  { lat: 6.9238, lng: 79.8460 },
  { lat: 6.9245, lng: 79.8450 },
  { lat: 6.9252, lng: 79.8440 },
  { lat: 6.9258, lng: 79.8430 },
  { lat: 6.9265, lng: 79.8420 },
];

const EMAIL = 'test@gmail.com';
const PASSWORD = 'An#Thar29';

let currentIndex = 0;
let progress = 0;
let token = null;
let stompClient = null;

function calculateBearing(lat1, lng1, lat2, lng2) {
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const lat1Rad = (lat1 * Math.PI) / 180;
  const lat2Rad = (lat2 * Math.PI) / 180;
  const y = Math.sin(dLng) * Math.cos(lat2Rad);
  const x = Math.cos(lat1Rad) * Math.sin(lat2Rad) - Math.sin(lat1Rad) * Math.cos(lat2Rad) * Math.cos(dLng);
  const bearing = (Math.atan2(y, x) * 180) / Math.PI;
  return (bearing + 360) % 360;
}

function createLocation() {
  const from = ROUTE[currentIndex];
  const to = ROUTE[(currentIndex + 1) % ROUTE.length];
  const lat = from.lat + (to.lat - from.lat) * progress;
  const lng = from.lng + (to.lng - from.lng) * progress;
  const bearing = calculateBearing(from.lat, from.lng, to.lat, to.lng);
  const speed = 30 + Math.random() * 20; // 30-50 km/h typical traffic speed

  return {
    latitude: parseFloat(lat.toFixed(6)),
    longitude: parseFloat(lng.toFixed(6)),
    bearing: parseFloat(bearing.toFixed(1)),
    speed: parseFloat(speed.toFixed(1)),
    accuracy: parseFloat((3 + Math.random() * 5).toFixed(1)),
  };
}

async function login() {
  console.log('[Sim] Logging in as', EMAIL);

  const response = await fetch(`${BASE_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: EMAIL, password: PASSWORD }),
  });

  if (!response.ok) {
    throw new Error(`Login failed: ${response.status} ${response.statusText}`);
  }

  const data = await response.json();
  token = data.data.token;
  console.log('[Sim] Login successful');
  return token;
}

function connectStomp() {
  return new Promise((resolve, reject) => {
    console.log('[Sim] Connecting to SockJS:', WS_URL);

    const socket = SockJS(WS_URL);
    stompClient = Stomp.over(socket);

    stompClient.connect(
      { Authorization: `Bearer ${token}` },
      () => {
        console.log('[Sim] STOMP connected');
        resolve(stompClient);
      },
      (err) => {
        console.error('[Sim] STOMP error:', err);
        reject(err);
      }
    );

    socket.onerror = (err) => {
      console.error('[Sim] Socket error:', err);
    };

    socket.onclose = (code, reason) => {
      console.log('[Sim] Socket closed:', code, reason);
    };
  });
}

function sendLocation() {
  if (!stompClient || !stompClient.connected) {
    console.log('[Sim] STOMP not connected');
    return;
  }

  // Smaller progress increment for smoother movement (0.01 instead of 0.05)
  progress += 0.01;
  if (progress >= 1) {
    progress = 0;
    currentIndex = (currentIndex + 1) % ROUTE.length;
  }

  const location = createLocation();

  stompClient.send('/app/driver-locations/update', {
    'content-type': 'application/json',
  }, JSON.stringify(location));

  console.log(`[Sim] ${location.latitude.toFixed(5)}, ${location.longitude.toFixed(5)} | ${location.bearing.toFixed(0)}° | ${location.speed} km/h`);
}

async function run() {
  try {
    await login();
    await connectStomp();

    console.log('[Sim] Starting smooth continuous simulation...');
    console.log('[Sim] Route: Fort -> Bambalapitiya -> Dehiwala -> Mount Lavinia -> Moratuwa (and back)');

    // Send location every 500ms for smooth movement
    sendLocation();
    setInterval(sendLocation, 500);
  } catch (err) {
    console.error('[Sim] Error:', err.message);
    process.exit(1);
  }
}

run();
