"use client";

import * as THREE from "three";
import { useEffect, useState, useRef } from "react";
import { useMap } from "@/components/ui/map";

export type TruckPerspective = "iso" | "front" | "side" | "top" | "back";

interface TruckMarker3DProps {
  size?: number;
  perspective?: TruckPerspective;
  forceFrontView?: boolean;
}

const CAMERA_PRESETS: Record<
  TruckPerspective,
  {
    position: [number, number, number];
    frustum: number;
  }
> = {
  iso: {
    position: [4.8, 6.8, 5.8],
    frustum: 3.5,
  },
  // Previously [0, 1.25, 5.8] — a perfectly on-axis camera (x = 0) looking
  // straight down the truck's length. With zero angle, an orthographic
  // camera along the length axis produces a flat, depth-less silhouette:
  // every panel and light collapses into a stack of horizontal color bands
  // with no sense of a 3D object (this is what "totally collapsed" looked
  // like). Real front-of-vehicle photos — including reference shots — are
  // always taken from a slight 3/4 angle so you can see the face AND a hint
  // of the side/depth. Offsetting the camera in X (and keeping it elevated)
  // gives that same 3/4 "hero shot" read instead of a flat cutout.
  front: {
    position: [2.4, 1.8, 5.6],
    frustum: 2.7,
  },
  side: {
    position: [6.2, 1.45, 0],
    frustum: 2.45,
  },
  top: {
    position: [0.01, 8.5, 0.01],
    frustum: 2.6,
  },
  // Same on-axis flattening problem applied to the rear view; offset in X
  // (opposite sign from front, purely for visual variety) so the cargo
  // doors and side ribbing both read as a 3D box rather than a flat panel.
  back: {
    position: [-2.2, 1.7, -5.6],
    frustum: 2.6,
  },
};

function pickPerspectiveFromPitch(pitch: number): TruckPerspective {
  if (pitch < 15) return "top";
  if (pitch < 45) return "iso";
  return "iso";
}

function buildShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d")!;

  const gradient = ctx.createRadialGradient(128, 128, 5, 128, 128, 140);
  gradient.addColorStop(0, "rgba(234, 179, 8, 0.45)");
  gradient.addColorStop(0.3, "rgba(250, 204, 21, 0.28)");
  gradient.addColorStop(0.6, "rgba(253, 224, 71, 0.12)");
  gradient.addColorStop(1, "rgba(254, 240, 138, 0)");

  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 256, 256);

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;

  return texture;
}

/**
 * Builds a subtle vertical corrugation texture for the cargo box panels,
 * mimicking the ribbed aluminium body common on Bada Dost-style box trucks.
 */
function buildCorrugationTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = "#e9dcbd";
  ctx.fillRect(0, 0, 128, 128);

  const ribSpacing = 10;
  for (let x = 0; x < 128; x += ribSpacing) {
    const grad = ctx.createLinearGradient(x, 0, x + ribSpacing, 0);
    grad.addColorStop(0, "rgba(0,0,0,0.16)");
    grad.addColorStop(0.35, "rgba(255,255,255,0.35)");
    grad.addColorStop(0.65, "rgba(0,0,0,0.08)");
    grad.addColorStop(1, "rgba(0,0,0,0.16)");
    ctx.fillStyle = grad;
    ctx.fillRect(x, 0, ribSpacing, 128);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(1, 6);
  texture.needsUpdate = true;

  return texture;
}

