"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";

interface TruckMarker3DProps {
  heading?: number;
  size?: number;
  live?: boolean;
}

export function TruckMarker3D({
  heading = 0,
  size = 56,
  live = true,
}: TruckMarker3DProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const targetHeading = useRef(heading);
  const currentHeading = useRef(heading);
  const truckGroup = useRef<THREE.Group | null>(null);
  const beaconMat = useRef<THREE.MeshStandardMaterial | null>(null);

  useEffect(() => {
    targetHeading.current = heading;
  }, [heading]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-2.6, 2.6, 2.6, -2.6, 0.1, 20);
    camera.position.set(3.2, 3.4, 3.2);
    camera.lookAt(0, 0.4, 0);

    const renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(size, size);

    scene.add(new THREE.AmbientLight(0xffffff, 0.9));
    const sun = new THREE.DirectionalLight(0xffffff, 0.9);
    sun.position.set(4, 6, 2);
    scene.add(sun);

    const group = new THREE.Group();
    const orange = new THREE.MeshStandardMaterial({ color: 0xff5a1f, roughness: 0.45 });
    const white = new THREE.MeshStandardMaterial({ color: 0xf7f6f2, roughness: 0.55 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x232323, roughness: 0.7 });

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.14, 2.5), dark);
    chassis.position.y = 0.2;
    group.add(chassis);

    const cab = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.6, 0.8), orange);
    cab.position.set(0, 0.56, 0.82);
    group.add(cab);

    const cargo = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.9, 1.45), white);
    cargo.position.set(0, 0.7, -0.4);
    group.add(cargo);

    const beacon = new THREE.Mesh(
      new THREE.SphereGeometry(0.09, 10, 10),
      new THREE.MeshStandardMaterial({
        color: 0xffb020,
        emissive: 0xffb020,
        emissiveIntensity: 1,
      })
    );
    beacon.position.set(0, 1.02, 0.7);
    group.add(beacon);
    beaconMat.current = beacon.material as THREE.MeshStandardMaterial;

    [-0.5, 0.5].forEach((x) => {
      [0.95, -0.95].forEach((z) => {
        const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.18, 14), dark);
        wheel.rotation.z = Math.PI / 2;
        wheel.position.set(x, 0.22, z);
        group.add(wheel);
      });
    });

    scene.add(group);
    truckGroup.current = group;

    let raf = 0;
    function animate(now: number) {
      raf = requestAnimationFrame(animate);

      const diff = ((targetHeading.current - currentHeading.current + 540) % 360) - 180;
      currentHeading.current += diff * 0.12;
      if (truckGroup.current) {
        truckGroup.current.rotation.y = (currentHeading.current * Math.PI) / 180;
      }
      if (beaconMat.current && live) {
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
    };
  }, [size, live]);

  return (
    <canvas
      ref={canvasRef}
      width={size}
      height={size}
      style={{ width: size, height: size, cursor: "pointer" }}
    />
  );
}
