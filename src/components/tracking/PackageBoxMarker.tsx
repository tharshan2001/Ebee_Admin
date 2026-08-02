import { useState, useEffect } from "react";
import * as THREE from "three";

export type PackagePerspective = "iso" | "top";

interface PackageBoxProps {
  size?: number;
}

interface PackageBoxMarkerProps {
  size?: number;
  delivered?: boolean;
  failed?: boolean;
}

const PIN_RED = 0xe31b23;
const BOX_MAIN = 0xdda15e;
const BOX_TAPE = 0x6e4023;

function buildBarcodeTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = "#f5f5f5";
  ctx.fillRect(0, 0, 256, 256);

  ctx.fillStyle = "#111111";
  let x = 24;
  while (x < 232) {
    const w = Math.random() > 0.5 ? 4 : Math.random() > 0.5 ? 8 : 12;
    if (Math.random() > 0.15) {
      ctx.fillRect(x, 40, w, 176);
    }
    x += w + 6;
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.NearestFilter;
  texture.magFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  return texture;
}

function buildBox(w: number, h: number, d: number): THREE.Group {
  const group = new THREE.Group();

  const boxMat = new THREE.MeshStandardMaterial({
    color: BOX_MAIN,
    roughness: 0.8,
    metalness: 0.0
  });
  const tapeMat = new THREE.MeshStandardMaterial({
    color: BOX_TAPE,
    roughness: 0.9,
    metalness: 0.0
  });

  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), boxMat);
  body.position.y = h / 2;
  group.add(body);

  const tapeWidth = w * 0.25;
  const tapeGroup = new THREE.Group();

  const topTape = new THREE.Mesh(new THREE.BoxGeometry(tapeWidth, 0.015, d + 0.015), tapeMat);
  topTape.position.set(0, h / 2, 0);
  tapeGroup.add(topTape);

  const frontTape = new THREE.Mesh(new THREE.BoxGeometry(tapeWidth, h * 0.3, 0.015), tapeMat);
  frontTape.position.set(0, h / 2 - h * 0.15, d / 2);
  tapeGroup.add(frontTape);

  const backTape = new THREE.Mesh(new THREE.BoxGeometry(tapeWidth, h * 0.3, 0.015), tapeMat);
  backTape.position.set(0, h / 2 - h * 0.15, -d / 2);
  tapeGroup.add(backTape);

  tapeGroup.position.set(w * 0.25, h / 2, 0);
  group.add(tapeGroup);

  const bcWidth = w * 0.3;
  const bcHeight = h * 0.35;
  const barcode = new THREE.Mesh(
    new THREE.PlaneGeometry(bcWidth, bcHeight),
    new THREE.MeshStandardMaterial({
      map: buildBarcodeTexture(),
      roughness: 0.5
    })
  );
  barcode.position.set(-w * 0.2, h * 0.55, d * 0.5 + 0.005);
  group.add(barcode);

  return group;
}

function buildLocationPin(): THREE.Mesh {
  const shape = new THREE.Shape();

  shape.moveTo(0, 0);
  shape.bezierCurveTo(0.4, 0.2, 0.9, 0.7, 1.0, 1.5);
  shape.absarc(0, 1.5, 1.0, 0, Math.PI, false);
  shape.bezierCurveTo(-0.9, 0.7, -0.4, 0.2, 0, 0);

  const hole = new THREE.Path();
  hole.absarc(0, 1.5, 0.45, 0, Math.PI * 2, true);
  shape.holes.push(hole);

  const extrudeSettings = {
    depth: 0.5,
    bevelEnabled: true,
    bevelSegments: 12,
    steps: 2,
    bevelSize: 0.04,
    bevelThickness: 0.04,
  };

  const geometry = new THREE.ExtrudeGeometry(shape, extrudeSettings);
  geometry.center();

  const material = new THREE.MeshStandardMaterial({
    color: PIN_RED,
    roughness: 0.2,
    metalness: 0.1,
  });

  return new THREE.Mesh(geometry, material);
}

function buildScene(): THREE.Scene {
  const scene = new THREE.Scene();

  scene.add(new THREE.AmbientLight(0xffffff, 1.2));

  const keyLight = new THREE.DirectionalLight(0xffffff, 1.8);
  keyLight.position.set(5, 8, 5);
  scene.add(keyLight);

  const fillLight = new THREE.DirectionalLight(0xffeedd, 1.0);
  fillLight.position.set(-5, 4, -5);
  scene.add(fillLight);

  const rimLight = new THREE.DirectionalLight(0xffffff, 1.2);
  rimLight.position.set(0, 6, -6);
  scene.add(rimLight);

  const bigBox = buildBox(1.8, 1.3, 1.5);
  bigBox.position.set(-0.2, 0, 0);
  scene.add(bigBox);

  const smallBox = buildBox(0.8, 0.6, 0.7);
  smallBox.position.set(1.2, 0, 0.7);
  scene.add(smallBox);

  const pin = buildLocationPin();
  pin.position.set(-0.2, 2.55, 0);
  scene.add(pin);

  return scene;
}

const CAMERA_PRESETS: Record<PackagePerspective, { position: [number, number, number]; frustum: number }> = {
  iso: { position: [4, 3, 4], frustum: 2.8 },
  top: { position: [0, 8, 0.001], frustum: 2.5 },
};

export function renderPackageBoxToImage(
  size: number,
  perspective: PackagePerspective,
  delivered: boolean = false,
  failed: boolean = false
): string {
  const { position, frustum } = CAMERA_PRESETS[perspective];

  const scene = buildScene();

  const aspect = 1;
  const camera = new THREE.OrthographicCamera(-frustum * aspect, frustum * aspect, frustum, -frustum, 0.1, 50);
  camera.position.set(...position);
  camera.lookAt(-0.2, 1.1, 0);

  const canvas = document.createElement("canvas");

  const RENDER_RES = 3840;
  canvas.width = RENDER_RES;
  canvas.height = RENDER_RES;

  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    preserveDrawingBuffer: true,
  });

  renderer.setPixelRatio(1);
  renderer.setSize(RENDER_RES, RENDER_RES, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = false;

  renderer.render(scene, camera);

  const dataUrl = canvas.toDataURL("image/png", 1.0);

  renderer.dispose();
  scene.traverse((object) => {
    const mesh = object as THREE.Mesh;
    if (mesh.geometry) mesh.geometry.dispose();
    if (Array.isArray(mesh.material)) {
      mesh.material.forEach((m) => m.dispose());
    } else if (mesh.material) {
      (mesh.material as THREE.Material).dispose();
    }
  });

  return dataUrl;
}

export function renderPackageBoxToDataUrl(
  size: number,
  delivered: boolean = false,
  failed: boolean = false
): string {
  return renderPackageBoxToImage(size, "iso", delivered, failed);
}

export function PackageBoxMarker({
  size = 48,
  delivered = false,
  failed = false,
}: PackageBoxMarkerProps) {
  const [imageUrl, setImageUrl] = useState<string>("");

  useEffect(() => {
    const url = renderPackageBoxToDataUrl(size, delivered, failed);
    setImageUrl(url);
  }, [size, delivered, failed]);

  if (!imageUrl) return null;

  return (
    <img
      src={imageUrl}
      alt="package pin"
      style={{
        width: size * 2,
        height: size * 2,
        imageRendering: "crisp-edges",
      }}
    />
  );
}
