# Driver Tracking System - Technical Documentation

## Overview

Real-time driver tracking with smooth truck marker animation and camera following.

## GPS Update Flow

```
Mobile App (GPS every 3s)
    ↓
Backend (DriverLocationService)
    ↓ broadcast on /topic/driver-locations
Frontend (useDriverTracking hook)
    ↓
Marker Animation (RAF + interpolation)
    ↓
Camera Follow (MapController)
```

## GPS Configuration

- **Mobile app interval:** 3000ms (3 seconds)
- **Simulator default:** 3000ms
- **Animation duration:** 3200ms (longer than GPS interval)

> Animation duration must be > GPS interval so animations always overlap, preventing "stop-move-stop" behavior.

## Marker Animation Model

### Display/Prev/Curr Pattern

Each marker maintains three position states:

```typescript
interface MarkerData {
  display: { lat, lng, heading };  // Current visual position on screen
  prev: { lat, lng, heading };       // Position at animation start
  curr: { lat, lng, heading };       // Target position from GPS
  animationStartTime: number;        // RAF timestamp when GPS received
  duration: 3200;                    // Animation length in ms
}
```

### Animation Flow

1. New GPS arrives → `prev = display`, `curr = new position`
2. `animationStartTime = now`
3. RAF loop interpolates: `display = prev + (curr - prev) * easedProgress`
4. Marker moves smoothly toward `curr` over 3200ms
5. Next GPS arrives → repeat

### Why `prev = display` (not `prev = curr`)?

If `prev = curr` on new GPS:
- Animation starts from NEW position
- Visual marker teleports/twitches

If `prev = display`:
- Animation starts from WHERE marker currently is
- Smooth continuation of motion

### Shortest-Angle Heading Interpolation

```typescript
function shortestAngleDiff(from: number, to: number): number {
  let diff = to - from;
  while (diff > 180) diff -= 360;
  while (diff < -180) diff += 360;
  return diff;
}
```

Example: 359° → 2° = -3° (not +357°)

## Camera Following (MapController)

### View Modes

- **Chase:** pitch 65°, follows driver center + bearing
- **Top:** pitch 0°, north-up, follows driver center

### Auto-Follow Behavior

Camera follows driver position without overriding user zoom:

```typescript
map.easeTo({
  center: [driverLng, driverLat],
  bearing: view === "chase" ? driverHeading : 0,
  pitch: view === "chase" ? 65 : 0,
  duration: dynamic,  // 800-3000ms based on distance
  easing: (t) => t * (2 - t),  // quadratic ease-out
  essential: false,  // user can interrupt
});
```

### Duration Scaling

```typescript
const dist = calculateDistance(last, target);
const duration = Math.min(3000, Math.max(800, dist * 50));
```

- Near driver: 800ms (small movement)
- Far driver: 3000ms (smooth long movement)

## Truck Marker Perspectives

| View Mode | Perspective | Rotation |
|-----------|-------------|----------|
| chase3d   | back        | heading  |
| top       | top         | heading  |

Perspective is re-rendered when switching views:

```typescript
const perspective = viewMode === 'chase3d' ? 'back' : 'top';
data.img.src = renderTruckToDataUrl(128, perspective);
```

## Environment Variables

```env
VITE_API_URL=http://localhost:8085/api    # Backend API
VITE_WS_URL=http://localhost:8085/ws       # WebSocket endpoint
```

For production:
```env
VITE_API_URL=https://ebee.lk/api
VITE_WS_URL=https://ebee.lk/ws
```

## Simulator

```bash
cd Ebee_Core/scripts
node driver-location-simulator.js --interval 3000 --speed 40
```

Options:
- `--interval`: GPS update interval in ms (default: 3000)
- `--speed`: Movement speed in km/h (default: 40)
- `--api-url`: Backend URL (default: http://localhost:8085)

## Key Files

- `src/pages/Tracking.tsx` - Main tracking page with DriverMarkers
- `src/components/ui/map-controller.tsx` - Chase/Top view controls + camera
- `src/hooks/useDriverTracking.ts` - STOMP subscription + state
- `src/lib/stompClient.ts` - WebSocket connection management
- `src/components/ui/truck-marker-3d.tsx` - 3D truck rendering

## Common Issues

### Truck not visible
- Check WebSocket connection in console `[stomp] Connected`
- Verify `VITE_WS_URL` matches backend

### Stop-move-stop animation
- Increase animation duration to > GPS interval
- Default: 3200ms for 3000ms GPS

### Camera jitters
- Reduce camera duration minimum to 800ms
- Use easing function `t * (2 - t)`

### High CPU usage
- RAF runs continuously but is efficient
- Animation only updates when GPS changes
