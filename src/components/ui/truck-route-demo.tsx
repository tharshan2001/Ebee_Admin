"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import * as THREE from "three";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { PlayIcon, PauseIcon } from "lucide-react";

interface TruckRouteDemoProps {
  className?: string;
}

const EARTH_R = 6371000;
const WORLD_SCALE = 0.06;

interface Driver {
  id: string;
  name: string;
  color: number;
  routeOffset: number;
}

const DEMO_DRIVERS: Driver[] = [
  { id: "d1", name: "Kamal Perera", color: 0xff5a1f, routeOffset: 0 },
  { id: "d2", name: "Sanjaya Raj", color: 0x2563eb, routeOffset: 10 },
  { id: "d3", name: "Roshan Ali", color: 0x16a34a, routeOffset: 20 },
];

function project(lat: number, lng: number, origin: { lat: number; lng: number }): { x: number; z: number } {
  const dLat = (lat - origin.lat) * Math.PI / 180;
  const dLng = (lng - origin.lng) * Math.PI / 180;
  const x = dLng * Math.cos(origin.lat * Math.PI / 180) * EARTH_R;
  const z = -dLat * EARTH_R;
  return { x: x * WORLD_SCALE, z: z * WORLD_SCALE };
}

function buildDecalTexture(driverColor: number): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#F7F6F2";
  ctx.fillRect(0, 0, 512, 256);
  const hex = "#" + driverColor.toString(16).padStart(6, "0");
  ctx.fillStyle = hex;
  ctx.fillRect(0, 196, 512, 60);
  ctx.fillStyle = "#1A1A1A";
  ctx.textBaseline = "middle";
  ctx.font = "800 46px Inter, sans-serif";
  ctx.fillText("BEE DRIVER", 30, 100);
  ctx.font = "600 22px Inter, sans-serif";
  ctx.fillStyle = "#6B7280";
  ctx.fillText("LIVE DELIVERY", 30, 150);
  return new THREE.CanvasTexture(c);
}

function buildGridTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#F1F0EB";
  ctx.fillRect(0, 0, 512, 512);
  ctx.strokeStyle = "#E2E0D8";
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

function buildShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext("2d")!;
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 60);
  g.addColorStop(0, "rgba(0,0,0,0.28)");
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

function buildBeeIcon(): THREE.Group {
  const bee = new THREE.Group();
  const yellow = new THREE.MeshStandardMaterial({ color: 0xffb020, roughness: 0.4, metalness: 0.1 });
  const black = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.6 });
  const white = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 });

  const body = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 12), yellow);
  body.scale.set(1, 0.8, 1.4);
  bee.add(body);

  const stripe1 = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.03, 12), black);
  stripe1.rotation.z = Math.PI / 2;
  stripe1.position.set(0, 0.05, 0.05);
  bee.add(stripe1);

  const stripe2 = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.03, 12), black);
  stripe2.rotation.z = Math.PI / 2;
  stripe2.position.set(0, 0.05, -0.05);
  bee.add(stripe2);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 10), black);
  head.position.set(0, 0.02, 0.18);
  bee.add(head);

  const wingL = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), white);
  wingL.scale.set(1, 0.3, 1.5);
  wingL.position.set(-0.1, 0.15, 0);
  bee.add(wingL);

  const wingR = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), white);
  wingR.scale.set(1, 0.3, 1.5);
  wingR.position.set(0.1, 0.15, 0);
  bee.add(wingR);

  return bee;
}

const BASE_ROUTE: { lat: number; lng: number }[] = (() => {
  const baseLat = 6.9271;
  const baseLng = 79.8612;
  const pts: { lat: number; lng: number }[] = [];
  const N = 40;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    const r = 0.003 + Math.sin(a * 3) * 0.0008;
    pts.push({
      lat: baseLat + Math.sin(a) * r,
      lng: baseLng + Math.cos(a) * r * 1.4,
    });
  }
  return pts;
})();

