"use client";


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
  ctx.font = "800 46px Inter, sans-serif";
  ctx.fillText("BEE DRIVER", 30, 100);
  ctx.font = "600 22px Inter, sans-serif";
  ctx.fillStyle = "#6B7280";
  ctx.fillText("LIVE DELIVERY", 30, 150);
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

function renderTruckToImage(
  heading: number,
  size: number,
  perspective: TruckPerspective
): string {
  const { position, frustum } = CAMERA_PRESETS[perspective];

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-frustum, frustum, frustum, -frustum, 0.1, 20);
  camera.position.set(...position);
  camera.lookAt(0, 0.5, 0);

  const canvas = document.createElement("canvas");
  canvas.width = size * 2;
  canvas.height = size * 2;

  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(1);
  renderer.setSize(size * 2, size * 2);

  scene.add(new THREE.HemisphereLight(0xffffff, 0xddd7cf, 0.8));
  const sun = new THREE.DirectionalLight(0xffffff, 1.0);
  sun.position.set(4, 6, 3);
  scene.add(sun);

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
  const headMat = new THREE.MeshStandardMaterial({ color: 0xfff3b0, emissive: 0xfff0a0, emissiveIntensity: 1.0 });
  const tailMat = new THREE.MeshStandardMaterial({ color: 0xb0201a, emissive: 0xb0201a, emissiveIntensity: 0.8 });

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.13, 2.7), dark);
  chassis.position.y = 0.21;
  chassis.castShadow = true;
  group.add(chassis);

  const cab = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.62, 0.88), orange);
  cab.position.set(0, 0.58, 0.9);
  cab.castShadow = true;
  group.add(cab);

  const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.97, 0.36, 0.04), glass);
  windshield.position.set(0, 0.66, 1.33);
  group.add(windshield);

  const decalMat = new THREE.MeshStandardMaterial({ map: buildDecalTexture(), roughness: 0.6 });
  const cargoMats: THREE.Material[] = [decalMat, decalMat, white, white, white, white];
  const cargo = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.0, 2.2), cargoMats);
  cargo.position.set(0, 0.75, -0.7);
  cargo.castShadow = true;
  group.add(cargo);

  const beeL = buildBeeIcon();
  beeL.position.set(-0.35, 0.8, -1.75);
  beeL.rotation.y = Math.PI / 2;
  beeL.scale.set(0.8, 0.8, 0.8);
  group.add(beeL);

  const beeR = buildBeeIcon();
  beeR.position.set(0.35, 0.8, -1.75);
  beeR.rotation.y = -Math.PI / 2;
  beeR.scale.set(0.8, 0.8, 0.8);
  group.add(beeR);

  [-1, 1].forEach((side) => {
    const mirrorArm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.04, 0.2), dark);
    mirrorArm.position.set(side * 0.56, 0.7, 1.2);
    group.add(mirrorArm);
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.12, 0.14), dark);
    mirror.position.set(side * 0.6, 0.72, 1.2);
    group.add(mirror);
  });

  const beaconBase = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.06, 10), dark);
  beaconBase.position.set(0, 0.95, 1.3);
  group.add(beaconBase);

  const beacon = new THREE.Mesh(
    new THREE.CylinderGeometry(0.07, 0.07, 0.12, 10),
    new THREE.MeshStandardMaterial({ color: 0xffb020, emissive: 0xffb020, emissiveIntensity: 1.0 })
  );
  beacon.position.set(0, 1.04, 1.3);
  group.add(beacon);

  [-0.4, 0.4].forEach((x) => {
    const h = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 10), headMat);
    h.position.set(x, 0.38, 1.34);
    group.add(h);
  });

  [-0.4, 0.4].forEach((x) => {
    const t = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 10), tailMat);
    t.position.set(x, 0.56, -1.85);
    group.add(t);
  });

  const underGlow = new THREE.Mesh(
    new THREE.BoxGeometry(0.8, 0.02, 2.6),
    new THREE.MeshStandardMaterial({ color: 0xff5a1f, emissive: 0xff5a1f, emissiveIntensity: 0.3 })
  );
  underGlow.position.set(0, 0.08, -0.35);
  group.add(underGlow);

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
    group.add(pivot);
  });

  scene.add(group);
  group.rotation.y = (heading * Math.PI) / 180;

  renderer.render(scene, camera);

  const dataUrl = canvas.toDataURL("image/png");

  renderer.dispose();
  scene.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) mesh.geometry.dispose();
  });

  return dataUrl;
}

export function TruckMarker3D({
  heading = 0,
  size = 72,
  perspective = "iso",
}: TruckMarker3DProps) {
  const imageUrl = renderTruckToImage(heading, size, perspective);

  return (
    <img
      src={imageUrl}
      alt="Truck"
      width={size}
      height={size}
      style={{ width: size, height: size, cursor: "pointer" }}
    />
  );
}
