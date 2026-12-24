import {
  DirectionalLight, Group, Mesh, PCFShadowMap, PerspectiveCamera, PlaneGeometry, PMREMGenerator, Scene,
  ShadowMaterial, WebGLRenderer, ACESFilmicToneMapping,
} from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import truckUrl from '@/assets/tracking/truck.glb?url';

/** Picture width by zoom, in pixels. The truck fills about two thirds of it. */
const SIZES = [[7, 48], [11, 72], [14, 104], [17, 190], [19.5, 380]] as const;
const LARGEST = SIZES[SIZES.length - 1][1];
/** Half the picture's height in metres of truck. */
const HALF = 3.45;
/** How far the eye is from the truck, in metres. Near enough that the far end looks smaller. */
const AWAY = 13;

export interface Look { heading: number; zoom: number; pitch: number; bearing: number }

function sizeAt(zoom: number): number {
  const next = SIZES.findIndex(([z]) => z >= zoom);
  if (next === 0) return SIZES[0][1];
  if (next === -1) return LARGEST;
  const [z0, s0] = SIZES[next - 1], [z1, s1] = SIZES[next];
  return s0 + ((zoom - z0) / (z1 - z0)) * (s1 - s0);
}

/**
 * Draws the 3D truck as it looks from the map's present angle. One hidden WebGL canvas draws for every
 * truck, and each gets a copy of the picture. The model comes from sites/ebee-truck-render.
 */
export class TruckPainter {
  private renderer = new WebGLRenderer({ alpha: true, antialias: true });
  private ratio = Math.min(window.devicePixelRatio || 1, 2);
  private scene = new Scene();
  private truck = new Group();
  private camera = new PerspectiveCamera((Math.atan(HALF / AWAY) * 360) / Math.PI, 1, 1, 60);

  /** Resolves once trucks can be drawn. */
  static async load(): Promise<TruckPainter> {
    const { scene } = await new GLTFLoader().loadAsync(truckUrl);
    return new TruckPainter(scene);
  }

  private constructor(model: Group) {
    const { renderer, scene, truck } = this;
    renderer.setSize(LARGEST * this.ratio, LARGEST * this.ratio, false);
    renderer.toneMapping = ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.9;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = PCFShadowMap;

    const room = new PMREMGenerator(renderer);
    scene.environment = room.fromScene(new RoomEnvironment(), 0.03).texture;
    scene.environmentIntensity = 0.5;
    room.dispose();

    model.traverse(part => { if (part instanceof Mesh) part.castShadow = part.receiveShadow = true; });
    truck.add(model);
    scene.add(truck);

    // The light stays with the viewer, so no side of the truck is ever in the dark.
    const sun = new DirectionalLight(0xfff3e0, 2.8);
    sun.position.set(-4, 13, 4);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5 });
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.02;
    scene.add(sun);

    const ground = new Mesh(new PlaneGeometry(30, 30), new ShadowMaterial({ opacity: 0.34 }));
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);
  }

  /** Draws into the canvas and places it so the wheels stand on the marker's point. */
  paint(canvas: HTMLCanvasElement, { heading, zoom, pitch, bearing }: Look) {
    const size = Math.round(sizeAt(zoom));
    const turn = (((heading - bearing) % 360) + 360) % 360;
    const look = `${size} ${turn.toFixed(1)} ${pitch.toFixed(1)}`;
    if (canvas.dataset.look === look) return;
    canvas.dataset.look = look;

    // The more the map is tilted, the more of the picture the truck needs above the road.
    const tilt = (pitch * Math.PI) / 180;
    const lift = 0.27 * Math.sin(tilt);
    const { camera, truck, renderer } = this;
    camera.setViewOffset(1, 1, 0, -lift / 2, 1, 1);
    camera.up.set(0, Math.sin(tilt), -Math.cos(tilt));
    camera.position.set(0, Math.cos(tilt) * AWAY, Math.sin(tilt) * AWAY);
    camera.lookAt(0, 0, 0);
    // The model faces +x; turned a quarter, it faces up the screen.
    truck.rotation.y = Math.PI / 2 - (turn * Math.PI) / 180;

    const px = Math.round(size * this.ratio);
    renderer.setViewport(0, 0, size * this.ratio, size * this.ratio);
    renderer.render(this.scene, camera);

    canvas.width = canvas.height = px;
    canvas.getContext('2d')?.drawImage(renderer.domElement, 0, renderer.domElement.height - px, px, px, 0, 0, px, px);
    Object.assign(canvas.style, {
      width: `${size}px`, height: `${size}px`, left: `${-size / 2}px`, top: `${(-size * (1 + lift)) / 2}px`,
    });
  }

  dispose() {
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}
