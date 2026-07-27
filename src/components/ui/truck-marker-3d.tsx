"use client";

import * as THREE from "three";
import { useEffect, useState } from "react";
import { useMap } from "@/components/ui/map";

export type TruckPerspective = "iso" | "front" | "side" | "top" | "back";

interface TruckMarker3DProps {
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
    position: [4.8, 6.8, 5.8],
    frustum: 3.5,
  },
  front: {
    position: [0, 1.25, 5.8],
    frustum: 2.15,
  },
  side: {
    position: [6.2, 1.45, 0],
    frustum: 2.45,
  },
  top: {
    position: [0.01, 8.5, 0.01],
    frustum: 2.6,
  },
  back: {
    position: [0, 2.2, 6.2],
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

  const glass = new THREE.MeshPhysicalMaterial({
    color: 0x7dd3fc,
    roughness: 0.04,
    metalness: 0.45,
    transmission: 0.6,
    thickness: 0.4,
    transparent: true,
    opacity: 0.8,
    envMapIntensity: 2.5,
    clearcoat: 1,
    clearcoatRoughness: 0.03,
  });

  const chrome = new THREE.MeshStandardMaterial({
    color: 0xd8dee6,
    roughness: 0.2,
    metalness: 0.9,
  });

  const headlight = new THREE.MeshStandardMaterial({
    color: 0xfffbea,
    emissive: 0xfff5cc,
    emissiveIntensity: 1.8,
    roughness: 0.1,
    metalness: 0.1,
  });

  const indicator = new THREE.MeshStandardMaterial({
    color: 0xffb300,
    emissive: 0xffa000,
    emissiveIntensity: 1.2,
    roughness: 0.2,
  });

  const tailLight = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xdc2626,
    emissiveIntensity: 2.5,
    roughness: 0.15,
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

  // Cab (front of truck, facing -Z to match map convention)
  const cab = new THREE.Group();

  addBox(cab, new THREE.BoxGeometry(1.18, 0.75, 0.95), whiteBody, [0, 0.78, -1.08]);
  addBox(cab, new THREE.BoxGeometry(1.12, 0.12, 0.82), whitePanel, [0, 1.18, -1.08]);
  addBox(cab, new THREE.BoxGeometry(1.1, 0.38, 0.36), whiteBody, [0, 0.62, -1.5], [Math.PI / 12, 0, 0]);
  addBox(cab, new THREE.BoxGeometry(0.94, 0.36, 0.04), glass, [0, 0.91, -1.51], [Math.PI / 12, 0, 0]);
  addBox(cab, new THREE.BoxGeometry(0.025, 0.32, 0.05), darkPlastic, [0, 0.91, -1.535], [Math.PI / 12, 0, 0]);

  [-1, 1].forEach((side) => {
    addBox(cab, new THREE.BoxGeometry(0.04, 0.36, 0.48), glass, [side * 0.6, 0.91, -1.08]);
    addBox(cab, new THREE.BoxGeometry(0.025, 0.035, 0.13), darkPlastic, [side * 0.62, 0.72, -0.88]);
  });

  addBox(cab, new THREE.BoxGeometry(0.82, 0.22, 0.06), darkPlastic, [0, 0.49, -1.66]);
  for (let i = -2; i <= 2; i++) {
    addBox(cab, new THREE.BoxGeometry(0.68, 0.018, 0.07), chrome, [0, 0.45 + i * 0.045, -1.7]);
  }
  addBox(cab, new THREE.BoxGeometry(1.2, 0.15, 0.18), darkPlastic, [0, 0.29, -1.62]);

  [-1, 1].forEach((side) => {
    addBox(cab, new THREE.BoxGeometry(0.23, 0.13, 0.07), headlight, [side * 0.4, 0.53, -1.7]);
    addBox(cab, new THREE.BoxGeometry(0.07, 0.13, 0.07), indicator, [side * 0.53, 0.53, -1.7]);
    addBox(cab, new THREE.BoxGeometry(0.18, 0.04, 0.04), darkPlastic, [side * 0.68, 0.9, -1.2]);
    addBox(cab, new THREE.BoxGeometry(0.06, 0.18, 0.13), darkPlastic, [side * 0.78, 0.92, -1.2]);
  });

  truck.add(cab);

  // Cargo Box (rear of truck, at +Z)
  const cargo = new THREE.Group();

  addBox(cargo, new THREE.BoxGeometry(1.24, 1.35, 2.25), whiteBody, [0, 1.08, 0.55]);
  addBox(cargo, new THREE.BoxGeometry(1.28, 0.1, 2.3), whitePanel, [0, 1.78, 0.55]);
  addBox(cargo, new THREE.BoxGeometry(1.16, 0.12, 2.18), darkPlastic, [0, 0.4, 0.55]);

  [-1, 1].forEach((side) => {
    for (let i = -5; i <= 5; i++) {
      addBox(
        cargo,
        new THREE.BoxGeometry(0.018, 1.16, 0.025),
        whitePanel,
        [side * 0.631, 1.1, 0.55 + i * 0.19]
      );
    }
  });

  [-1, 1].forEach((side) => {
    addBox(cargo, new THREE.BoxGeometry(0.06, 0.08, 2.28), chrome, [side * 0.645, 1.7, 0.55]);
  });

  addBox(cargo, new THREE.BoxGeometry(1.22, 1.32, 0.08), whitePanel, [0, 1.08, -0.58]);
  addBox(cargo, new THREE.BoxGeometry(1.2, 1.27, 0.06), whiteBody, [0, 1.08, 1.7]);
  addBox(cargo, new THREE.BoxGeometry(0.025, 1.12, 0.08), darkPlastic, [0, 1.08, 1.74]);

  [-1, 1].forEach((side) => {
    for (let i = 0; i < 3; i++) {
      addBox(
        cargo,
        new THREE.BoxGeometry(0.05, 0.08, 0.08),
        chrome,
        [side * 0.52, 0.65 + i * 0.4, 1.78]
      );
    }
  });

  truck.add(cargo);

  // Chassis
  addBox(truck, new THREE.BoxGeometry(1.16, 0.16, 3.55), darkPlastic, [0, 0.28, 0]);

  // Wheels
  const wheelPositions: [number, number, number][] = [
    [-0.62, 0.25, -1.05],
    [0.62, 0.25, -1.05],
    [-0.62, 0.25, 0.95],
    [0.62, 0.25, 0.95],
  ];

  wheelPositions.forEach(([x, y, z]) => {
    const wheel = new THREE.Group();
    wheel.position.set(x, y, z);

    addCylinder(wheel, new THREE.CylinderGeometry(0.25, 0.25, 0.2, 24), blackRubber, [0, 0, 0], [0, 0, Math.PI / 2]);
    addCylinder(wheel, new THREE.CylinderGeometry(0.14, 0.14, 0.215, 16), chrome, [0, 0, 0], [0, 0, Math.PI / 2]);
    addCylinder(wheel, new THREE.CylinderGeometry(0.06, 0.06, 0.23, 12), darkPlastic, [0, 0, 0], [0, 0, Math.PI / 2]);

    truck.add(wheel);
  });

  // Rear Lights (at cargo doors, +Z)
  [-1, 1].forEach((side) => {
    addBox(truck, new THREE.BoxGeometry(0.15, 0.16, 0.06), tailLight, [side * 0.46, 0.55, 1.76]);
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
    new THREE.PlaneGeometry(5.5, 5.5),
    new THREE.MeshBasicMaterial({
      map: buildShadowTexture(),
      transparent: true,
      depthWrite: false,
    })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.07;
  scene.add(shadow);

  const tailGlow = new THREE.PointLight(0xdc2626, 3, 2.5, 2);
  tailGlow.position.set(0, 0.55, 1.76);
  scene.add(tailGlow);

  const truck = buildTruck();
  // Rotate the truck so its front (cab at -Z) points north in the rendered
  // image. CSS `rotate(-heading)` then rotates clockwise by heading degrees,
  // correctly aligning the truck's front with the bearing direction on the map.
  truck.rotation.y = -Math.PI / 2;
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
  size = 72,
  perspective,
}: TruckMarker3DProps) {
  const { map } = useMap();
  const [resolvedPerspective, setResolvedPerspective] = useState<TruckPerspective>(
    perspective ?? "iso"
  );
  const [imageUrl, setImageUrl] = useState<string>("");

  useEffect(() => {
    if (!map) return;
    const updatePerspective = () => {
      const pitch = map.getPitch();
      const next = perspective ?? pickPerspectiveFromPitch(pitch);
      setResolvedPerspective((prev) => (prev === next ? prev : next));
    };
    updatePerspective();
    map.on("pitch", updatePerspective);
    map.on("move", updatePerspective);
    return () => {
      map.off("pitch", updatePerspective);
      map.off("move", updatePerspective);
    };
  }, [map, perspective]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    setImageUrl(renderTruckToImage(size, resolvedPerspective));
  }, [size, resolvedPerspective]);

  if (!imageUrl) {
    return <div style={{ width: size, height: size }} />;
  }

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