function createMaterials() {
  // White cab/body with a soft beige cargo box — a common Bada Dost livery.
  const creamBody = new THREE.MeshStandardMaterial({
    color: 0xf5f4f0,
    roughness: 0.3,
    metalness: 0.1,
  });

  const creamPanel = new THREE.MeshStandardMaterial({
    map: buildCorrugationTexture(),
    color: 0xffffff,
    roughness: 0.45,
    metalness: 0.1,
  });

  const creamTrim = new THREE.MeshStandardMaterial({
    color: 0xd8c89e,
    roughness: 0.4,
    metalness: 0.1,
  });

  const darkPlastic = new THREE.MeshStandardMaterial({
    color: 0x1c1f24,
    roughness: 0.75,
    metalness: 0.08,
  });

  const blackRubber = new THREE.MeshStandardMaterial({
    color: 0x0d0f12,
    roughness: 0.95,
  });

  const glass = new THREE.MeshStandardMaterial({
    color: 0x4488cc,
    roughness: 0.15,
    metalness: 0.3,
    transparent: false,
    opacity: 1.0,
  });

  const glassGlare = new THREE.MeshStandardMaterial({
    color: 0x88ccff,
    roughness: 0.2,
    metalness: 0.4,
    transparent: true,
    opacity: 0.12,
  });

  const chrome = new THREE.MeshStandardMaterial({
    color: 0xdfe4ea,
    roughness: 0.15,
    metalness: 0.95,
  });

  const rimSilver = new THREE.MeshStandardMaterial({
    color: 0xc7ccd1,
    roughness: 0.3,
    metalness: 0.85,
  });

  const headlight = new THREE.MeshStandardMaterial({
    color: 0xfffdf2,
    emissive: 0xfff2c2,
    emissiveIntensity: 1.6,
    roughness: 0.08,
    metalness: 0.15,
  });

  const indicator = new THREE.MeshStandardMaterial({
    color: 0xffb300,
    emissive: 0xff9800,
    emissiveIntensity: 1.2,
    roughness: 0.2,
  });

  const tailLight = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xdc2626,
    emissiveIntensity: 2.5,
    roughness: 0.15,
  });

  const badgeRed = new THREE.MeshStandardMaterial({
    color: 0xb91c1c,
    roughness: 0.4,
    metalness: 0.3,
  });

  return {
    creamBody,
    creamPanel,
    creamTrim,
    darkPlastic,
    blackRubber,
    glass,
    glassGlare,
    chrome,
    rimSilver,
    headlight,
    indicator,
    tailLight,
    badgeRed,
  };
}

function addBox(
  parent: THREE.Group,
  geometry: THREE.BoxGeometry,
  material: THREE.Material,
  position: [number, number, number],
  rotation?: [number, number, number]
) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(...position);
  if (rotation) {
    mesh.rotation.set(...rotation);
  }
  parent.add(mesh);
  return mesh;
}

function addCylinder(
  parent: THREE.Group,
  geometry: THREE.CylinderGeometry,
  material: THREE.Material,
  position: [number, number, number],
  rotation?: [number, number, number]
) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(...position);
  if (rotation) {
    mesh.rotation.set(...rotation);
  }
  parent.add(mesh);
  return mesh;
}

function addSphere(
  parent: THREE.Group,
  geometry: THREE.SphereGeometry,
  material: THREE.Material,
  position: [number, number, number],
  scale?: [number, number, number]
) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(...position);
  if (scale) {
    mesh.scale.set(...scale);
  }
  parent.add(mesh);
  return mesh;
}

