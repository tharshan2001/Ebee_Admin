import { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { useDriverTracking } from '@/hooks/useDriverTracking';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { PlayIcon, PauseIcon, ArrowLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

const WORLD_SCALE = 0.06;
const EARTH_R = 6371000;

function project(lat: number, lng: number, origin: { lat: number; lng: number } | null) {
  if (!origin) return { x: 0, z: 0 };
  const dLat = (lat - origin.lat) * Math.PI / 180;
  const dLng = (lng - origin.lng) * Math.PI / 180;
  const x = dLng * Math.cos(origin.lat * Math.PI / 180) * EARTH_R;
  const z = -dLat * EARTH_R;
  return { x: x * WORLD_SCALE, z: z * WORLD_SCALE };
}

function shortestAngleLerp(a: number, b: number, t: number) {
  let diff = ((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  return a + diff * t;
}

function makeGridTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#F1F0EB';
  ctx.fillRect(0, 0, 512, 512);
  ctx.strokeStyle = '#E2E0D8';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 512; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(40, 40);
  return tex;
}

function makeShadowBlob() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 60);
  g.addColorStop(0, 'rgba(0,0,0,0.28)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

function makeDecalTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#F7F6F2';
  ctx.fillRect(0, 0, 512, 256);
  ctx.fillStyle = '#FF5A1F';
  ctx.fillRect(0, 196, 512, 60);
  ctx.fillStyle = '#1A1A1A';
  ctx.font = 'bold 54px Inter, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText('🐝', 30, 100);
  ctx.font = 'bold 46px Inter, sans-serif';
  ctx.fillText('BEE DRIVER', 100, 100);
  ctx.font = '600 22px Inter, sans-serif';
  ctx.fillStyle = '#6B7280';
  ctx.fillText('LIVE DELIVERY', 100, 150);
  return new THREE.CanvasTexture(c);
}

function buildTruck() {
  const group = new THREE.Group();
  const orange = new THREE.MeshStandardMaterial({ color: 0xff5a1f, roughness: 0.45, metalness: 0.15 });
  const white = new THREE.MeshStandardMaterial({ color: 0xf7f6f2, roughness: 0.55, metalness: 0.05 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x232323, roughness: 0.7 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x1b2733, roughness: 0.2, metalness: 0.6 });

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.22, 4.6), dark);
  chassis.position.y = 0.36;
  chassis.castShadow = true;
  group.add(chassis);

  const cab = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.05, 1.5), orange);
  cab.position.set(0, 1.0, 1.55);
  cab.castShadow = true;
  group.add(cab);

  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.62, 0.06), glass);
  windshield.position.set(0, 1.15, 2.28);
  group.add(windshield);

  const decalMat = new THREE.MeshStandardMaterial({ map: makeDecalTexture(), roughness: 0.6 });
  const cargoMats = [decalMat, decalMat, white, white, white, white];
  const cargo = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.7, 2.7), cargoMats);
  cargo.position.set(0, 1.28, -0.75);
  cargo.castShadow = true;
  group.add(cargo);

  [-1, 1].forEach(side => {
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.22, 0.3), dark);
    mirror.position.set(side * 0.98, 1.15, 2.15);
    group.add(mirror);
  });

  const beaconMat = new THREE.MeshStandardMaterial({ color: 0xffb020, emissive: 0xffb020, emissiveIntensity: 0.9 });
  const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.14, 10), beaconMat);
  beacon.position.set(0, 1.62, 1.4);
  group.add(beacon);

  const headMat = new THREE.MeshStandardMaterial({ color: 0xfff3b0, emissive: 0xfff0a0, emissiveIntensity: 1 });
  const tailMat = new THREE.MeshStandardMaterial({ color: 0xb0201a, emissive: 0xb0201a, emissiveIntensity: 0.8 });
  [-0.72, 0.72].forEach(x => {
    const h = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 10), headMat);
    h.position.set(x, 0.65, 2.3);
    group.add(h);
    const t = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 10), tailMat);
    t.position.set(x, 1.0, -2.1);
    group.add(t);
  });

  const wheels: THREE.Group[] = [];
  const wheelPositions = [
    [-0.98, 0.42, 1.5],
    [0.98, 0.42, 1.5],
    [-0.98, 0.42, -1.6],
    [0.98, 0.42, -1.6],
  ];
  wheelPositions.forEach(p => {
    const pivot = new THREE.Group();
    pivot.position.set(p[0], p[1], p[2]);
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.34, 18), dark);
    tire.rotation.z = Math.PI / 2;
    tire.castShadow = true;
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.36, 10), orange);
    hub.rotation.z = Math.PI / 2;
    pivot.add(tire, hub);
    group.add(pivot);
    wheels.push(pivot);
  });

  return { group, wheels, beacon };
}

