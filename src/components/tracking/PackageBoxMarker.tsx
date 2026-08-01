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

function buildPackage(delivered: boolean, failed: boolean): THREE.Group {
  const pkg = new THREE.Group();

  const brownBase = 0x8B5A2B;
  const brownDark = 0x6B4226;
  const brownLight = 0xA0724A;
  const tapeColor = 0xC4A35A;
  const deliveredGreen = 0x16a34a;
  const failedRed = 0xdc2626;

  const boxMat = new THREE.MeshStandardMaterial({ color: brownBase, roughness: 0.85, metalness: 0 });
  const boxSideMat = new THREE.MeshStandardMaterial({ color: brownDark, roughness: 0.9, metalness: 0 });
  const boxTopMat = new THREE.MeshStandardMaterial({ color: brownLight, roughness: 0.8, metalness: 0 });
  const tapeMat = new THREE.MeshStandardMaterial({ color: tapeColor, roughness: 0.6, metalness: 0.05 });
  const flapMat = new THREE.MeshStandardMaterial({ color: brownBase, roughness: 0.85, metalness: 0 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.0, 1.1), [
    boxSideMat,
    boxSideMat,
    boxTopMat,
    boxMat,
    boxSideMat,
    boxSideMat,
  ]);
  body.position.y = 0.5;
  body.castShadow = true;
  body.receiveShadow = true;
  pkg.add(body);

  const flapW = 1.42;
  const flapH = 0.06;
  const flapD = 0.55;
  const leftFlap = new THREE.Mesh(new THREE.BoxGeometry(flapW, flapH, flapD), flapMat);
  leftFlap.position.set(0, 1.03, -flapD / 2 + 0.01);
  leftFlap.rotation.x = -0.3;
  leftFlap.castShadow = true;
  pkg.add(leftFlap);

  const rightFlap = new THREE.Mesh(new THREE.BoxGeometry(flapW, flapH, flapD), flapMat);
  rightFlap.position.set(0, 1.03, flapD / 2 - 0.01);
  rightFlap.rotation.x = 0.3;
  rightFlap.castShadow = true;
  pkg.add(rightFlap);

  const tape = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.02, 1.12), tapeMat);
  tape.position.set(0, 1.055, 0);
  pkg.add(tape);

  const crossTape1 = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.02, 0.1), tapeMat);
  crossTape1.position.set(0, 1.06, 0);
  pkg.add(crossTape1);

  const edgeStripes = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.02, 0.04), tapeMat);
  edgeStripes.position.set(0, 1.055, 0.55);
  pkg.add(edgeStripes);

  const edgeStripes2 = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.02, 0.04), tapeMat);
  edgeStripes2.position.set(0, 1.055, -0.55);
  pkg.add(edgeStripes2);

  const statusY = 1.55;
  if (failed) {
    const dot = new THREE.Mesh(
      new THREE.SphereGeometry(0.12, 12, 12),
      new THREE.MeshStandardMaterial({ color: failedRed, roughness: 0.5, metalness: 0.2 })
    );
    dot.position.set(0, statusY, 0);
    dot.castShadow = true;
    pkg.add(dot);

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.16, 0.025, 8, 24),
      new THREE.MeshStandardMaterial({ color: failedRed, roughness: 0.4, metalness: 0.3 })
    );
    ring.position.set(0, statusY, 0);
    ring.rotation.x = Math.PI / 2;
    pkg.add(ring);
  } else if (delivered) {
    const dot = new THREE.Mesh(
      new THREE.SphereGeometry(0.12, 12, 12),
      new THREE.MeshStandardMaterial({ color: deliveredGreen, roughness: 0.5, metalness: 0.2 })
    );
    dot.position.set(0, statusY, 0);
    dot.castShadow = true;
    pkg.add(dot);

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.16, 0.025, 8, 24),
      new THREE.MeshStandardMaterial({ color: deliveredGreen, roughness: 0.4, metalness: 0.3 })
    );
    ring.position.set(0, statusY, 0);
    ring.rotation.x = Math.PI / 2;
    pkg.add(ring);

    const checkmark = new THREE.Group();
    const ckMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3, metalness: 0.5 });
    const stem = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.1, 0.04), ckMat);
    stem.position.set(0.03, 0, 0);
    stem.rotation.z = Math.PI / 4;
    checkmark.add(stem);
    const short = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.06, 0.04), ckMat);
    short.position.set(-0.02, 0.02, 0);
    short.rotation.z = Math.PI / 4;
    checkmark.add(short);
    checkmark.position.set(0, statusY, 0.01);
    pkg.add(checkmark);
  }

  return pkg;
}

function buildShadowTexture(): THREE.Texture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d")!;
  const gradient = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  gradient.addColorStop(0, "rgba(0, 0, 0, 0.35)");
  gradient.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 256, 256);
  const texture = new THREE.CanvasTexture(canvas);
  return texture;
}

const CAMERA_PRESETS: Record<PackagePerspective, { position: [number, number, number]; frustum: number }> = {
  iso: { position: [3, 2.5, 3], frustum: 1.8 },
  top: { position: [0, 5, 0.001], frustum: 1.5 },
};

export function renderPackageBoxToImage(
  size: number,
  perspective: PackagePerspective,
  delivered: boolean = false,
  failed: boolean = false
): string {
  const { position, frustum } = CAMERA_PRESETS[perspective];

  const scene = new THREE.Scene();

  const aspect = 1;
  const camera = new THREE.OrthographicCamera(
    -frustum * aspect,
    frustum * aspect,
    frustum,
    -frustum,
    0.1,
    30
  );
  camera.position.set(...position);
  camera.lookAt(0, 0.5, 0);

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

  scene.add(new THREE.HemisphereLight(0xffffff, 0xd4c4a8, 1.2));

  const keyLight = new THREE.DirectionalLight(0xffffff, 2.5);
  keyLight.position.set(4, 8, 5);
  keyLight.castShadow = true;
  scene.add(keyLight);

  const fillLight = new THREE.DirectionalLight(0xffeedd, 0.8);
  fillLight.position.set(-4, 3, -3);
  scene.add(fillLight);

  const rimLight = new THREE.DirectionalLight(0xddeeff, 0.6);
  rimLight.position.set(0, 2, -5);
  scene.add(rimLight);

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(5, 5),
    new THREE.MeshBasicMaterial({
      map: buildShadowTexture(),
      transparent: true,
      depthWrite: false,
    })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.001;
  scene.add(shadow);

  const pkg = buildPackage(delivered, failed);
  scene.add(pkg);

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
      alt="package"
      style={{
        width: size * 2,
        height: size * 2,
        imageRendering: "crisp-edges",
      }}
    />
  );
}