function buildTruck(): THREE.Group {
  const materials = createMaterials();
  const {
    creamBody,
    creamPanel,
    creamTrim,
    darkPlastic,
    blackRubber,
    glass,
    glassGlare,
    chrome,
    rimSilver,
    headlight,
    indicator,
    tailLight,
    badgeRed,
  } = materials;

  const truck = new THREE.Group();

  // ---------------------------------------------------------------
  // Cab (front of truck, facing -Z to match map convention)
  // ---------------------------------------------------------------
  const cab = new THREE.Group();

  // Main cab volume — slightly narrower at the base than the cargo box,
  // with a rounded, forward-leaning "cab-over-engine" silhouette.
  addBox(cab, new THREE.BoxGeometry(1.16, 0.72, 0.9), creamBody, [0, 0.8, -1.05]);
  addBox(cab, new THREE.BoxGeometry(1.1, 0.1, 0.78), creamTrim, [0, 1.17, -1.05]);

  // Windshield section - enhanced with visible glass and frames.
  // Rake angle reduced slightly (was Math.PI / 10 ≈ 18°) so the glass
  // presents more of its face to a head-on camera instead of tipping
  // back into near-edge-on territory.
  const windshieldRake = Math.PI / 13; // ≈ 13.8°
  // Raised from y=0.82 to y=0.9 and made taller (0.68 -> 0.78) so it sits
  // properly under the roof fairing instead of reading low/cramped against
  // the bumper — matches the tall, upright glass on the reference truck.
  const windshieldY = 0.9;
  const windshieldHeight = 0.78;
  // Body-colored panel behind windshield (creates depth)
  addBox(cab, new THREE.BoxGeometry(1.08, windshieldHeight + 0.04, 0.06), creamBody, [0, windshieldY - 0.28, -1.46], [windshieldRake, 0, 0]);
  // Main windshield glass - larger and more prominent
  addBox(cab, new THREE.BoxGeometry(0.96, windshieldHeight, 0.04), glass, [0, windshieldY, -1.46], [windshieldRake, 0, 0]);
  // Glass glare/reflection layer on top — opacity lowered (0.3 -> 0.12) and
  // pulled off pure white-blue so it no longer washes the blue glass out to
  // white; it's now a subtle highlight instead of a dominant overlay.
  addBox(cab, new THREE.BoxGeometry(0.96, windshieldHeight, 0.02), glassGlare, [0, windshieldY, -1.44], [windshieldRake, 0, 0]);
  // Center pillar/divider
  addBox(cab, new THREE.BoxGeometry(0.04, windshieldHeight - 0.02, 0.04), darkPlastic, [0, windshieldY, -1.46], [windshieldRake, 0, 0]);
  // Top windshield frame
  addBox(cab, new THREE.BoxGeometry(1.02, 0.03, 0.05), darkPlastic, [0, windshieldY + windshieldHeight / 2, -1.44], [windshieldRake, 0, 0]);
  // Bottom windshield frame
  addBox(cab, new THREE.BoxGeometry(1.02, 0.03, 0.05), darkPlastic, [0, windshieldY - windshieldHeight / 2, -1.48], [windshieldRake, 0, 0]);

  // Side windows with detailed frames
  [-1, 1].forEach((side) => {
    // Main door glass
    addBox(cab, new THREE.BoxGeometry(0.03, 0.28, 0.42), glass, [side * 0.6, 0.94, -1.04]);
    // Door glass frame
    addBox(cab, new THREE.BoxGeometry(0.02, 0.32, 0.48), darkPlastic, [side * 0.615, 0.94, -1.04]);
    // Door bottom trim
    addBox(cab, new THREE.BoxGeometry(0.02, 0.04, 0.5), darkPlastic, [side * 0.615, 0.74, -1.04]);
    // Door handle
    addBox(cab, new THREE.BoxGeometry(0.02, 0.03, 0.1), chrome, [side * 0.63, 0.58, -0.98]);
    // Quarter window (triangular) - upper rear of door
    addBox(cab, new THREE.BoxGeometry(0.02, 0.12, 0.18), glass, [side * 0.6, 1.1, -0.82]);
    addBox(cab, new THREE.BoxGeometry(0.02, 0.14, 0.2), darkPlastic, [side * 0.615, 1.1, -0.82]);
  });

  // Sculpted front bumper (dark, wraps slightly around the corners).
  // Nudged down slightly (0.28 -> 0.24 center height, and pulled in a hair
  // on Z) so it reads clearly as sitting *below* the windshield rather than
  // visually overlapping/crowding it in the front camera framing.
  addBox(cab, new THREE.BoxGeometry(1.2, 0.2, 0.2), darkPlastic, [0, 0.26, -1.62]);
  addBox(cab, new THREE.BoxGeometry(1.28, 0.06, 0.18), darkPlastic, [0, 0.17, -1.58]);
  [-1, 1].forEach((side) => {
    addBox(cab, new THREE.BoxGeometry(0.08, 0.2, 0.22), darkPlastic, [side * 0.62, 0.26, -1.53], [0, side * 0.35, 0]);
  });

  // Grille — dark surround with chrome slats + a small badge
  addBox(cab, new THREE.BoxGeometry(0.8, 0.24, 0.06), darkPlastic, [0, 0.48, -1.64]);
  for (let i = -1; i <= 1; i++) {
    addBox(cab, new THREE.BoxGeometry(0.66, 0.02, 0.07), chrome, [0, 0.44 + i * 0.06, -1.67]);
  }
  addCylinder(cab, new THREE.CylinderGeometry(0.045, 0.045, 0.02, 16), badgeRed, [0, 0.48, -1.68], [Math.PI / 2, 0, 0]);

  // Rectangular headlamps with chrome bezel + amber indicators, set into
  // the bumper corners the way the real Dost's lamp cluster sits low and wide.
  [-1, 1].forEach((side) => {
    addBox(cab, new THREE.BoxGeometry(0.24, 0.15, 0.03), chrome, [side * 0.42, 0.51, -1.665]);
    addBox(cab, new THREE.BoxGeometry(0.2, 0.11, 0.02), headlight, [side * 0.42, 0.51, -1.68]);
    addBox(cab, new THREE.BoxGeometry(0.09, 0.09, 0.02), indicator, [side * 0.57, 0.51, -1.67]);

    // Wing mirrors on slim stalks
    addBox(cab, new THREE.BoxGeometry(0.03, 0.03, 0.22), darkPlastic, [side * 0.63, 0.98, -1.28]);
    addBox(cab, new THREE.BoxGeometry(0.05, 0.13, 0.1), darkPlastic, [side * 0.72, 0.95, -1.34]);
    addBox(cab, new THREE.BoxGeometry(0.005, 0.1, 0.08), chrome, [side * 0.745, 0.95, -1.34]);
  });

  truck.add(cab);

  // ---------------------------------------------------------------
  // Signature wind deflector / roof fairing — the peaked canopy that
  // bridges the cab roof to the cargo box front, distinctive on the
  // Bada Dost silhouette.
  // ---------------------------------------------------------------
  const fairing = new THREE.Group();
  addBox(fairing, new THREE.BoxGeometry(1.3, 0.06, 0.62), creamBody, [0, 1.34, -1.1], [Math.PI / 14, 0, 0]);
  addBox(fairing, new THREE.BoxGeometry(1.32, 0.28, 0.06), creamBody, [0, 1.22, -1.42]);
  addBox(fairing, new THREE.BoxGeometry(1.32, 0.06, 0.06), creamTrim, [0, 1.06, -1.42]);
  truck.add(fairing);

  // ---------------------------------------------------------------
  // Cargo Box (rear of truck, at +Z)
  // ---------------------------------------------------------------
  const cargo = new THREE.Group();

  // Corrugated side panels using the ribbed texture material
  addBox(cargo, new THREE.BoxGeometry(1.26, 1.4, 2.3), creamPanel, [0, 1.1, 0.55]);
  addBox(cargo, new THREE.BoxGeometry(1.3, 0.08, 2.34), creamTrim, [0, 1.82, 0.55]);
  addBox(cargo, new THREE.BoxGeometry(1.18, 0.1, 2.2), darkPlastic, [0, 0.4, 0.55]);

  // Front bulkhead (faces the cab) and roof cap
  addBox(cargo, new THREE.BoxGeometry(1.24, 1.36, 0.06), creamBody, [0, 1.1, -0.6]);
  addBox(cargo, new THREE.BoxGeometry(1.3, 0.06, 2.36), creamBody, [0, 1.8, 0.55]);

  // Roll-up shutter door on the rear, made of stacked horizontal slats
  const shutter = new THREE.Group();
  // Backing/frame panel sits BEHIND the slats (smaller z = further inside
  // the box) so it acts as a frame, not an occluding cover.
  addBox(shutter, new THREE.BoxGeometry(1.2, 1.35, 0.03), darkPlastic, [0, 1.1, 1.695]);
  for (let i = 0; i < 14; i++) {
    addBox(
      shutter,
      new THREE.BoxGeometry(1.14, 0.09, 0.03),
      creamBody,
      [0, 0.45 + i * 0.09, 1.72]
    );
    // thin seam line between slats
    addBox(
      shutter,
      new THREE.BoxGeometry(1.14, 0.008, 0.032),
      darkPlastic,
      [0, 0.45 + i * 0.09 - 0.045, 1.72]
    );
  }
  addBox(shutter, new THREE.BoxGeometry(0.04, 1.3, 0.01), chrome, [0, 1.1, 1.735]);
  cargo.add(shutter);

  // Corner posts / chrome edge trim on the box
  [-1, 1].forEach((side) => {
    addBox(cargo, new THREE.BoxGeometry(0.05, 1.42, 0.06), chrome, [side * 0.64, 1.1, -0.58]);
    addBox(cargo, new THREE.BoxGeometry(0.05, 1.42, 0.06), chrome, [side * 0.64, 1.1, 1.7]);
  });

  // Rear step bumper + mud flaps + tie-down hooks
  addBox(cargo, new THREE.BoxGeometry(1.1, 0.1, 0.14), darkPlastic, [0, 0.34, 1.78]);
  [-1, 1].forEach((side) => {
    addBox(cargo, new THREE.BoxGeometry(0.22, 0.26, 0.02), blackRubber, [side * 0.5, 0.2, 1.35], [Math.PI / 20, 0, 0]);
  });

  truck.add(cargo);

  // ---------------------------------------------------------------
  // Chassis rails + rear underride bar
  // ---------------------------------------------------------------
  addBox(truck, new THREE.BoxGeometry(1.14, 0.16, 3.6), darkPlastic, [0, 0.36, 0.05]);
  [-1, 1].forEach((side) => {
    addBox(truck, new THREE.BoxGeometry(0.06, 0.12, 3.4), darkPlastic, [side * 0.5, 0.3, 0]);
  });

  // Fuel tank + step (side profile detail)
  addCylinder(
    truck,
    new THREE.CylinderGeometry(0.14, 0.14, 0.32, 16),
    darkPlastic,
    [0.55, 0.32, -0.25],
    [0, 0, Math.PI / 2]
  );

  // ---------------------------------------------------------------
  // Wheels — tire, rim, hub + bolt detail
  // ---------------------------------------------------------------
  const wheelPositions: [number, number, number][] = [
    [-0.62, 0.32, -1.05],
    [0.62, 0.32, -1.05],
    [-0.62, 0.32, 0.95],
    [0.62, 0.32, 0.95],
  ];

  wheelPositions.forEach(([x, y, z]) => {
    const wheel = new THREE.Group();
    wheel.position.set(x, y, z);
    const flip = x < 0 ? -1 : 1;

    addCylinder(wheel, new THREE.CylinderGeometry(0.26, 0.26, 0.22, 28), blackRubber, [0, 0, 0], [0, 0, Math.PI / 2]);
    addCylinder(wheel, new THREE.CylinderGeometry(0.15, 0.15, 0.225, 20), rimSilver, [0, 0, 0], [0, 0, Math.PI / 2]);
    addCylinder(wheel, new THREE.CylinderGeometry(0.055, 0.055, 0.235, 12), darkPlastic, [0, 0, 0], [0, 0, Math.PI / 2]);

    for (let i = 0; i < 5; i++) {
      const angle = (i / 5) * Math.PI * 2;
      addCylinder(
        wheel,
        new THREE.CylinderGeometry(0.016, 0.016, 0.24, 8),
        darkPlastic,
        [Math.cos(angle) * 0.09, Math.sin(angle) * 0.09, 0],
        [0, 0, Math.PI / 2]
      );
    }

    truck.add(wheel);
  });

  // ---------------------------------------------------------------
  // Rear lights on the cargo doors
  // ---------------------------------------------------------------
  [-1, 1].forEach((side) => {
    addBox(truck, new THREE.BoxGeometry(0.14, 0.22, 0.05), chrome, [side * 0.5, 0.55, 1.77]);
    addBox(truck, new THREE.BoxGeometry(0.11, 0.18, 0.03), tailLight, [side * 0.5, 0.55, 1.79]);
    addBox(truck, new THREE.BoxGeometry(0.11, 0.05, 0.03), indicator, [side * 0.5, 0.63, 1.79]);
  });

  // Reflective under-run markers (small amber dots along the chassis)
  [-1, 1].forEach((side) => {
    addSphere(truck, new THREE.SphereGeometry(0.02, 8, 8), indicator, [side * 0.58, 0.34, -0.1]);
  });

  return truck;
}

