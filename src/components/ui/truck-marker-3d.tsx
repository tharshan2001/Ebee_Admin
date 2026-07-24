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
  {
    position: [number, number, number];
    frustum: number;
  }
> = {
  iso: {
    position: [4.8, 5.2, 5.8],
    frustum: 3.25,
  },
  front: {
    position: [0, 1.25, 5.8],
    frustum: 2.15,
  },
  side: {
    position: [6.2, 1.45, 0],
    frustum: 2.45,
  },
};

function buildShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d")!;

  const gradient = ctx.createRadialGradient(128, 128, 15, 128, 128, 120);
  gradient.addColorStop(0, "rgba(0, 0, 0, 0.38)");
  gradient.addColorStop(0.5, "rgba(0, 0, 0, 0.18)");
  gradient.addColorStop(1, "rgba(0, 0, 0, 0)");

  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 256, 256);

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;

  return texture;
}

function createMaterials() {
  const whiteBody = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.32,
    metalness: 0.08,
  });

  const whitePanel = new THREE.MeshStandardMaterial({
    color: 0xeef1f4,
    roughness: 0.42,
    metalness: 0.05,
  });

  const darkPlastic = new THREE.MeshStandardMaterial({
    color: 0x17202b,
    roughness: 0.78,
    metalness: 0.05,
  });

  const blackRubber = new THREE.MeshStandardMaterial({
    color: 0x111827,
    roughness: 0.95,
  });

  const glass = new THREE.MeshStandardMaterial({
    color: 0x172c3f,
    roughness: 0.12,
    metalness: 0.65,
    transparent: true,
    opacity: 0.9,
  });

  const chrome = new THREE.MeshStandardMaterial({
    color: 0xd8dee6,
    roughness: 0.2,
    metalness: 0.9,
  });

  const headlight = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xffffff,
    emissiveIntensity: 1.4,
    roughness: 0.15,
  });

  const indicator = new THREE.MeshStandardMaterial({
    color: 0xffa000,
    emissive: 0xff7a00,
    emissiveIntensity: 0.9,
  });

  const tailLight = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    emissive: 0x7f1d1d,
    emissiveIntensity: 0.8,
  });

  return {
    whiteBody,
    whitePanel,
    darkPlastic,
    blackRubber,
    glass,
    chrome,
    headlight,
    indicator,
    tailLight,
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

function buildTruck(): THREE.Group {
  const materials = createMaterials();
  const {
    whiteBody,
    whitePanel,
    darkPlastic,
    blackRubber,
    glass,
    chrome,
    headlight,
    indicator,
    tailLight,
  } = materials;

  const truck = new THREE.Group();

  // Chassis
  addBox(truck, new THREE.BoxGeometry(1.18, 0.16, 3.45), darkPlastic, [0, 0.28, 0]);

  [-1, 1].forEach((side) => {
    addBox(truck, new THREE.BoxGeometry(0.08, 0.12, 3.1), darkPlastic, [side * 0.52, 0.36, 0]);
  });

  // Cab
  const cab = new THREE.Group();

  addBox(cab, new THREE.BoxGeometry(1.18, 0.76, 0.95), whiteBody, [0, 0.78, 1.04]);
  addBox(cab, new THREE.BoxGeometry(1.12, 0.12, 0.82), whitePanel, [0, 1.19, 1.04]);
  addBox(cab, new THREE.BoxGeometry(1.1, 0.38, 0.34), whiteBody, [0, 0.61, 1.47], [-Math.PI / 16, 0, 0]);
  addBox(cab, new THREE.BoxGeometry(0.94, 0.34, 0.035), glass, [0, 0.91, 1.49], [-Math.PI / 12, 0, 0]);
  addBox(cab, new THREE.BoxGeometry(0.025, 0.31, 0.045), darkPlastic, [0, 0.91, 1.515], [-Math.PI / 12, 0, 0]);

  [-1, 1].forEach((side) => {
    addBox(cab, new THREE.BoxGeometry(0.035, 0.35, 0.48), glass, [side * 0.595, 0.91, 1.04]);
    addBox(cab, new THREE.BoxGeometry(0.045, 0.035, 0.5), darkPlastic, [side * 0.615, 0.72, 1.04]);
    addBox(cab, new THREE.BoxGeometry(0.012, 0.5, 0.42), darkPlastic, [side * 0.601, 0.55, 0.86]);
    addBox(cab, new THREE.BoxGeometry(0.025, 0.035, 0.13), darkPlastic, [side * 0.615, 0.73, 0.82]);
  });

  addBox(cab, new THREE.BoxGeometry(0.86, 0.24, 0.055), darkPlastic, [0, 0.49, 1.65]);

  for (let i = -2; i <= 2; i++) {
    addBox(cab, new THREE.BoxGeometry(0.68, 0.018, 0.065), chrome, [0, 0.44 + i * 0.045, 1.685]);
  }

  addBox(cab, new THREE.BoxGeometry(0.2, 0.1, 0.075), chrome, [0, 0.51, 1.7]);
  addBox(cab, new THREE.BoxGeometry(1.22, 0.16, 0.18), darkPlastic, [0, 0.29, 1.61]);
  addBox(cab, new THREE.BoxGeometry(0.82, 0.025, 0.19), chrome, [0, 0.34, 1.71]);

  [-1, 1].forEach((side) => {
    addBox(cab, new THREE.BoxGeometry(0.23, 0.12, 0.065), headlight, [side * 0.41, 0.53, 1.69]);
    addBox(cab, new THREE.BoxGeometry(0.075, 0.12, 0.07), indicator, [side * 0.535, 0.53, 1.68]);
    addBox(cab, new THREE.BoxGeometry(0.16, 0.035, 0.04), darkPlastic, [side * 0.67, 0.9, 1.18]);
    addBox(cab, new THREE.BoxGeometry(0.06, 0.18, 0.13), darkPlastic, [side * 0.76, 0.92, 1.18]);
    addBox(cab, new THREE.BoxGeometry(0.025, 0.12, 0.08), glass, [side * 0.795, 0.92, 1.18]);
  });

  truck.add(cab);

  // Cargo Bed
  const bed = new THREE.Group();

  addBox(bed, new THREE.BoxGeometry(1.2, 0.1, 2.05), whitePanel, [0, 0.47, -0.55]);
  addBox(bed, new THREE.BoxGeometry(1.06, 0.035, 1.88), darkPlastic, [0, 0.54, -0.55]);

  [-1, 1].forEach((side) => {
    addBox(bed, new THREE.BoxGeometry(0.075, 0.52, 2.08), whiteBody, [side * 0.59, 0.73, -0.55]);
    addBox(bed, new THREE.BoxGeometry(0.11, 0.09, 2.12), whitePanel, [side * 0.59, 1.01, -0.55]);
    addBox(bed, new THREE.BoxGeometry(0.085, 0.08, 1.92), darkPlastic, [side * 0.625, 0.52, -0.55]);
  });

  addBox(bed, new THREE.BoxGeometry(1.2, 0.52, 0.08), whiteBody, [0, 0.73, -1.62]);
  addBox(bed, new THREE.BoxGeometry(1.25, 0.09, 0.12), whitePanel, [0, 1.01, -1.62]);
  addBox(bed, new THREE.BoxGeometry(1.22, 0.14, 0.18), darkPlastic, [0, 0.35, -1.66]);
  addBox(bed, new THREE.BoxGeometry(1.14, 0.08, 0.08), darkPlastic, [0, 1.18, 0.43]);
  addBox(bed, new THREE.BoxGeometry(0.08, 0.6, 0.08), darkPlastic, [-0.52, 0.86, 0.43]);
  addBox(bed, new THREE.BoxGeometry(0.08, 0.6, 0.08), darkPlastic, [0.52, 0.86, 0.43]);

  truck.add(bed);

  // Rear Lights
  [-1, 1].forEach((side) => {
    addBox(truck, new THREE.BoxGeometry(0.14, 0.18, 0.06), tailLight, [side * 0.46, 0.56, -1.67]);
    addBox(truck, new THREE.BoxGeometry(0.08, 0.08, 0.065), indicator, [side * 0.46, 0.73, -1.68]);
  });

  // Wheels
  const wheelPositions: [number, number, number][] = [
    [-0.63, 0.31, 1.04],
    [0.63, 0.31, 1.04],
    [-0.63, 0.31, -0.91],
    [0.63, 0.31, -0.91],
  ];

  wheelPositions.forEach(([x, y, z]) => {
    const wheel = new THREE.Group();
    wheel.position.set(x, y, z);

    addCylinder(wheel, new THREE.CylinderGeometry(0.25, 0.25, 0.2, 24), blackRubber, [0, 0, 0], [0, 0, Math.PI / 2]);
    addCylinder(wheel, new THREE.CylinderGeometry(0.14, 0.14, 0.215, 16), chrome, [0, 0, 0], [0, 0, Math.PI / 2]);
    addCylinder(wheel, new THREE.CylinderGeometry(0.075, 0.075, 0.23, 12), darkPlastic, [0, 0, 0], [0, 0, Math.PI / 2]);
    addCylinder(wheel, new THREE.CylinderGeometry(0.035, 0.035, 0.24, 10), chrome, [0, 0, 0], [0, 0, Math.PI / 2]);

    truck.add(wheel);
  });

  // Wheel Arch Fenders
  [-1, 1].forEach((side) => {
    addBox(truck, new THREE.BoxGeometry(0.08, 0.32, 0.58), whiteBody, [side * 0.61, 0.53, 1.04]);
  });

  return truck;
}

function renderTruckToImage(
  heading: number,
  size: number,
  perspective: TruckPerspective
): string {
  const { position, frustum } = CAMERA_PRESETS[perspective];

  const scene = new THREE.Scene();

  const camera = new THREE.OrthographicCamera(-frustum, frustum, frustum, -frustum, 0.1, 30);
  camera.position.set(...position);
  camera.lookAt(0, 0.58, 0);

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
    new THREE.PlaneGeometry(4.2, 4.2),
    new THREE.MeshBasicMaterial({
      map: buildShadowTexture(),
      transparent: true,
      depthWrite: false,
    })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.015;
  scene.add(shadow);

  const truck = buildTruck();
  truck.rotation.y = THREE.MathUtils.degToRad(heading);
  scene.add(truck);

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
      draggable={false}
      style={{
        width: size,
        height: size,
        display: "block",
        objectFit: "contain",
        cursor: "pointer",
      }}
    />
  );
}
