import {
  CanvasTexture, DirectionalLight, Group, Mesh, MeshBasicMaterial, type Object3D, PCFShadowMap, PerspectiveCamera, PlaneGeometry, PMREMGenerator, Scene,
  ShadowMaterial, WebGLRenderer, ACESFilmicToneMapping,
} from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import truckUrl from '@/assets/tracking/truck.glb?url';
import { FRAME_METRES, OVERSIZE, truckSize } from './scale';
import { MAX_ZOOM } from './view';

/** The closest the chase camera goes. */
const LARGEST = truckSize(MAX_ZOOM);
/** Half the picture's height in metres of truck. */
const HALF = FRAME_METRES / 2;
const WHEEL_RADIUS = 0.36;
/** The most a wheel turns between two frames, in radians. Any more and it seems to turn backwards. */
const MAX_ROLL = 0.32;

export interface Look {
  heading: number;
  zoom: number;
  pitch: number;
  bearing: number;
  /** How far the map's eye is from the middle of the map, in pixels. */
  eye: number;
  /** Metres driven since the last frame. */
  moved: number;
}

/** The darkness right under a truck. */
function underneath(): Mesh {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.filter = 'blur(7px)';
  ctx.fillRect(16, 14, 96, 36);
  const shade = new Mesh(new PlaneGeometry(5.6, 2.5), new MeshBasicMaterial({
    map: new CanvasTexture(canvas), transparent: true, opacity: 0.6, depthWrite: false,
  }));
  shade.rotation.x = -Math.PI / 2;
  shade.position.y = 0.01;
  return shade;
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
  private wheels: Object3D[] = [];
  /** How far each truck's wheels have turned, by its canvas. */
  private rolls = new WeakMap<HTMLCanvasElement, number>();
  private camera = new PerspectiveCamera();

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

    model.traverse(part => {
      if (part instanceof Mesh) part.castShadow = part.receiveShadow = true;
      if (/^wheel\d$/.test(part.name)) this.wheels.push(part);
    });
    truck.add(model, underneath());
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
  paint(canvas: HTMLCanvasElement, { heading, zoom, pitch, bearing, eye, moved }: Look) {
    const size = Math.min(truckSize(zoom), LARGEST);
    const metre = size / FRAME_METRES;
    // Up close the truck is drawn over life size, so its wheels turn that much slower to grip the road.
    const turned = moved / (WHEEL_RADIUS * OVERSIZE);
    const roll = ((this.rolls.get(canvas) ?? 0) + Math.min(turned, MAX_ROLL)) % (Math.PI * 2);
    this.rolls.set(canvas, roll);
    const turn = (((heading - bearing) % 360) + 360) % 360;
    const look = `${size.toFixed(1)} ${turn.toFixed(1)} ${pitch.toFixed(1)} ${roll.toFixed(3)}`;
    if (canvas.dataset.look === look) return;
    canvas.dataset.look = look;

    // The more the map is tilted, the more of the picture the truck needs above the road.
    const tilt = (pitch * Math.PI) / 180;
    const lift = 0.27 * Math.sin(tilt);
    const { camera, truck, renderer } = this;
    // Seen from where the map is seen from, so the tyres stand on the map's own ground.
    const away = eye / metre;
    camera.fov = (Math.atan(HALF / away) * 360) / Math.PI;
    camera.near = Math.max(away - 12, 0.5);
    camera.far = away + 12;
    camera.setViewOffset(1, 1, 0, -lift / 2, 1, 1);
    camera.up.set(0, Math.sin(tilt), -Math.cos(tilt));
    camera.position.set(0, Math.cos(tilt) * away, Math.sin(tilt) * away);
    camera.lookAt(0, 0, 0);
    // The model faces +x; turned a quarter, it faces up the screen.
    truck.rotation.y = Math.PI / 2 - (turn * Math.PI) / 180;

    this.wheels.forEach(wheel => { wheel.rotation.z = -roll; });

    const px = Math.round(size * this.ratio);
    renderer.setViewport(0, 0, px, px);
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