function renderTruckToImage(
  size: number,
  perspective: TruckPerspective
): string {
  const { position, frustum } = CAMERA_PRESETS[perspective];

  const scene = new THREE.Scene();

  const camera = new THREE.OrthographicCamera(-frustum, frustum, frustum, -frustum, 0.1, 30);
  camera.position.set(...position);
  // Front view looks slightly down at a higher point on the cab (closer to
  // windshield height) so the raked glass fills the frame instead of being
  // viewed from below/edge-on.
  const lookTargetY = perspective === "front" ? 0.75 : 0.58;
  camera.lookAt(0, lookTargetY, 0);

  const canvas = document.createElement("canvas");
  canvas.width = size * 2;
  canvas.height = size * 2;

  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    preserveDrawingBuffer: true,
  });

  renderer.setPixelRatio(1);
  renderer.setSize(size * 2, size * 2, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;

  scene.add(new THREE.HemisphereLight(0xffffff, 0xb8c0ca, 1.15));

  const keyLight = new THREE.DirectionalLight(0xffffff, 2.1);
  keyLight.position.set(5, 9, 6);
  keyLight.castShadow = true;
  scene.add(keyLight);

  const fillLight = new THREE.DirectionalLight(0xffffff, 0.65);
  fillLight.position.set(-5, 4, -4);
  scene.add(fillLight);

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(5.5, 5.5),
    new THREE.MeshBasicMaterial({
      map: buildShadowTexture(),
      transparent: true,
      depthWrite: false,
    })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.001;
  scene.add(shadow);

  const truck = buildTruck();
  // Rotate the truck so its front (cab at local -Z) points toward the camera.
  // After rotation.y = Math.PI, cab (at local -Z) faces camera at positive Z.
  truck.rotation.y = Math.PI;
  scene.add(truck);

  // The taillight glow must be attached to the truck group, not the scene,
  // so it rotates along with the truck. Previously it was added directly to
  // the scene at a fixed world position (0, 0.55, 1.76) — but since the
  // truck flips 180° to face the camera, that "fixed" position ended up
  // sitting at the FRONT cab instead of the rear cargo doors, flooding the
  // windshield with red light and washing the blue glass out to white.
  // Attaching it to `truck` keeps it correctly anchored at the rear in
  // local space regardless of the flip or camera angle.
  const tailGlow = new THREE.PointLight(0xdc2626, 3, 2.5, 2);
  tailGlow.position.set(0, 0.55, 1.76);
  truck.add(tailGlow);

  renderer.render(scene, camera);

  const dataUrl = canvas.toDataURL("image/png");

  renderer.dispose();

  scene.traverse((object) => {
    const mesh = object as THREE.Mesh;
    if (mesh.geometry) {
      mesh.geometry.dispose();
    }
    if (Array.isArray(mesh.material)) {
      mesh.material.forEach((material) => material.dispose());
    } else if (mesh.material) {
      mesh.material.dispose();
    }
  });

  return dataUrl;
}

