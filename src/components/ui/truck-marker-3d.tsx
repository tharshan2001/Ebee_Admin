"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";

export type TruckPerspective = "iso" | "front" | "side";

interface TruckMarker3DProps {
  heading?: number;
  size?: number;
  perspective?: TruckPerspective;
}

const CAMERA_PRESETS: Record<
  TruckPerspective,
  { position: [number, number, number]; frustum: number }
> = {
  iso: { position: [3.4, 3.1, 3.4], frustum: 2.8 },
  front: { position: [0, 0.95, 4.6], frustum: 1.9 },
  side: { position: [4.6, 0.95, 0], frustum: 2.1 },
};

function buildDecalTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#F7F6F2";
  ctx.fillRect(0, 0, 512, 256);
  ctx.fillStyle = "#FF5A1F";
  ctx.fillRect(0, 196, 512, 60);
  ctx.fillStyle = "#1A1A1A";
  ctx.textBaseline = "middle";
  ctx.font = "800 54px Inter, sans-serif";
  ctx.fillText("🐝", 30, 100);
  ctx.font = "800 46px Inter, sans-serif";
  ctx.fillText("BEE DRIVER", 100, 100);
  ctx.font = "600 22px Inter, sans-serif";
  ctx.fillStyle = "#6B7280";
  ctx.fillText("LIVE DELIVERY", 100, 150);
  return new THREE.CanvasTexture(c);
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

export function TruckMarker3D({
  heading = 0,
  size = 72,
  perspective = "iso",
}: TruckMarker3DProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const targetHeading = useRef(heading);
  const currentHeading = useRef(heading);
  const truckGroup = useRef<THREE.Group | null>(null);
  const wheels = useRef<THREE.Group[]>([]);
  const beaconMat = useRef<THREE.MeshStandardMaterial | null>(null);
  const speedRef = useRef(0);

  useEffect(() => {
    targetHeading.current = heading;
  }, [heading]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const { position, frustum } = CAMERA_PRESETS[perspective];

    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-frustum, frustum, frustum, -frustum, 0.1, 20);
    camera.position.set(...position);
    camera.lookAt(0, 0.5, 0);

    const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(size, size);

    scene.add(new THREE.HemisphereLight(0xffffff, 0xddd7cf, 0.7));
    const sun = new THREE.DirectionalLight(0xffffff, 0.95);
    sun.position.set(4, 6, 3);
    scene.add(sun);

    // Shadow blob
    const shadowMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(3.6, 3.6),
      new THREE.MeshBasicMaterial({
        map: buildShadowTexture(),
        transparent: true,
        depthWrite: false,
      })
    );
    shadowMesh.rotation.x = -Math.PI / 2;
    shadowMesh.position.y = 0.015;
    scene.add(shadowMesh);

    const group = new THREE.Group();
    const orange = new THREE.MeshStandardMaterial({ color: 0xff5a1f, roughness: 0.45, metalness: 0.15 });
    const white = new THREE.MeshStandardMaterial({ color: 0xf7f6f2, roughness: 0.55, metalness: 0.05 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x232323, roughness: 0.7 });
    const glass = new THREE.MeshStandardMaterial({ color: 0x1b2733, roughness: 0.2, metalness: 0.6 });

    // Chassis
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.13, 2.7), dark);
    chassis.position.y = 0.21;
    group.add(chassis);

    // Cab
    const cab = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.62, 0.88), orange);
    cab.position.set(0, 0.58, 0.9);
    group.add(cab);

    const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.97, 0.36, 0.04), glass);
    windshield.position.set(0, 0.66, 1.33);
    group.add(windshield);

    // Cargo box with decal on both long sides
    const decalMat = new THREE.MeshStandardMaterial({ map: buildDecalTexture(), roughness: 0.6 });
    const cargoMats = [decalMat, decalMat, white, white, white, white];
    const cargo = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.0, 1.6), cargoMats);
    cargo.position.set(0, 0.75, -0.42);
    group.add(cargo);

    // Mirrors
    [-1, 1].forEach((side) => {
      const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.13, 0.17), dark);
      mirror.position.set(side * 0.56, 0.66, 1.24);
      group.add(mirror);
    });

    // Amber beacon on cab roof
    const beacon = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1, 0.12, 0.14, 10),
      new THREE.MeshStandardMaterial({ color: 0xffb020, emissive: 0xffb020, emissiveIntensity: 0.9 })
    );
    beacon.position.set(0, 1.02, 1.4);
    group.add(beacon);
    beaconMat.current = beacon.material as THREE.MeshStandardMaterial;

    // Head + tail lights
    const headMat = new THREE.MeshStandardMaterial({ color: 0xfff3b0, emissive: 0xfff0a0, emissiveIntensity: 0.9 });
    const tailMat = new THREE.MeshStandardMaterial({ color: 0xb0201a, emissive: 0xb0201a, emissiveIntensity: 0.7 });
    [-0.4, 0.4].forEach((x) => {
      const h = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 10), headMat);
      h.position.set(x, 0.38, 1.34);
      group.add(h);
      const t = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 10), tailMat);
      t.position.set(x, 0.56, -1.22);
      group.add(t);
    });

    // Wheels with proper spin pivots
    const wheelPositions: [number, number, number][] = [
      [-0.56, 0.24, 0.85],
      [0.56, 0.24, 0.85],
      [-0.56, 0.24, -0.9],
      [0.56, 0.24, -0.9],
    ];
    wheelPositions.forEach((p) => {
      const pivot = new THREE.Group();
      pivot.position.set(...p);
      const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.2, 18), dark);
      tire.rotation.z = Math.PI / 2;
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.21, 10), orange);
      hub.rotation.z = Math.PI / 2;
      pivot.add(tire, hub);
      group.add(pivot);
      wheels.current.push(pivot);
    });

    scene.add(group);
    truckGroup.current = group;

    let raf = 0;
    function animate(now: number) {
      raf = requestAnimationFrame(animate);

      // Smooth heading interpolation
      const diff = ((targetHeading.current - currentHeading.current + 540) % 360) - 180;
      currentHeading.current += diff * 0.12;
      if (truckGroup.current) {
        truckGroup.current.rotation.y = (currentHeading.current * Math.PI) / 180;
      }

      // Wheel spin based on speed
      const wheelSpin = (speedRef.current / 3.6) * (1 / 60);
      wheels.current.forEach((w) => {
        w.rotation.x -= wheelSpin;
      });

      // Beacon pulse
      if (beaconMat.current) {
        beaconMat.current.emissiveIntensity = 0.5 + Math.sin(now / 180) * 0.5;
      }

      renderer.render(scene, camera);
    }
    raf = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(raf);
      renderer.dispose();
      scene.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
      });
      wheels.current = [];
      beaconMat.current = null;
    };
  }, [size, perspective]);

  return (
    <canvas
      ref={canvasRef}
      width={size}
      height={size}
      style={{ width: size, height: size, cursor: "pointer" }}
    />
  );
}