function getDriverRoute(driver: Driver): { lat: number; lng: number }[] {
  return BASE_ROUTE.map((pt, i) => ({
    lat: pt.lat + Math.sin((i / 40) * Math.PI * 2 + driver.routeOffset) * 0.0005,
    lng: pt.lng + Math.cos((i / 40) * Math.PI * 2 + driver.routeOffset) * 0.0007,
  }));
}

type CameraMode = "chase" | "top" | "orbit";

function shortestAngleLerp(a: number, b: number, t: number): number {
  const diff = ((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  return a + diff * t;
}

interface DriverState {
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
  lastFixTime: number;
  hasFix: boolean;
  wheelRotation: number;
  routeIndex: number;
  breadcrumbPts: THREE.Vector3[];
}

export function TruckRouteDemo({ className }: TruckRouteDemoProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [camMode, setCamMode] = useState<CameraMode>("chase");
  const [selectedDriver, setSelectedDriver] = useState<string>(DEMO_DRIVERS[0].id);
  const [hud, setHud] = useState({
    driver: DEMO_DRIVERS[0].name,
    speed: 0,
    heading: "—",
    coord: "—, —",
    dist: 0,
    ping: "—",
  });

  const simTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const driversRef = useRef<Map<string, DriverState>>(new Map());
  const pendingFixRef = useRef<Map<string, { lat: number; lng: number; timestamp: number }>>(new Map());
  const truckGroupsRef = useRef<Map<string, THREE.Group>>(new Map());
  const wheelsRef = useRef<Map<string, THREE.Group[]>>(new Map());
  const beaconsRef = useRef<Map<string, THREE.Mesh>>(new Map());
  const beeLsRef = useRef<Map<string, THREE.Group>>(new Map());
  const beeRsRef = useRef<Map<string, THREE.Group>>(new Map());

  const origin = { lat: 6.9271, lng: 79.8612 };

  const updateLocation = useCallback((driverId: string, lat: number, lng: number, timestamp: number) => {
    const p = project(lat, lng, origin);
    const newPos = new THREE.Vector3(p.x, 0, p.z);

    let state = driversRef.current.get(driverId);
    if (!state) {
      const driver = DEMO_DRIVERS.find(d => d.id === driverId);
      const route = driver ? getDriverRoute(driver) : BASE_ROUTE;
      const firstPt = route[0];
      const firstPos = project(firstPt.lat, firstPt.lng, origin);

      state = {
        current: new THREE.Vector3(firstPos.x, 0, firstPos.z),
        heading: 0,
        interpFrom: new THREE.Vector3(firstPos.x, 0, firstPos.z),
        interpTo: new THREE.Vector3(firstPos.x, 0, firstPos.z),
        headingFrom: 0,
        headingTo: 0,
        t0: 0,
        duration: 2000,
        speedKmh: 0,
        totalDist: 0,
        lastFixTime: 0,
        hasFix: false,
        wheelRotation: 0,
        routeIndex: 0,
        breadcrumbPts: [],
      };
      driversRef.current.set(driverId, state);
    }

    state.breadcrumbPts.push(newPos);
    pendingFixRef.current.set(driverId, { lat, lng, timestamp });
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const width = container.clientWidth;
    const height = container.clientHeight;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xfafaf8);
    scene.fog = new THREE.Fog(0xfafaf8, 26, 78);

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 500);
    camera.position.set(-6, 5, 9);

    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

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
      new THREE.MeshStandardMaterial({ map: buildGridTexture(), roughness: 1, metalness: 0 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    // Build trucks for each driver
    DEMO_DRIVERS.forEach((driver) => {
      const truckGroup = new THREE.Group();
      const wheels: THREE.Group[] = [];

      const orange = new THREE.MeshStandardMaterial({ color: driver.color, roughness: 0.45, metalness: 0.15 });
      const white = new THREE.MeshStandardMaterial({ color: 0xf7f6f2, roughness: 0.55, metalness: 0.05 });
      const dark = new THREE.MeshStandardMaterial({ color: 0x232323, roughness: 0.7 });
      const glass = new THREE.MeshStandardMaterial({ color: 0x1b2733, roughness: 0.2, metalness: 0.6 });
      const headMat = new THREE.MeshStandardMaterial({ color: 0xfff3b0, emissive: 0xfff0a0, emissiveIntensity: 1.0 });
      const tailMat = new THREE.MeshStandardMaterial({ color: 0xb0201a, emissive: 0xb0201a, emissiveIntensity: 0.8 });

      const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.13, 2.7), dark);
      chassis.position.y = 0.21;
      chassis.castShadow = true;
      chassis.receiveShadow = true;
      truckGroup.add(chassis);

      const cab = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.62, 0.88), orange);
      cab.position.set(0, 0.58, 0.9);
      cab.castShadow = true;
      cab.receiveShadow = true;
      truckGroup.add(cab);

      const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.97, 0.36, 0.04), glass);
      windshield.position.set(0, 0.66, 1.33);
      windshield.castShadow = true;
      truckGroup.add(windshield);

      const decalMat = new THREE.MeshStandardMaterial({ map: buildDecalTexture(driver.color), roughness: 0.6 });
      const cargoMats: THREE.Material[] = [decalMat, decalMat, white, white, white, white];
      const cargo = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.0, 1.6), cargoMats);
      cargo.position.set(0, 0.75, -0.42);
      cargo.castShadow = true;
      cargo.receiveShadow = true;
      truckGroup.add(cargo);

      const beeL = buildBeeIcon();
      beeL.position.set(-0.35, 0.8, -1.23);
      beeL.rotation.y = Math.PI / 2;
      beeL.scale.set(0.8, 0.8, 0.8);
      truckGroup.add(beeL);

      const beeR = buildBeeIcon();
      beeR.position.set(0.35, 0.8, -1.23);
      beeR.rotation.y = -Math.PI / 2;
      beeR.scale.set(0.8, 0.8, 0.8);
      truckGroup.add(beeR);

      [-1, 1].forEach((side) => {
        const mirrorArm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.04, 0.2), dark);
        mirrorArm.position.set(side * 0.56, 0.7, 1.2);
        truckGroup.add(mirrorArm);
        const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.12, 0.14), dark);
        mirror.position.set(side * 0.6, 0.72, 1.2);
        truckGroup.add(mirror);
      });

      const beaconBase = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.06, 10), dark);
      beaconBase.position.set(0, 0.95, 1.3);
      truckGroup.add(beaconBase);

      const beacon = new THREE.Mesh(
        new THREE.CylinderGeometry(0.07, 0.07, 0.12, 10),
        new THREE.MeshStandardMaterial({ color: 0xffb020, emissive: 0xffb020, emissiveIntensity: 1.0 })
      );
      beacon.position.set(0, 1.04, 1.3);
      truckGroup.add(beacon);

      [-0.4, 0.4].forEach((x) => {
        const h = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 10), headMat);
        h.position.set(x, 0.38, 1.34);
        truckGroup.add(h);
      });

      [-0.4, 0.4].forEach((x) => {
        const t = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 10), tailMat);
        t.position.set(x, 0.56, -1.22);
        truckGroup.add(t);
      });

      const underGlow = new THREE.Mesh(
        new THREE.BoxGeometry(0.8, 0.02, 2.0),
        new THREE.MeshStandardMaterial({ color: driver.color, emissive: driver.color, emissiveIntensity: 0.3 })
      );
      underGlow.position.set(0, 0.08, -0.1);
      truckGroup.add(underGlow);

      const wheelPositions: [number, number, number][] = [
        [-0.56, 0.24, 0.85],
        [0.56, 0.24, 0.85],
        [-0.56, 0.24, -0.9],
        [0.56, 0.24, -0.9],
      ];
      wheelPositions.forEach((p) => {
        const pivot = new THREE.Group();
        pivot.position.set(...p);
        const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.2, 20), dark);
        tire.rotation.z = Math.PI / 2;
        const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.21, 10), orange);
        hub.rotation.z = Math.PI / 2;
        const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.22, 6), white);
        rim.rotation.z = Math.PI / 2;
        pivot.add(tire, hub, rim);
        truckGroup.add(pivot);
        wheels.push(pivot);
      });

      // Shadow blob under truck (child of truckGroup so it moves with it)
      const shadowBlob = new THREE.Mesh(
        new THREE.PlaneGeometry(2.5, 2.5),
        new THREE.MeshBasicMaterial({
          map: buildShadowTexture(),
          transparent: true,
          depthWrite: false,
        })
      );
      shadowBlob.rotation.x = -Math.PI / 2;
      shadowBlob.position.y = 0.015;
      truckGroup.add(shadowBlob);

      scene.add(truckGroup);
      truckGroupsRef.current.set(driver.id, truckGroup);
      wheelsRef.current.set(driver.id, wheels);
      beaconsRef.current.set(driver.id, beacon);
      beeLsRef.current.set(driver.id, beeL);
      beeRsRef.current.set(driver.id, beeR);
    });

    let breadcrumbLines: THREE.Line[] = [];
    const breadcrumbDots: THREE.Mesh[] = [];

    const handleResize = () => {
      const w = container.clientWidth;
      const h = container.clientHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener("resize", handleResize);

    let raf = 0;
    let lastT = performance.now();

    function animate(now: number) {
      raf = requestAnimationFrame(animate);
      const dt = Math.min(0.05, (now - lastT) / 1000);
      lastT = now;

      // Process pending fixes for all drivers
      pendingFixRef.current.forEach((fix, driverId) => {
        const state = driversRef.current.get(driverId);
        if (!state) return;

        const p = project(fix.lat, fix.lng, origin);
        const newPos = new THREE.Vector3(p.x, 0, p.z);

        if (!state.hasFix) {
          state.current.copy(newPos);
          state.interpFrom.copy(newPos);
          state.interpTo.copy(newPos);
          state.hasFix = true;
          state.lastFixTime = fix.timestamp;
        } else {
          const dx = newPos.x - state.current.x;
          const dz = newPos.z - state.current.z;
          const distScene = Math.sqrt(dx * dx + dz * dz);
          const distMeters = distScene / WORLD_SCALE;
          const dtSec = Math.max(0.4, (fix.timestamp - state.lastFixTime) / 1000);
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
          state.lastFixTime = fix.timestamp;

          if (driverId === selectedDriver) {
            const deg = ((state.headingTo * 180 / Math.PI) + 360) % 360;
            const dirs = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
            const headingDir = dirs[Math.round(deg / 45) % 8];

            setHud({
              driver: DEMO_DRIVERS.find(d => d.id === driverId)?.name || driverId,
              speed: Math.round(speed),
              heading: headingDir,
              coord: `${fix.lat.toFixed(5)}, ${fix.lng.toFixed(5)}`,
              dist: Math.round(state.totalDist),
              ping: `${Math.round((Date.now() - fix.timestamp) / 1000)}s`,
            });
          }
        }
        pendingFixRef.current.delete(driverId);
      });

      // Update all trucks
      DEMO_DRIVERS.forEach((driver) => {
        const state = driversRef.current.get(driver.id);
        const truckGroup = truckGroupsRef.current.get(driver.id);
        const wheels = wheelsRef.current.get(driver.id);
        const beacon = beaconsRef.current.get(driver.id);
        const beeL = beeLsRef.current.get(driver.id);
        const beeR = beeRsRef.current.get(driver.id);

        if (!state || !truckGroup || !wheels || !beacon || !beeL || !beeR) return;

        if (state.hasFix) {
          const t = Math.min(1, (now - state.t0) / state.duration);
          state.current.lerpVectors(state.interpFrom, state.interpTo, t);
          state.heading = shortestAngleLerp(state.headingFrom, state.headingTo, Math.min(1, t * 1.4));

          truckGroup.position.copy(state.current);
          truckGroup.rotation.y = state.heading;

          const wheelSpin = (state.speedKmh / 3.6) * dt / 0.24;
          state.wheelRotation -= wheelSpin;
          wheels.forEach((w) => {
            w.rotation.x = state.wheelRotation;
          });
        } else {
          // Show trucks at initial positions even before simulation starts
          truckGroup.position.set(state.current.x, state.current.y, state.current.z);
        }

        beacon.material.emissiveIntensity = 0.5 + Math.sin(now / 180) * 0.5;
        beeL.rotation.z = Math.sin(now / 80) * 0.3;
        beeR.rotation.z = -Math.sin(now / 80) * 0.3;
      });

      // Update breadcrumb trail for selected driver
      const selectedState = driversRef.current.get(selectedDriver);
      if (selectedState && selectedState.breadcrumbPts.length > 1) {
        breadcrumbLines.forEach((l) => scene.remove(l));
        breadcrumbDots.forEach((d) => scene.remove(d));
        breadcrumbLines = [];
        breadcrumbDots.length = 0;

        const pts = selectedState.breadcrumbPts;
        const geo = new THREE.BufferGeometry().setFromPoints(
          pts.map((p) => new THREE.Vector3(p.x, 0.02, p.z))
        );
        const line = new THREE.Line(
          geo,
          new THREE.LineBasicMaterial({ color: DEMO_DRIVERS.find(d => d.id === selectedDriver)?.color || 0xff5a1f, opacity: 0.7, transparent: true })
        );
        scene.add(line);
        breadcrumbLines.push(line);

        pts.forEach((p) => {
          const dot = new THREE.Mesh(
            new THREE.SphereGeometry(0.06, 8, 8),
            new THREE.MeshBasicMaterial({ color: DEMO_DRIVERS.find(d => d.id === selectedDriver)?.color || 0xff5a1f })
          );
          dot.position.set(p.x, 0.06, p.z);
          scene.add(dot);
          breadcrumbDots.push(dot);
        });
      }

      // Camera modes
      if (selectedState && selectedState.hasFix) {
        if (camMode === "chase") {
          const back = new THREE.Vector3(Math.sin(selectedState.heading), 0, Math.cos(selectedState.heading)).multiplyScalar(-6);
          const desired = new THREE.Vector3(selectedState.current.x, 3.6, selectedState.current.z).add(back).add(new THREE.Vector3(0, 1.4, 0));
          camera.position.lerp(desired, 1 - Math.pow(0.001, dt));
          camera.lookAt(selectedState.current.x, 1.0, selectedState.current.z);
        } else if (camMode === "top") {
          const desired = new THREE.Vector3(selectedState.current.x, 16, selectedState.current.z + 0.01);
          camera.position.lerp(desired, 1 - Math.pow(0.001, dt));
          camera.up.set(0, 0, -1);
          camera.lookAt(selectedState.current.x, 0, selectedState.current.z);
        }
      } else {
        // Before simulation starts, look at origin where trucks are positioned
        camera.lookAt(0, 0, 0);
      }

      renderer.render(scene, camera);
    }
    raf = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", handleResize);
      renderer.dispose();
    };
  }, [camMode, selectedDriver]);

  useEffect(() => {
    if (isPlaying) {
      DEMO_DRIVERS.forEach((driver) => {
        const route = getDriverRoute(driver);
        updateLocation(driver.id, route[0].lat, route[0].lng, Date.now());
        driversRef.current.get(driver.id)!.routeIndex = 1;
      });

      simTimerRef.current = setInterval(() => {
        DEMO_DRIVERS.forEach((driver) => {
          const state = driversRef.current.get(driver.id);
          if (!state) return;
          const route = getDriverRoute(driver);
          const idx = state.routeIndex % route.length;
          const fix = route[idx];
          updateLocation(driver.id, fix.lat, fix.lng, Date.now());
          state.routeIndex++;
        });
      }, 2000);
    } else {
      if (simTimerRef.current) {
        clearInterval(simTimerRef.current);
        simTimerRef.current = null;
      }
    }

    return () => {
      if (simTimerRef.current) {
        clearInterval(simTimerRef.current);
      }
    };
  }, [isPlaying, updateLocation]);

  return (
    <div className={cn("flex flex-col gap-3", className)}>
      <Card className="relative overflow-hidden p-0" style={{ height: 520 }}>
        <div ref={containerRef} className="w-full h-full">
          <canvas ref={canvasRef} className="w-full h-full block" />
        </div>

        <div className="absolute top-3 left-3 bg-white/88 backdrop-blur-sm rounded-xl shadow-md px-4 py-3 text-xs text-muted-foreground leading-relaxed min-w-[160px]">
          <div className="font-bold text-foreground mb-1">{hud.driver}</div>
          <div>
            <span className="font-bold text-foreground">{hud.speed}</span> km/h
          </div>
          <div>
            Heading <span className="font-bold text-foreground">{hud.heading}</span>
          </div>
          <div className="font-semibold text-foreground tabular-nums">{hud.coord}</div>
        </div>

        <div className="absolute top-3 right-3 flex flex-col gap-2">
          <div className="flex bg-white/88 backdrop-blur-sm rounded-lg shadow-md p-1 gap-1">
            {(["chase", "top", "orbit"] as CameraMode[]).map((mode) => (
              <button
                key={mode}
                onClick={() => setCamMode(mode)}
                className={cn(
                  "px-3 py-1.5 rounded-md text-xs font-semibold transition-colors",
                  camMode === mode ? "bg-[#FF5A1F] text-white" : "text-muted-foreground hover:text-foreground"
                )}
              >
                {mode.charAt(0).toUpperCase() + mode.slice(1)}
              </button>
            ))}
          </div>
          <div className="flex bg-white/88 backdrop-blur-sm rounded-lg shadow-md p-2 gap-2">
            {DEMO_DRIVERS.map((driver) => (
              <button
                key={driver.id}
                onClick={() => setSelectedDriver(driver.id)}
                className={cn(
                  "w-8 h-8 rounded-full text-white text-xs font-bold transition-transform",
                  selectedDriver === driver.id ? "ring-2 ring-offset-2 scale-110" : "opacity-60 hover:opacity-100"
                )}
                style={{ backgroundColor: "#" + driver.color.toString(16).padStart(6, "0") }}
              >
                {driver.name.split(" ").map(n => n[0]).join("")}
              </button>
            ))}
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-3 gap-3">
        <Card className="px-4 py-3">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">Speed</p>
          <p className="text-xl font-extrabold tabular-nums">
            {hud.speed}<span className="text-xs font-semibold text-muted-foreground ml-0.5">km/h</span>
          </p>
        </Card>
        <Card className="px-4 py-3">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">Distance</p>
          <p className="text-xl font-extrabold tabular-nums">
            {hud.dist}<span className="text-xs font-semibold text-muted-foreground ml-0.5">m</span>
          </p>
        </Card>
        <Card className="px-4 py-3">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">Last ping</p>
          <p className="text-xl font-extrabold tabular-nums text-muted-foreground">{hud.ping}</p>
        </Card>
      </div>

      <div className="flex gap-2 flex-wrap">
        {DEMO_DRIVERS.map((driver) => (
          <button
            key={driver.id}
            onClick={() => setSelectedDriver(driver.id)}
            className={cn(
              "flex items-center gap-2 px-3 py-2 rounded-lg border text-sm font-medium transition-colors",
              selectedDriver === driver.id
                ? "border-[#FF5A1F] bg-[#FF5A1F]/10 text-[#FF5A1F]"
                : "border-border bg-card text-muted-foreground hover:text-foreground"
            )}
          >
            <span
              className="w-3 h-3 rounded-full"
              style={{ backgroundColor: "#" + driver.color.toString(16).padStart(6, "0") }}
            />
            {driver.name}
          </button>
        ))}
      </div>

      <Card className="flex items-center justify-between px-4 py-3">
        <p className="text-xs text-muted-foreground font-medium">
          Simulates GPS fixes arriving every ~2s, like a real driver device would send.
        </p>
        <Button
          variant={isPlaying ? "secondary" : "default"}
          size="sm"
          onClick={() => setIsPlaying((p) => !p)}
          className="ml-4 shrink-0"
        >
          {isPlaying ? (
            <>
              <PauseIcon className="h-3.5 w-3.5 mr-1.5" />
              Stop
            </>
          ) : (
            <>
              <PlayIcon className="h-3.5 w-3.5 mr-1.5" />
              Start
            </>
          )}
        </Button>
      </Card>
    </div>
  );
}