export function TruckMarker3D({
  size = 72,
  perspective,
  forceFrontView,
}: TruckMarker3DProps) {
  // With truck.rotation.y = Math.PI, cab (local -Z) faces camera at positive Z.
  // 'front' preset (camera at +Z) shows cab, 'back' preset (camera at -Z) shows cargo.
  const resolvedPerspective = forceFrontView ? 'front' : (perspective ?? "top");
  const [imageUrl, setImageUrl] = useState<string>("");
  const [isLoading, setIsLoading] = useState(false);
  const latestPerspectiveRef = useRef(resolvedPerspective);
  latestPerspectiveRef.current = resolvedPerspective;

  useEffect(() => {
    if (typeof window === "undefined") return;

    setIsLoading(true);

    // Small delay to allow UI to update
    const timeoutId = setTimeout(() => {
      // Always render with the latest perspective
      const result = renderTruckToImage(size, latestPerspectiveRef.current);
      setImageUrl(result);
      setIsLoading(false);
    }, 16);

    return () => {
      clearTimeout(timeoutId);
    };
  }, [size, resolvedPerspective]);

  return (
    <div
      style={{
        width: size,
        height: size,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        position: "relative",
      }}
    >
      {isLoading && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background: "rgba(255,255,255,0.8)",
            borderRadius: "50%",
          }}
        >
          <div
            style={{
              width: size * 0.3,
              height: size * 0.3,
              border: "2px solid #e5e7eb",
              borderTopColor: "#3b82f6",
              borderRadius: "50%",
              animation: "spin 0.8s linear infinite",
            }}
          />
        </div>
      )}
      {imageUrl && (
        <img
          src={imageUrl}
          alt="Truck"
          width={size}
          height={size}
          draggable={false}
          style={{
            width: size,
            height: size,
            display: "block",
            objectFit: "contain",
            cursor: "pointer",
            opacity: isLoading ? 0.5 : 1,
            transition: "opacity 0.15s ease",
          }}
        />
      )}
      {!imageUrl && !isLoading && (
        <div style={{ width: size, height: size }} />
      )}
      <style>{`
        @keyframes spin {
          to { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
}