interface TrackingState {
  current: THREE.Vector3;
  heading: number;
  interpFrom: THREE.Vector3;
  interpTo: THREE.Vector3;
  headingFrom: number;
  headingTo: number;
  t0: number;
  duration: number;
  speedKmh: number;
  totalDist: number;
  lastFixTime: number | null;
  hasFix: boolean;
}

function hashToHue(id: string): number {
  let hash = 0;
  for (let i = 0; i < id.length; i++) {
    hash = id.charCodeAt(i) + ((hash << 5) - hash);
  }
  return ((hash % 360) + 360) % 360;
}

function getInitials(name: string): string {
  return name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();
}

function formatTime(iso: string) {
  const d = new Date(iso);
  return d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const sec = Math.floor(diff / 1000);
  if (sec < 5) return 'just now';
  if (sec < 60) return `${sec}s ago`;
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m ago`;
  return formatTime(iso);
}

export default function Tracking() {
  const navigate = useNavigate();
  const viewportRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { locations, connected } = useDriverTracking();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [camMode, setCamMode] = useState<'chase' | 'top' | 'orbit'>('chase');
  const [simulating, setSimulating] = useState(false);
  const [selectedDriverId, setSelectedDriverId] = useState<string | null>(null);
  const [hudSpeed, setHudSpeed] = useState(0);
  const [hudHeading, setHudHeading] = useState('—');
  const [hudCoord, setHudCoord] = useState('--.-----, --.-----');
  const [statSpeed, setStatSpeed] = useState(0);
  const [statDist, setStatDist] = useState(0);
  const [statPing, setStatPing] = useState('—');

  const stateRef = useRef<TrackingState>({
    current: new THREE.Vector3(0, 0, 0),
    heading: 0,
    interpFrom: new THREE.Vector3(0, 0, 0),
    interpTo: new THREE.Vector3(0, 0, 0),
    headingFrom: 0,
    headingTo: 0,
    t0: 0,
    duration: 2000,
    speedKmh: 0,
    totalDist: 0,
    lastFixTime: null,
    hasFix: false,
  });

  const originRef = useRef<{ lat: number; lng: number } | null>(null);
  const breadcrumbPtsRef = useRef<THREE.Vector3[]>([]);
  const truckRef = useRef<{ group: THREE.Group; wheels: THREE.Group[]; beacon: THREE.Mesh } | null>(null);
  const shadowBlobRef = useRef<THREE.Mesh | null>(null);
  const breadcrumbGroupRef = useRef<THREE.Group | null>(null);
  const breadcrumbLineRef = useRef<THREE.Line | null>(null);
  const simTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const lastPingAtRef = useRef<number | null>(null);
  const animFrameRef = useRef<number | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const simIndexRef = useRef(0);

  const selectedDriver = useMemo(
    () => locations.find(l => l.driverId === selectedDriverId) || null,
    [locations, selectedDriverId]
  );

  const demoRoute = useMemo(() => {
    const baseLat = 6.9271;
    const baseLng = 79.8612;
    const pts: { lat: number; lng: number }[] = [];
    const N = 40;
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2;
      const r = 0.0016 + Math.sin(a * 3) * 0.0004;
      pts.push({
        lat: baseLat + Math.sin(a) * r,
        lng: baseLng + Math.cos(a) * r * 1.4,
      });
    }
    return pts;
  }, []);

  const handleLocationUpdate = useCallback((lat: number, lng: number, driverId: string) => {
    if (selectedDriverId && driverId !== selectedDriverId) return;

    const state = stateRef.current;
    const p = project(lat, lng, originRef.current);
    const newPos = new THREE.Vector3(p.x, 0, p.z);

    if (!state.hasFix) {
      originRef.current = { lat, lng };
      state.current.copy(newPos);
      state.interpFrom.copy(newPos);
      state.interpTo.copy(newPos);
      state.hasFix = true;
      state.lastFixTime = Date.now();
      lastPingAtRef.current = Date.now();
      return;
    }

    const now = Date.now();
    const dx = newPos.x - state.current.x;
    const dz = newPos.z - state.current.z;
    const distScene = Math.sqrt(dx * dx + dz * dz);
    const distMeters = distScene / WORLD_SCALE;
    const dtSec = Math.max(0.4, (now - (state.lastFixTime || now)) / 1000);
    const speed = (distMeters / dtSec) * 3.6;

    if (distScene > 0.001) {
      state.headingTo = Math.atan2(dx, dz);
    }
    state.interpFrom.copy(state.current);
    state.interpTo.copy(newPos);
    state.headingFrom = state.heading;
    state.t0 = performance.now();
    state.duration = Math.min(4000, Math.max(600, dtSec * 1000));
    state.speedKmh = speed;
    state.totalDist += distMeters;
    state.lastFixTime = now;
    lastPingAtRef.current = now;

    breadcrumbPtsRef.current.push(newPos.clone());
    updateBreadcrumb();

    setHudSpeed(speed);
    const deg = ((state.headingTo * 180 / Math.PI) + 360) % 360;
    const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
    setHudHeading(dirs[Math.round(deg / 45) % 8]);
    setHudCoord(`${lat.toFixed(5)}, ${lng.toFixed(5)}`);
    setStatSpeed(speed);
    setStatDist(state.totalDist);
  }, [selectedDriverId]);

  const updateBreadcrumb = useCallback(() => {
    const group = breadcrumbGroupRef.current;
    const pts = breadcrumbPtsRef.current;
    if (!group || pts.length === 0) return;

    if (breadcrumbLineRef.current) {
      group.remove(breadcrumbLineRef.current);
      breadcrumbLineRef.current.geometry.dispose();
    }

    const geo = new THREE.BufferGeometry().setFromPoints(
      pts.map(p => new THREE.Vector3(p.x, 0.02, p.z))
    );
    const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: 0xff5a1f }));
    group.add(line);
    breadcrumbLineRef.current = line;

    const dot = new THREE.Mesh(
      new THREE.SphereGeometry(0.06, 10, 10),
      new THREE.MeshBasicMaterial({ color: 0xff5a1f })
    );
    const last = pts[pts.length - 1];
    dot.position.set(last.x, 0.06, last.z);
    group.add(dot);
  }, []);

  const startSimulation = useCallback(() => {
    if (simTimerRef.current) return;
    simTimerRef.current = setInterval(() => {
      const fix = demoRoute[simIndexRef.current % demoRoute.length];
      handleLocationUpdate(fix.lat, fix.lng, 'demo-driver');
      simIndexRef.current++;
    }, 2000);
    const fix = demoRoute[0];
    handleLocationUpdate(fix.lat, fix.lng, 'demo-driver');
    simIndexRef.current = 1;
  }, [demoRoute, handleLocationUpdate]);

  const stopSimulation = useCallback(() => {
    if (simTimerRef.current) {
      clearInterval(simTimerRef.current);
      simTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (selectedDriver && selectedDriverId) {
      handleLocationUpdate(selectedDriver.latitude, selectedDriver.longitude, selectedDriverId);
    }
  }, [selectedDriver, selectedDriverId, handleLocationUpdate]);

  useEffect(() => {
    if (!viewportRef.current || !canvasRef.current) return;

    const viewport = viewportRef.current;
    const canvas = canvasRef.current;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xfafaf8);
    scene.fog = new THREE.Fog(0xfafaf8, 26, 78);
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(
      45,
      viewport.clientWidth / viewport.clientHeight,
      0.1,
      500
    );
    camera.position.set(-6, 5, 9);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(viewport.clientWidth, viewport.clientHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    rendererRef.current = renderer;

    scene.add(new THREE.HemisphereLight(0xffffff, 0xddd7cf, 0.65));
    const sun = new THREE.DirectionalLight(0xffffff, 1.0);
    sun.position.set(12, 18, 8);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.left = -20;
    sun.shadow.camera.right = 20;
    sun.shadow.camera.top = 20;
    sun.shadow.camera.bottom = -20;
    scene.add(sun);

    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(400, 400),
      new THREE.MeshStandardMaterial({ map: makeGridTexture(), roughness: 1, metalness: 0 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    const shadowBlob = new THREE.Mesh(
      new THREE.PlaneGeometry(3.6, 3.6),
      new THREE.MeshBasicMaterial({ map: makeShadowBlob(), transparent: true, depthWrite: false })
    );
    shadowBlob.rotation.x = -Math.PI / 2;
    shadowBlob.position.y = 0.015;
    scene.add(shadowBlob);
    shadowBlobRef.current = shadowBlob;

    const truck = buildTruck();
    scene.add(truck.group);
    truckRef.current = truck;

    const breadcrumbGroup = new THREE.Group();
    scene.add(breadcrumbGroup);
    breadcrumbGroupRef.current = breadcrumbGroup;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enabled = false;
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controlsRef.current = controls;

    const handleResize = () => {
      const w = viewport.clientWidth;
      const h = viewport.clientHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    let lastT = performance.now();
    const animate = (now: number) => {
      animFrameRef.current = requestAnimationFrame(animate);
      const dt = Math.min(0.05, (now - lastT) / 1000);
      lastT = now;

      const state = stateRef.current;
      const truck = truckRef.current;
      const shadowBlob = shadowBlobRef.current;

      if (state.hasFix && truck) {
        const t = Math.min(1, (now - state.t0) / state.duration);
        state.current.lerpVectors(state.interpFrom, state.interpTo, t);
        state.heading = shortestAngleLerp(state.headingFrom, state.headingTo, Math.min(1, t * 1.4));
        truck.group.position.copy(state.current);
        truck.group.rotation.y = state.heading;
        if (shadowBlob) {
          shadowBlob.position.x = state.current.x;
          shadowBlob.position.z = state.current.z;
        }

        const wheelSpin = (state.speedKmh / 3.6) * dt / 0.42;
        truck.wheels.forEach(w => (w.rotation.x -= wheelSpin));
      }

      if (truck) {
        const mat = truck.beacon.material as THREE.MeshStandardMaterial;
        mat.emissiveIntensity = 0.5 + Math.sin(now / 180) * 0.5;
      }

      const pos = truck?.group.position || new THREE.Vector3();
      if (camMode === 'chase') {
        const back = new THREE.Vector3(Math.sin(stateRef.current.heading), 0, Math.cos(stateRef.current.heading)).multiplyScalar(-6);
        const desired = new THREE.Vector3(pos.x, 3.6, pos.z).add(back).add(new THREE.Vector3(0, 1.4, 0));
        camera.position.lerp(desired, 1 - Math.pow(0.001, dt));
        camera.lookAt(pos.x, 1.0, pos.z);
      } else if (camMode === 'top') {
        const desired = new THREE.Vector3(pos.x, 16, pos.z + 0.01);
        camera.position.lerp(desired, 1 - Math.pow(0.001, dt));
        camera.up.set(0, 0, -1);
        camera.lookAt(pos.x, 0, pos.z);
      } else {
        camera.up.set(0, 1, 0);
        if (controlsRef.current) {
          controlsRef.current.target.lerp(new THREE.Vector3(pos.x, 1, pos.z), 0.1);
          controlsRef.current.update();
        }
      }

      renderer.render(scene, camera);
    };
    requestAnimationFrame(animate);

    return () => {
      window.removeEventListener('resize', handleResize);
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
      renderer.dispose();
    };
  }, [camMode]);

  useEffect(() => {
    if (controlsRef.current) {
      controlsRef.current.enabled = camMode === 'orbit';
    }
  }, [camMode]);

  useEffect(() => {
    const interval = setInterval(() => {
      if (lastPingAtRef.current) {
        setStatPing(`${Math.max(0, Math.round((Date.now() - lastPingAtRef.current) / 1000))}s`);
      }
    }, 500);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (simulating) {
      startSimulation();
    } else {
      stopSimulation();
    }
    return () => stopSimulation();
  }, [simulating, startSimulation, stopSimulation]);

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between px-4 py-2 border-b shrink-0 bg-white/80 backdrop-blur-sm">
        <button
          onClick={() => setSidebarOpen(o => !o)}
          className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
        >
          {sidebarOpen ? 'Hide' : 'Show'} Drivers
        </button>
        <div className="flex items-center gap-2">
          <span
            className={cn(
              'h-2.5 w-2.5 rounded-full',
              connected || simulating ? 'bg-green-500 animate-pulse' : 'bg-red-400'
            )}
          />
          <span className="text-sm font-medium text-gray-700">
            {simulating ? 'Demo' : connected ? 'Live' : 'Offline'}
          </span>
        </div>
        <span className="text-sm text-muted-foreground">
          {locations.length} driver{locations.length !== 1 ? 's' : ''} active
        </span>
        <Button
          variant="outline"
          size="sm"
          onClick={() => setSimulating(s => !s)}
          className="h-8"
        >
          {simulating ? (
            <>
              <PauseIcon className="h-3.5 w-3.5 mr-1.5" />
              Stop
            </>
          ) : (
            <>
              <PlayIcon className="h-3.5 w-3.5 mr-1.5" />
              Demo
            </>
          )}
        </Button>
      </div>

      <div className="flex-1 relative flex">
        <div className="flex-1 relative">
          <div ref={viewportRef} className="absolute inset-0">
            <canvas ref={canvasRef} className="w-full h-full" />
          </div>

          <div className="absolute top-3 left-3 bg-white/88 backdrop-blur-sm rounded-xl shadow-sm px-3 py-2 text-xs text-muted-foreground min-w-[150px]">
            <div className="font-semibold text-foreground text-sm mb-1">
              {selectedDriver?.driverName || (simulating ? 'Demo Driver' : 'No driver selected')}
            </div>
            <div>
              <span className="font-bold text-foreground">{hudSpeed.toFixed(0)}</span> km/h
            </div>
            <div>Heading <span className="font-bold text-foreground">{hudHeading}</span></div>
            <div className="font-mono text-[10px] text-muted-foreground/70">{hudCoord}</div>
          </div>

          <div className="absolute top-3 right-3 flex bg-white/88 backdrop-blur-sm rounded-lg shadow-sm p-1 gap-0.5">
            {(['chase', 'top', 'orbit'] as const).map(mode => (
              <button
                key={mode}
                onClick={() => setCamMode(mode)}
                className={cn(
                  'px-3 py-1.5 rounded-md text-xs font-semibold transition-colors capitalize',
                  camMode === mode
                    ? 'bg-[#FF5A1F] text-white'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                {mode}
              </button>
            ))}
          </div>
        </div>

        <div
          className={cn(
            'h-full bg-white/90 backdrop-blur-md border-r transition-all duration-300 overflow-y-auto shrink-0',
            sidebarOpen ? 'w-56 opacity-100' : 'w-0 opacity-0 overflow-hidden'
          )}
        >
          {sidebarOpen && (
            <div className="p-3 space-y-1">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/60 mb-2">
                Active Drivers
              </p>
              {locations.length === 0 && !simulating && (
                <p className="text-xs text-muted-foreground/40">No drivers online</p>
              )}
              {(simulating ? [{ driverId: 'demo-driver', driverName: 'Demo Driver', latitude: 6.9271, longitude: 79.8612, accuracy: null, bearing: null, speed: null, recordedAt: new Date().toISOString() }] : locations).map(loc => {
                const hue = hashToHue(loc.driverId);
                return (
                  <button
                    key={loc.driverId}
                    onClick={() => setSelectedDriverId(loc.driverId)}
                    className={cn(
                      'w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-left hover:bg-accent transition-colors',
                      selectedDriverId === loc.driverId && 'bg-accent'
                    )}
                  >
                    {loc.photoUrl ? (
                      <img
                        src={loc.photoUrl}
                        alt={loc.driverName}
                        className="w-7 h-7 rounded-full object-cover shrink-0"
                      />
                    ) : (
                      <div
                        className="w-7 h-7 rounded-full flex items-center justify-center text-white text-[10px] font-bold shrink-0"
                        style={{ backgroundColor: `hsl(${hue}, 55%, 50%)` }}
                      >
                        {getInitials(loc.driverName)}
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium truncate">{loc.driverName}</p>
                      <p className="text-[11px] text-muted-foreground">
                        {timeAgo(loc.recordedAt)}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3 px-4 py-3 border-t bg-white/80 shrink-0">
        <div className="bg-card border rounded-xl px-4 py-3">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">Speed</p>
          <p className="text-xl font-extrabold tabular-nums">
            {statSpeed.toFixed(0)}
            <span className="text-xs font-semibold text-muted-foreground ml-0.5">km/h</span>
          </p>
        </div>
        <div className="bg-card border rounded-xl px-4 py-3">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">Distance</p>
          <p className="text-xl font-extrabold tabular-nums">
            {statDist.toFixed(0)}
            <span className="text-xs font-semibold text-muted-foreground ml-0.5">m</span>
          </p>
        </div>
        <div className="bg-card border rounded-xl px-4 py-3">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">Last ping</p>
          <p className="text-xl font-extrabold tabular-nums text-muted-foreground">
            {statPing}
          </p>
        </div>
      </div>
    </div>
  );
}
