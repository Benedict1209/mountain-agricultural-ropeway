import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DObject, CSS2DRenderer } from 'three/addons/renderers/CSS2DRenderer.js';
import { params } from '../config/parameters';
import {
  guideWheels,
  lowerSaddleU,
  planeDistance,
  ropeLocalToWorld,
  upperSaddleU,
} from '../config/derived';
import { SimulationController } from '../simulation/SimulationController';
import { smootherstep } from '../simulation/math';
import { mountainMetrics, surfaceHeight } from '../simulation/terrain';
import type { CameraPresetId, SimState, VisualMode } from '../types';
import { ENGINEERING_COMPONENTS } from '../engineering/registry';
import { engToScene } from './frame';
import { disposeTree } from './dispose';
import { createMaterials, setTechnicalMode, type MaterialSet } from './materials';
import { buildRopeway, type RopewayAssembly } from './ropeway';
import { buildTerrain, type TerrainBundle } from './terrainMesh';
import { skyTexture } from './textures';

type Quality = 'high' | 'performance';

type FollowTarget = 'trolley' | 'trolleyB' | 'follow' | 'both';

interface Preset {
  id: CameraPresetId;
  label: string;
  eye: [number, number, number];
  target: [number, number, number];
  follow?: FollowTarget;
  /** Follow presets: camera offset from the followed point (scene axes). */
  offset?: [number, number, number];
  /** Follow presets: look-at offset from the followed point (scene axes). */
  targetOffset?: [number, number, number];
}

const vec = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** Camera views, in Three.js scene coordinates (metres). */
const PRESETS: Record<string, Preset> = {
  overview: {
    id: 'overview',
    label: 'Overview',
    eye: [-14.2, 6.9, 22.0],
    target: [-2.4, 1.75, 0.2],
  },
  isometric: {
    id: 'isometric',
    label: 'Isometric',
    eye: [-10.5, 8.6, 14.6],
    target: [-2.6, 1.9, 0],
  },
  front: {
    id: 'front',
    label: 'Front elevation',
    eye: [-24.5, 3.4, 0.6],
    target: [-2.0, 2.2, 0],
  },
  side: {
    id: 'side',
    label: 'Side elevation',
    eye: [-3.6, 3.6, 24.0],
    target: [-3.6, 1.9, 0],
  },
  mountain: {
    id: 'mountain',
    label: 'Mountain',
    eye: [-3.2, 3.7, 8.0],
    target: [4.8, 1.45, 0],
  },
  lower: {
    id: 'lower',
    label: 'Lower station',
    eye: [-16.6, 3.2, 7.8],
    target: [-10.8, 1.52, 0.15],
  },
  upper: {
    id: 'upper',
    label: 'Upper station',
    eye: [0.15, 5.0, 8.1],
    target: [3.7, 3.55, 0],
  },
  motor: {
    id: 'motor',
    label: 'Motor / gearbox',
    eye: [-13.7, 2.45, 3.7],
    target: [-10.85, 1.3, 0.12],
  },
  bull: {
    id: 'bull',
    label: 'Bull wheel',
    eye: [-12.5, 3.05, -2.25],
    target: [-11.0, 1.62, 0],
  },
  return: {
    id: 'return',
    label: 'Return wheel',
    eye: [1.0, 6.43, -2.86],
    target: [3.6, 4.15, 0],
  },
  terminations: {
    id: 'terminations',
    label: 'Terminations & anchors',
    eye: [-16.4, 3.6, 3.4],
    target: [-12.2, 1.9, 0.2],
  },
  cargo: {
    id: 'cargo',
    label: 'Basket & produce close-up',
    eye: [0, 0, 0],
    target: [0, 0, 0],
    follow: 'trolley',
    offset: [1.15, -0.3, 1.6],
    targetOffset: [0, -0.62, 0],
  },
  guides: {
    id: 'guides',
    label: 'Guide wheels (all 8)',
    eye: [-7.2, 4.6, 4.4],
    target: [-8.2, 2.4, 0.1],
  },
  trolley: {
    id: 'trolley',
    label: 'Trolley wheel / track contact',
    eye: [0, 0, 0],
    target: [0, 0, 0],
    follow: 'trolley',
    offset: [1.2, 0.5, 0.86],
    targetOffset: [0.3, 0.1, 0],
  },
  cartA: {
    id: 'cartA',
    label: 'Carrier A full assembly',
    eye: [0, 0, 0],
    target: [0, 0, 0],
    follow: 'trolley',
    offset: [1.55, 0.42, 2.05],
    targetOffset: [0, -0.22, 0],
  },
  cartB: {
    id: 'cartB',
    label: 'Carrier B full assembly',
    eye: [0, 0, 0],
    target: [0, 0, 0],
    follow: 'trolleyB',
    offset: [1.55, 0.42, -2.05],
    targetOffset: [0, -0.22, 0],
  },
  follow: {
    id: 'follow',
    label: 'Follow carrier',
    eye: [0, 0, 0],
    target: [0, 0, 0],
    follow: 'follow',
  },
  top: {
    id: 'top',
    label: 'Top / site plan',
    eye: [-3.4, 30, 0.7],
    target: [-3.4, 0, 0.5],
  },
  bullSection: {
    id: 'bullSection',
    label: 'Bull-wheel cross-section',
    eye: [-12.3, 1.85, -1.15],
    target: [-13.45, 1.38, -0.02],
  },
  bullHub: {
    id: 'bullHub',
    label: 'Bull-wheel spokes & hub',
    eye: [-10.15, 4.0, -2.45],
    target: [-11.0, 1.55, 0],
  },
  uphillGuides: {
    id: 'uphillGuides',
    label: 'Uphill guide wheels',
    eye: [0.4, 5.0, 2.3],
    target: [2.4, 3.95, -0.02],
  },
  downhillGuides: {
    id: 'downhillGuides',
    label: 'Downhill vertical-dip guides',
    eye: [-11.2, 3.7, 2.0],
    target: [-9.65, 1.74, 0],
  },
  supportAssembly: {
    id: 'supportAssembly',
    label: 'Individual support assembly',
    eye: [-8.3, 2.75, 1.85],
    target: [-9.62, 1.62, 0.55],
  },
  downhillRouting: {
    id: 'downhillRouting',
    label: 'Downhill vertical-dip routing',
    eye: [-9.95, 2.95, 1.65],
    target: [-9.62, 1.72, 0.1],
  },
  uphillRouting: {
    id: 'uphillRouting',
    label: 'Uphill straight routing',
    eye: [0.2, 4.9, 2.6],
    target: [2.45, 3.92, 0],
  },
  gearbox: {
    id: 'gearbox',
    label: 'Motor, gearbox & shaft',
    eye: [-12.3, 1.85, -1.12],
    target: [-11.2, 1.28, 0],
  },
  tensioning: {
    id: 'tensioning',
    label: 'Rope tensioning',
    eye: [1.1, 3.95, 0],
    target: [2.8, 3.45, 0],
  },
  midpoint: {
    id: 'midpoint',
    label: 'Carrier midpoint clearance',
    eye: [-3.7, 4.5, 8.6],
    target: [-3.7, 1.5, 0],
  },
  ropeSeparation: {
    id: 'ropeSeparation',
    label: 'Track rope vs haul rope',
    eye: [-7.0, 2.8, 2.2],
    target: [-8.95, 2.2, 0.45],
  },
  exploded: {
    id: 'exploded',
    label: 'Exploded mechanical view',
    eye: [-14.6, 4.6, 8.2],
    target: [-10.6, 1.8, 0.15],
  },
  counterbalance: {
    id: 'counterbalance',
    label: 'Counterbalancing demonstration',
    eye: [-3.6, 5.0, 11.8],
    target: [-3.6, 1.55, 0],
  },
  bogie: {
    id: 'bogie',
    label: 'Tandem bogie close-up',
    eye: [0, 0, 0],
    target: [0, 0, 0],
    follow: 'trolley',
    offset: [0.8, 0.46, 1.0],
    targetOffset: [0.215, 0.06, 0],
  },
  haulGrip: {
    id: 'haulGrip',
    label: 'Haul-rope attachment',
    eye: [0, 0, 0],
    target: [0, 0, 0],
    follow: 'trolley',
    offset: [0.78, -0.02, 0.95],
    targetOffset: [0.215, -0.3, 0],
  },
  suspension: {
    id: 'suspension',
    label: 'Articulated suspension linkage',
    eye: [0, 0, 0],
    target: [0, 0, 0],
    follow: 'trolley',
    offset: [0.92, -0.14, 1.45],
    targetOffset: [0, -0.31, 0],
  },
  bothCarriers: {
    id: 'bothCarriers',
    label: 'Both carriers together',
    eye: [0, 0, 0],
    target: [0, 0, 0],
    follow: 'both',
    offset: [0.2, 0.72, 3.95],
    targetOffset: [0, -0.2, 0],
  },
};

const FOLLOW_OFFSETS: Record<FollowTarget, THREE.Vector3> = {
  trolley: vec(2.2, 1.05, 2.35),
  trolleyB: vec(2.2, 1.05, -2.35),
  follow: vec(4.6, 2.6, 5.2),
  both: vec(0.2, 0.72, 3.95),
};

export class Viewer {
  readonly sim = new SimulationController();
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  readonly renderer: THREE.WebGLRenderer;
  readonly controls: OrbitControls;
  readonly mats: MaterialSet;
  readonly ropeway: RopewayAssembly;
  readonly terrain: TerrainBundle;

  mode: VisualMode = 'realistic';
  quality: Quality = 'high';
  onSelect: ((id: string | null) => void) | null = null;
  onFrame: ((state: SimState) => void) | null = null;

  private readonly labelRenderer: CSS2DRenderer;
  private readonly labelHost: HTMLElement;
  private readonly techGroup = new THREE.Group();
  private readonly dimensionGroup = new THREE.Group();
  private readonly techLabels: CSS2DObject[] = [];
  private readonly sun: THREE.DirectionalLight;
  private lastTime = 0;
  private readonly raycaster = new THREE.Raycaster();
  private readonly pointer = new THREE.Vector2();
  private readonly resizeObserver: ResizeObserver;

  private tween: {
    p0: THREE.Vector3;
    p1: THREE.Vector3;
    t0: THREE.Vector3;
    t1: THREE.Vector3;
    start: number;
    duration: number;
  } | null = null;
  private followMode: FollowTarget | null = null;
  private lastCarrier = new THREE.Vector3();
  private presetId: CameraPresetId = 'overview';
  private running = false;
  private lastHudUpdate = 0;
  private envTexture: THREE.Texture | null = null;

  constructor(viewport: HTMLElement, labelHost: HTMLElement, private readonly shouldReduceQuality: boolean) {
    this.labelHost = labelHost;

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      stencil: false,
    });
    this.renderer.setSize(viewport.clientWidth || 1280, viewport.clientHeight || 720);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.shouldReduceQuality ? 1 : 1.6));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.domElement.setAttribute('aria-label', 'Interactive 3D ropeway scene');
    viewport.appendChild(this.renderer.domElement);

    this.labelRenderer = new CSS2DRenderer({ element: labelHost });
    this.labelRenderer.setSize(viewport.clientWidth || 1280, viewport.clientHeight || 720);

    // Leader lines for nudged technical labels live in an SVG layer underneath
    // the CSS2D label boxes (which CSS2DRenderer appends after this element).
    this.leaderSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    this.leaderSvg.setAttribute('class', 'label-leaders');
    this.leaderSvg.setAttribute('aria-hidden', 'true');
    this.leaderSvg.style.display = 'none';
    labelHost.appendChild(this.leaderSvg);

    this.camera = new THREE.PerspectiveCamera(
      42,
      (viewport.clientWidth || 1280) / (viewport.clientHeight || 720),
      0.05,
      400,
    );

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.075;
    this.controls.minDistance = 1.1;
    this.controls.maxDistance = 70;
    this.controls.maxPolarAngle = Math.PI * 0.495;
    this.controls.zoomSpeed = 0.85;
    this.controls.rotateSpeed = 0.7;
    this.controls.panSpeed = 0.7;
    this.controls.screenSpacePanning = true;

    this.scene.fog = new THREE.Fog(0xd3dbe0, 38, 96);
    this.buildSky();
    this.mats = createMaterials();
    this.terrain = buildTerrain(this.mats);
    this.scene.add(this.terrain.group);
    this.ropeway = buildRopeway(this.mats);
    this.scene.add(this.ropeway.group);
    this.sun = this.buildLights();
    this.buildEnvironment();
    this.buildTechnicalOverlay();
    this.scene.add(this.techGroup, this.dimensionGroup);

    this.assignPickingTags();
    this.applyPreset(PRESETS.overview, 0, false);
    this.presetId = 'overview';

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(viewport);
    window.addEventListener('resize', this.resize);

    this.renderer.domElement.addEventListener('pointerdown', this.onPointerDown);
    this.renderer.domElement.addEventListener('pointerup', this.onPointerUp);
    this.renderer.domElement.addEventListener('pointermove', this.onPointerMove);
    this.renderer.domElement.addEventListener('wheel', this.cancelTween, { passive: true });
    this.controls.addEventListener('start', this.cancelTween);

    this.ropeway.update(this.sim.state);
    this.setMode('realistic');
    this.setQuality(this.shouldReduceQuality ? 'performance' : 'high');
    this.resize();
  }

  // ------------------------------------------------------------------ setup

  private buildSky(): void {
    const geo = new THREE.SphereGeometry(260, 40, 24);
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        zen: { value: new THREE.Color(0x2f5c8c) },
        hor: { value: new THREE.Color(0xb6c8d6) },
        low: { value: new THREE.Color(0x8a9276) },
        sunDir: { value: new THREE.Vector3(-0.46, 0.66, 0.6).normalize() },
        sunCol: { value: new THREE.Color(0xffe0ac) },
      },
      vertexShader: `
        varying vec3 vWorld;
        void main() {
          vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 zen;
        uniform vec3 hor;
        uniform vec3 low;
        uniform vec3 sunDir;
        uniform vec3 sunCol;
        varying vec3 vWorld;

        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
        }
        float vnoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
            mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
            f.y
          );
        }
        float fbm(vec2 p) {
          float v = 0.0;
          float a = 0.5;
          for (int i = 0; i < 4; i++) {
            v += a * vnoise(p);
            p = p * 2.03 + vec2(11.7, 5.3);
            a *= 0.5;
          }
          return v;
        }

        void main() {
          vec3 d = normalize(vWorld - cameraPosition);
          float h = d.y;

          // Tight horizon band: the sky needs to brighten near the ground but
          // should show real depth in the upper half of the frame.
          float t = pow(smoothstep(-0.005, 0.3, h), 0.85);
          vec3 c = mix(hor, zen, t);
          c = mix(low, c, smoothstep(-0.2, 0.005, h));

          // Sun disc and forward-scattered glow.
          float sd = max(dot(d, normalize(sunDir)), 0.0);
          c += sunCol * pow(sd, 420.0) * 1.8;
          c += sunCol * pow(sd, 10.0) * 0.12;

          // Thin high cloud band, kept subtle and behind the machine.
          vec2 uv = d.xz / max(0.16, h + 0.24);
          float n = fbm(uv * 1.35 + vec2(2.6, 1.4));
          float band = smoothstep(0.52, 0.86, n)
            * smoothstep(0.02, 0.2, h)
            * (1.0 - smoothstep(0.6, 0.98, h));
          c = mix(c, vec3(0.97, 0.965, 0.94), band * 0.18);

          // Horizon haze ties the fog to the sky.
          float haze = exp(-max(h, 0.0) * 14.0);
          c = mix(c, hor, haze * 0.5);

          gl_FragColor = vec4(c, 1.0);
        }
      `,
    });
    this.scene.add(new THREE.Mesh(geo, mat));
  }

  private buildLights(): THREE.DirectionalLight {
    const hemi = new THREE.HemisphereLight(0xcfe4f6, 0x51492f, 0.32);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfff0d2, 1.95);
    sun.position.set(15, 22, 19);
    sun.target.position.set(-1.0, 1.2, 0);
    sun.castShadow = true;
    sun.shadow.mapSize.set(this.quality === 'high' ? 2048 : 1024, this.quality === 'high' ? 2048 : 1024);
    sun.shadow.camera.left = -20;
    sun.shadow.camera.right = 20;
    sun.shadow.camera.top = 20;
    sun.shadow.camera.bottom = -20;
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 85;
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.022;
    sun.shadow.camera.updateProjectionMatrix();
    this.scene.add(sun, sun.target);

    const fill = new THREE.DirectionalLight(0xbdd4e8, 0.55);
    fill.position.set(-14, 6, -10);
    this.scene.add(fill);

    const ambient = new THREE.AmbientLight(0xffffff, 0.03);
    this.scene.add(ambient);

    return sun;
  }

  private buildEnvironment(): void {
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const tex = skyTexture();
    const env = pmrem.fromEquirectangular(tex).texture;
    this.scene.environment = env;
    this.scene.environmentIntensity = 0.5;
    this.envTexture = env;
    pmrem.dispose();
  }

  private assignPickingTags(): void {
    // Tag every registry scene selector found in the built scene, so the
    // searchable directory and 3D picking share one source of truth.
    for (const component of ENGINEERING_COMPONENTS) {
      for (const selector of component.sceneSelectors) {
        const targets: THREE.Object3D[] = [];
        this.scene.traverse((o) => {
          if (o.name === selector) targets.push(o);
        });
        for (const target of targets) {
          target.traverse((n) => {
            if (n.userData.component === undefined) n.userData.component = component.id;
          });
        }
      }
    }
    // Terrain group names that are only part of a parent selector.
    const path = this.terrain.group.getObjectByName('maintenance-path');
    if (path) path.traverse((o) => (o.userData.component ??= 'maintenance-path'));
    const sign = this.terrain.group.getObjectByName('site-sign');
    if (sign) sign.traverse((o) => (o.userData.component ??= 'control-panel'));
  }

  // -------------------------------------------------------- technical layer

  private label(
    text: string,
    position: THREE.Vector3,
    parent: THREE.Object3D,
    className = '',
  ): CSS2DObject {
    const div = document.createElement('div');
    div.className = `world-label ${className}`;
    div.textContent = text;
    const obj = new CSS2DObject(div);
    obj.position.copy(position);
    parent.add(obj);
    this.techLabels.push(obj);
    return obj;
  }

  private readonly labelSizes = new WeakMap<CSS2DObject, { w: number; h: number }>();
  private readonly leaderSvg: SVGSVGElement;
  private readonly leaderPool: Array<{ line: SVGLineElement; dot: SVGCircleElement }> = [];

  /**
   * CSS2D labels are anchored in 3D but keep their screen size, so they pile
   * up on each other when the camera pulls back (the overview in Technical
   * mode is the worst case). Every frame, before the labels are drawn, each
   * label is nudged outwards in screen space to the nearest free spot,
   * staying inside the viewport and clear of the HUD panels.
   */
  private leader(index: number): { line: SVGLineElement; dot: SVGCircleElement } {
    let entry = this.leaderPool[index];
    if (!entry) {
      const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      dot.setAttribute('r', '1.6');
      this.leaderSvg.appendChild(line);
      this.leaderSvg.appendChild(dot);
      entry = { line, dot };
      this.leaderPool[index] = entry;
    }
    return entry;
  }

  private layoutLabels(): void {
    // Labels are visible in technical, dimensions and principle modes. The
    // de-clutter pass has to run in all three; gating it on `technical` alone
    // let the principle and dimension callouts pile up on each other.
    const labelsShown =
      this.mode === 'technical' || this.mode === 'dimensions' || this.mode === 'principle';
    if (!labelsShown) {
      for (const obj of this.techLabels) (obj.element as HTMLElement).style.translate = '';
      this.leaderSvg.style.display = 'none';
      return;
    }
    this.leaderSvg.style.display = '';
    const W = this.labelHost.clientWidth;
    const H = this.labelHost.clientHeight;
    if (W < 10 || H < 10) return;

    interface Box {
      x0: number;
      y0: number;
      x1: number;
      y1: number;
    }
    const overlap = (r: Box, list: Box[], pad: number): number => {
      let area = 0;
      for (const o of list) {
        const ox = Math.min(r.x1 + pad, o.x1) - Math.max(r.x0 - pad, o.x0);
        const oy = Math.min(r.y1 + pad, o.y1) - Math.max(r.y0 - pad, o.y0);
        if (ox > 0 && oy > 0) area += ox * oy;
      }
      return area;
    };

    const hostRect = this.labelHost.getBoundingClientRect();
    const blockers: Box[] = [];
    for (const sel of ['#left-panel', '#right-panel']) {
      const el = document.querySelector<HTMLElement>(sel);
      if (!el) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) continue;
      blockers.push({
        x0: r.left - hostRect.left - 6,
        y0: r.top - hostRect.top - 6,
        x1: r.right - hostRect.left + 6,
        y1: r.bottom - hostRect.top + 6,
      });
    }

    // The painted site sign is part of the story, not a label anchor: reserve
    // its projected screen rectangle so no callout is nudged on top of it.
    const sign = this.scene.getObjectByName('site-sign');
    if (sign) {
      const signBox = new THREE.Box3().setFromObject(sign);
      if (!signBox.isEmpty()) {
        const corners: Array<[number, number]> = [];
        const corner = new THREE.Vector3();
        let behind = false;
        for (const x of [signBox.min.x, signBox.max.x]) {
          for (const y of [signBox.min.y, signBox.max.y]) {
            for (const z of [signBox.min.z, signBox.max.z]) {
              corner.set(x, y, z).project(this.camera);
              if (corner.z < -1 || corner.z > 1) behind = true;
              corners.push([
                (corner.x * 0.5 + 0.5) * W,
                (-corner.y * 0.5 + 0.5) * H,
              ]);
            }
          }
        }
        if (!behind) {
          const xs = corners.map((c) => c[0]);
          const ys = corners.map((c) => c[1]);
          blockers.push({
            x0: Math.min(...xs) - 4,
            y0: Math.min(...ys) - 4,
            x1: Math.max(...xs) + 4,
            y1: Math.max(...ys) + 4,
          });
        }
      }
    }

    const v = new THREE.Vector3();
    const items: Array<{ el: HTMLElement; ax: number; ay: number; w: number; h: number; rank: number }> = [];
    for (const obj of this.techLabels) {
      const el = obj.element as HTMLElement;
      if (el.style.display === 'none') continue;
      obj.updateWorldMatrix(true, false);
      obj.getWorldPosition(v);
      v.project(this.camera);
      if (v.z < -1 || v.z > 1) continue;

      let size = this.labelSizes.get(obj);
      if (!size || size.w < 1) {
        const w = el.offsetWidth;
        const h = el.offsetHeight;
        if (w > 0 && h > 0) {
          size = { w, h };
          this.labelSizes.set(obj, size);
        } else {
          // Not laid out yet (very first frame): fall back to a text estimate.
          size = { w: (el.textContent?.length ?? 8) * 5.9 + 20, h: 20 };
        }
      }
      // Dimension lines are placed first so their text stays next to the line,
      // then the primary component names, then the secondary detail tags.
      const rank = el.classList.contains('dimension') ? 0 : el.classList.contains('dim') ? 2 : 1;
      items.push({
        el,
        ax: (v.x * 0.5 + 0.5) * W,
        ay: (-v.y * 0.5 + 0.5) * H,
        w: size.w,
        h: size.h,
        rank,
      });
    }
    items.sort((a, b) => a.rank - b.rank || a.ay - b.ay);

    // Search rings: stay on the anchor first, then drift outwards. Labels are
    // wide and short, so horizontal steps are wider than vertical ones.
    const offsets: Array<[number, number]> = [[0, 0]];
    const dirs: Array<[number, number]> = [
      [0, -1], [0, 1], [-1, 0], [1, 0],
      [-1, -1], [1, -1], [-1, 1], [1, 1],
      [-1.7, 0], [1.7, 0], [-1.7, -1], [1.7, -1], [-1.7, 1], [1.7, 1],
    ];
    for (const d of [18, 36, 56, 78, 102, 128, 156]) {
      for (const [ux, uy] of dirs) offsets.push([ux * d, uy * d]);
    }

    const placed: Box[] = [];
    const gap = 3;
    let leaders = 0;
    for (const it of items) {
      let chosen: Box | null = null;
      let chosenX = 0;
      let chosenY = 0;
      let bestScore = Infinity;
      for (const [dx, dy] of offsets) {
        const r: Box = {
          x0: it.ax + dx - it.w / 2,
          y0: it.ay + dy - it.h / 2,
          x1: it.ax + dx + it.w / 2,
          y1: it.ay + dy + it.h / 2,
        };
        const out =
          Math.max(0, 4 - r.x0) +
          Math.max(0, r.x1 - (W - 4)) +
          Math.max(0, 4 - r.y0) +
          Math.max(0, r.y1 - (H - 4));
        const score = overlap(r, placed, gap) * 4 + overlap(r, blockers, 0) * 6 + out * 60;
        if (score < bestScore) {
          bestScore = score;
          chosen = r;
          chosenX = dx;
          chosenY = dy;
        }
        if (score === 0) break;
      }
      if (!chosen) continue;
      // Hard-clamp into the viewport: the scoring above only penalises an
      // off-screen placement, so a crowded frame could still push a callout
      // past the edge. A label wider than the viewport keeps its offset.
      const clampAxis = (offset: number, anchor: number, size: number, limit: number): number => {
        const lo = 4 + size / 2 - anchor;
        const hi = limit - 4 - size / 2 - anchor;
        return lo <= hi ? Math.min(Math.max(offset, lo), hi) : offset;
      };
      chosenX = clampAxis(chosenX, it.ax, it.w, W);
      chosenY = clampAxis(chosenY, it.ay, it.h, H);
      chosen = {
        x0: it.ax + chosenX - it.w / 2,
        y0: it.ay + chosenY - it.h / 2,
        x1: it.ax + chosenX + it.w / 2,
        y1: it.ay + chosenY + it.h / 2,
      };
      placed.push(chosen);
      it.el.style.translate = chosenX === 0 && chosenY === 0 ? '' : `${chosenX}px ${chosenY}px`;

      // A nudged label gets a leader back to its 3D anchor. The line stops at
      // the nearest edge of the label box so it never crosses the text.
      if (Math.hypot(chosenX, chosenY) > 5) {
        const cx = it.ax + chosenX;
        const cy = it.ay + chosenY;
        const vx = it.ax - cx;
        const vy = it.ay - cy;
        const tx = Math.abs(vx) > 1e-3 ? it.w / 2 / Math.abs(vx) : Infinity;
        const ty = Math.abs(vy) > 1e-3 ? it.h / 2 / Math.abs(vy) : Infinity;
        const t = Math.min(tx, ty);
        const ex = cx + vx * t;
        const ey = cy + vy * t;
        const isDim = it.el.classList.contains('dimension');
        const { line, dot } = this.leader(leaders++);
        line.setAttribute('x1', it.ax.toFixed(1));
        line.setAttribute('y1', it.ay.toFixed(1));
        line.setAttribute('x2', ex.toFixed(1));
        line.setAttribute('y2', ey.toFixed(1));
        line.setAttribute('stroke', isDim ? 'rgba(69, 194, 212, 0.72)' : 'rgba(178, 196, 210, 0.62)');
        line.style.display = '';
        dot.setAttribute('cx', it.ax.toFixed(1));
        dot.setAttribute('cy', it.ay.toFixed(1));
        dot.setAttribute('fill', isDim ? 'rgba(69, 194, 212, 0.85)' : 'rgba(190, 205, 216, 0.8)');
        dot.style.display = '';
      }
    }
    for (let i = leaders; i < this.leaderPool.length; i++) {
      this.leaderPool[i].line.style.display = 'none';
      this.leaderPool[i].dot.style.display = 'none';
    }
  }

  private buildTechnicalOverlay(): void {
    this.techGroup.name = 'technical-overlay';
    this.dimensionGroup.name = 'dimension-overlay';

    const worldPoint = (u: number, v: number, w: number): THREE.Vector3 => {
      const p = ropeLocalToWorld(u, v, w);
      return engToScene(p.x, p.y, p.z);
    };

    // Power path: cabinet -> motor -> gearbox -> bull-wheel hub.
    const nodes = [
      vec(-12.55, 1.28, 1.12),
      vec(-11.58, 1.24, 0.0),
      vec(-11.0, 1.18, 0.0),
      vec(-11.0, 1.62, 0.0),
    ];
    const lineGeo = new THREE.BufferGeometry().setFromPoints(nodes);
    const lineMat = new THREE.LineBasicMaterial({
      color: 0xf0a63a,
      transparent: true,
      opacity: 0.9,
      depthTest: false,
    });
    const powerLine = new THREE.Line(lineGeo, lineMat);
    powerLine.renderOrder = 5;
    this.techGroup.add(powerLine);
    for (const n of nodes) {
      const dot = new THREE.Mesh(
        new THREE.SphereGeometry(0.028, 10, 8),
        new THREE.MeshBasicMaterial({ color: 0xffc978, depthTest: false }),
      );
      dot.position.copy(n);
      dot.renderOrder = 5;
      this.techGroup.add(dot);
    }

    // Component labels.
    this.label('LOWER TERMINAL', vec(-11, 2.65, 0.1), this.techGroup);
    this.label('DRIVE BULL WHEEL · SPOKED / GROOVED', vec(-11.35, 2.32, 0.55), this.techGroup, 'dim');
    const downA1 = guideWheels.find((w) => w.id === 'D-A1');
    const downA2 = guideWheels.find((w) => w.id === 'D-A2');
    const upA1 = guideWheels.find((w) => w.id === 'U-A1');
    if (downA1) {
      const p = worldPoint(downA1.u, downA1.v, downA1.w + downA1.flangeRadius + 0.12);
      this.label('DOWNHILL GUIDE A1 · ENTRY (OVER)', p, this.techGroup, 'dim');
    }
    if (downA2) {
      const p = worldPoint(downA2.u, downA2.v, downA2.w + downA2.flangeRadius + 0.12);
      this.label('DOWNHILL GUIDE A2 · EXIT (UNDER)', p, this.techGroup, 'dim');
    }
    if (upA1) {
      const p = worldPoint(upA1.u, upA1.v, 0.12);
      this.label('UPHILL SUPPORT ROLLERS (4)', p, this.techGroup, 'dim');
    }
    this.label('INDIVIDUAL GUIDE-WHEEL SUPPORT', vec(-9.63, 2.62, 0.52), this.techGroup, 'dim');
    this.label('MOTOR + GEARBOX', vec(-11.75, 1.55, 0.55), this.techGroup, 'dim');
    const lane = params.ropeway.laneOffset;
    this.label('TRACK ROPE A · FIXED', worldPoint(planeDistance * 0.46, -lane, 0.72), this.techGroup);
    this.label('TRACK ROPE B · FIXED', worldPoint(planeDistance * 0.56, lane, 0.72), this.techGroup);
    this.label('MOVING HAUL ROPE', worldPoint(planeDistance * 0.62, 0, -0.1), this.techGroup);
    this.label('UPPER RETURN WHEEL · PASSIVE / TENSION SIDE', vec(3.9, 4.95, 0.3), this.techGroup, 'dim');
    this.label('UPPER TERMINAL', vec(3.6, 3.45, -1.5), this.techGroup);
    this.label('UPPER ANCHORS A/B', worldPoint(upperSaddleU, 0, 0.55), this.techGroup, 'dim');
    this.label('LOWER ANCHORS A/B', worldPoint(lowerSaddleU, 0, 0.55), this.techGroup, 'dim');
    this.label('BULL-WHEEL CROSS-SECTION · 2.6× MODEL', vec(-13.45, 1.86, 0.1), this.techGroup, 'dim');
    this.label('TERRACED CROPS', vec(2.1, 2.15, -2.2), this.techGroup, 'dim');
    this.label('CARRIER A', vec(0.35, 0.62, 0), this.ropeway.trolley, 'dim');
    this.label('CARRIER B', vec(0.35, 0.62, 0), this.ropeway.trolleyB, 'dim');

    this.techGroup.visible = false;
    this.techGroup.traverse((o) => {
      o.renderOrder = 4;
    });

    // Dimensions.
    const dimMat = new THREE.LineBasicMaterial({
      color: 0x7fd9e6,
      transparent: true,
      opacity: 0.7,
      depthTest: false,
    });
    const addLine = (points: THREE.Vector3[]): void => {
      const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(points), dimMat);
      line.renderOrder = 4;
      this.dimensionGroup.add(line);
    };

    const yLine = -2.7;
    const lowZ = 0.6;
    addLine([vec(-11, lowZ, yLine), vec(3.6, lowZ, yLine)]);
    addLine([vec(-11, lowZ - 0.18, yLine), vec(-11, lowZ + 0.18, yLine)]);
    addLine([vec(3.6, lowZ - 0.18, yLine), vec(3.6, lowZ + 0.18, yLine)]);
    this.label('14.60 m  ·  47.9 ft  wheel-centre span', vec(-3.7, lowZ + 0.28, yLine), this.dimensionGroup, 'dimension');

    const riseX = 3.6;
    addLine([vec(riseX, 1.7, yLine), vec(riseX, 4.15, yLine)]);
    addLine([vec(riseX - 0.18, 1.7, yLine), vec(riseX + 0.18, 1.7, yLine)]);
    addLine([vec(riseX - 0.18, 4.15, yLine), vec(riseX + 0.18, 4.15, yLine)]);
    this.label('2.45 m rise · 9.5° working plane', vec(riseX + 0.8, 2.9, yLine), this.dimensionGroup, 'dimension');

    const mx = 6.9;
    const metrics = mountainMetrics();
    const dimTop = metrics.sampledMaxHeightM;
    addLine([vec(mx, 0.02, -0.4), vec(mx, dimTop, -0.4)]);
    addLine([vec(mx - 0.15, dimTop, -0.4), vec(mx + 0.15, dimTop, -0.4)]);
    this.label(
      `${dimTop.toFixed(2)} m  ·  ${(dimTop / 0.3048).toFixed(1)} ft  mountain height (sampled)`,
      vec(mx + 0.1, dimTop + 0.12, -0.4),
      this.dimensionGroup,
      'dimension',
    );
    this.label(
      `Nominal design height ${metrics.nominalDesignHeightM.toFixed(2)} m · base ${metrics.footprintXM.toFixed(2)} × ${metrics.footprintYM.toFixed(2)} m`,
      vec(mx - 1.4, 0.5, -2.4),
      this.dimensionGroup,
      'dimension',
    );

    addLine([vec(-13.0, 0.02, 1.7), vec(-13.0, 0.9, 1.7)]);
    this.label('0.90 m · 3.0 ft deck', vec(-12.9, 0.62, 1.9), this.dimensionGroup, 'dimension');

    this.dimensionGroup.traverse((o) => {
      o.renderOrder = 4;
    });
    this.dimensionGroup.visible = false;
  }

  // --------------------------------------------------------------- camera

  private readonly followAnchor = new THREE.Vector3();

  /** Current followed point: Carrier A, Carrier B, or the midpoint of both. */
  private followPoint(mode: FollowTarget | null): THREE.Vector3 {
    if (mode === 'trolleyB') return this.followAnchor.copy(this.ropeway.trolleyB.position);
    if (mode === 'both') {
      return this.followAnchor
        .copy(this.ropeway.trolley.position)
        .add(this.ropeway.trolleyB.position)
        .multiplyScalar(0.5);
    }
    return this.followAnchor.copy(this.ropeway.trolley.position);
  }

  private applyPreset(preset: Preset, duration = 900, animate = true): void {
    const target = vec(...preset.target);
    let eye: THREE.Vector3;
    if (preset.follow) {
      const c = this.followPoint(preset.follow).clone();
      const offset = preset.offset ? vec(...preset.offset) : FOLLOW_OFFSETS[preset.follow];
      eye = c.clone().add(offset);
      target.copy(c).add(preset.targetOffset ? vec(...preset.targetOffset) : vec(0, 0.35, 0));
    } else {
      eye = vec(...preset.eye);
    }

    const reduceMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches === true;
    if (!animate || reduceMotion) {
      this.tween = null;
      this.camera.position.copy(eye);
      this.controls.target.copy(target);
      this.controls.update();
      this.followMode = preset.follow ?? null;
      this.lastCarrier.copy(this.followPoint(this.followMode));
      return;
    }

    this.tween = {
      p0: this.camera.position.clone(),
      p1: eye,
      t0: this.controls.target.clone(),
      t1: target,
      start: performance.now(),
      duration,
    };
    this.followMode = preset.follow ?? null;
    this.lastCarrier.copy(this.followPoint(this.followMode));
  }

  setPreset(id: CameraPresetId): void {
    const preset = PRESETS[id] ?? PRESETS.overview;
    this.presetId = preset.id;
    this.applyPreset(preset);
  }

  resetView(): void {
    this.setPreset('overview');
  }

  get currentPreset(): CameraPresetId {
    return this.presetId;
  }

  setOrbitEnabled(on: boolean): void {
    this.controls.enabled = on;
    if (!on) {
      this.tween = null;
    }
  }

  private cancelTween = (): void => {
    this.tween = null;
  };

  private resize = (): void => {
    const el = this.renderer.domElement.parentElement;
    if (!el) return;
    const w = el.clientWidth;
    const h = el.clientHeight;
    if (w === 0 || h === 0) return;
    this.camera.aspect = w / h;
    // The left and right control panels cover the outer thirds of the viewport.
    // Shift the projection centre so the visible centre of the scene sits
    // between them, and widen the field of view slightly on wide windows so the
    // whole span fits in the clear strip.
    const panelGutter = 332;
    const offX = w > 1250 ? Math.min(74, panelGutter * 0.22) : 0;
    if (offX > 0) {
      this.camera.setViewOffset(w, h, offX, 10, w, h);
    } else {
      this.camera.clearViewOffset();
    }
    this.camera.fov = w > 1250 ? 46 : 42;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    this.labelRenderer.setSize(w, h);
    this.renderer.setPixelRatio(
      Math.min(window.devicePixelRatio || 1, this.quality === 'high' ? 1.6 : 1),
    );
  };

  // --------------------------------------------------------------- quality

  setQuality(q: Quality): void {
    this.quality = q;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, q === 'high' ? 1.6 : 1));
    const size = q === 'high' ? 2048 : 1024;
    this.sun.shadow.mapSize.set(size, size);
    if (this.sun.shadow.map) {
      this.sun.shadow.map.dispose();
      this.sun.shadow.map = null;
    }
    this.sun.castShadow = true;
    this.resize();
  }

  toggleQuality(): Quality {
    this.setQuality(this.quality === 'high' ? 'performance' : 'high');
    return this.quality;
  }

  // ------------------------------------------------------------------ mode

  setMode(mode: VisualMode): void {
    this.mode = mode;
    const technical = mode === 'technical';
    const showDims = mode === 'technical' || mode === 'dimensions';
    const showLabels = technical || showDims || mode === 'principle';
    setTechnicalMode(this.mats, technical || mode === 'principle');
    this.techGroup.visible = technical || mode === 'principle';
    this.dimensionGroup.visible = showDims;
    this.ropeway.setTechnical(technical || mode === 'principle');
    const showArrows = technical || mode === 'principle';
    this.ropeway.directionArrow.visible = showArrows;
    this.ropeway.directionArrowB.visible = showArrows;
    for (const label of this.techLabels) {
      label.visible = showLabels;
    }
    if (showArrows) {
      this.ropeway.haulRope.castShadow = false;
      this.ropeway.trackRope.castShadow = false;
      this.ropeway.trackRopeB.castShadow = false;
    }
  }

  // ------------------------------------------------------- selection/highlight

  private highlighted: Array<{ mesh: THREE.Mesh; original: THREE.Material }> = [];
  private highlightId: string | null = null;

  /**
   * Amber emissive tint on the selected component's meshes. Materials are
   * shared across the scene, so each mesh is given a private clone that is
   * disposed again on clear — the original material is never mutated.
   * Accepts one id or several (used by the working-principle steps).
   */
  setHighlight(id: string | string[] | null): void {
    this.clearHighlight();
    if (!id) return;
    const ids = Array.isArray(id) ? id : [id];
    if (!ids.length) return;
    this.highlightId = ids[0] ?? null;
    const targets: THREE.Mesh[] = [];
    this.scene.traverse((o) => {
      if (o instanceof THREE.Mesh && ids.includes(this.componentOf(o) ?? '')) targets.push(o);
    });
    for (const mesh of targets) {
      const original = mesh.material as THREE.Material;
      const clone = original.clone();
      if ('emissive' in clone) {
        (clone as THREE.MeshStandardMaterial).emissive.setHex(0xb9791f);
        if ('emissiveIntensity' in clone) {
          (clone as THREE.MeshStandardMaterial).emissiveIntensity = 0.85;
        }
      }
      this.highlighted.push({ mesh, original });
      mesh.material = clone;
    }
  }

  private clearHighlight(): void {
    for (const { mesh, original } of this.highlighted) {
      const current = mesh.material as THREE.Material;
      current.dispose();
      mesh.material = original;
    }
    this.highlighted = [];
    this.highlightId = null;
  }

  get highlightedComponent(): string | null {
    return this.highlightId;
  }

  /** Hide the mountain occluder so close-up inspection is unobstructed. */
  setIsolate(on: boolean): void {
    this.terrain.mountain.visible = !on;
  }

  get isolated(): boolean {
    return !this.terrain.mountain.visible;
  }

  // ------------------------------------------------------------- explode

  private explodeTargets: Array<{
    obj: THREE.Object3D;
    base: THREE.Vector3;
    dir: THREE.Vector3;
    dist: number;
  }> = [];
  private explodeT = 0;

  private collectExplodeTargets(): void {
    const add = (obj: THREE.Object3D | undefined, dir: THREE.Vector3, dist: number): void => {
      if (!obj) return;
      this.explodeTargets.push({ obj, base: obj.position.clone(), dir, dist });
    };
    const byName = (n: string): THREE.Object3D | undefined => this.scene.getObjectByName(n);

    // Drive train: motor block pulls back, gearbox lifts, guards open up.
    for (const n of ['motor', 'fan-cowl', 'terminal-box']) add(byName(n), vec(-1, 0, 0), 0.5);
    this.scene.traverse((o) => {
      if (o.name === 'motor-fin' && !this.explodeTargets.some((t) => t.obj === o)) {
        this.explodeTargets.push({ obj: o, base: o.position.clone(), dir: vec(-1, 0, 0), dist: 0.5 });
      }
    });
    for (const n of ['gearbox', 'gearbox-cover', 'inspection-cover']) add(byName(n), vec(0, 1, 0), 0.34);
    add(byName('guard-drive'), vec(0, 1, 0), 0.42);
    add(byName('guard-bull'), vec(-1, 0, 0), 0.34);
    add(byName('guard-guides'), vec(0, 1, 0), 0.3);
    add(byName('guard-return'), vec(0, 1, 0), 0.3);
    add(byName('vfd'), vec(0, 1, 0), 0.26);

    // Both carts: wheels lift off their track rope, frame rises, placeholder
    // retention clears, hangers and cargo separate downward. The grip and grip
    // arm are re-posed every frame by the ropeway to stay on the rope, so they
    // are not explode targets.
    for (const cart of [this.ropeway.trolley, this.ropeway.trolleyB]) {
      cart.traverse((o) => {
        const n = o.name;
        if (n === 'bogie-side-plate' || n === 'bogie-frame-flange') add(o, vec(0, 1, 0), 0.18);
        else if (n === 'main-frame-side-beam' || n === 'main-frame-connecting-plate') {
          add(o, vec(0, 1, 0), 0.12);
        } else if (n === 'suspension-arm') add(o, vec(0, 1, 0), 0.06);
      });
    }
    // Wheel assemblies: rim lifts axially, flange rings and spokes spread,
    // hub and shaft separate; each individual support's beam, posts and base
    // plates lift clear of the deck.
    const wheelParts = (wheel: THREE.Object3D): void => {
      wheel.traverse((o) => {
        const n = o.name;
        if (!n) return;
        if (/-rim$/.test(n)) add(o, vec(0, 1, 0), 0.16);
        else if (/-flange-(near|far)$/.test(n)) add(o, vec(0, n.endsWith('near') ? 1 : -1, 0), 0.14);
        else if (/-spoke$/.test(n)) add(o, vec(0, 1, 0), 0.07);
        else if (/-hub$/.test(n) || /-hub-(barrel|boss)$/.test(n)) add(o, vec(0, -1, 0), 0.12);
        else if (/-shaft$/.test(n)) add(o, vec(0, -1, 0), 0.18);
      });
    };
    wheelParts(this.ropeway.bull);
    wheelParts(this.ropeway.returnWheel);
    for (const rig of this.ropeway.guideRigs) wheelParts(rig.wheel);
    for (const support of [this.ropeway.bullSupport, this.ropeway.returnSupport]) {
      support.traverse((o) => {
        const n = o.name;
        if (!n) return;
        if (/-yoke-beam$/.test(n)) add(o, vec(0, 1, 0), 0.2);
        else if (/-yoke-post$/.test(n)) add(o, vec(0, 0, n.includes('-post-b') ? 1 : -1), 0.14);
        else if (/base-plate$/.test(n)) add(o, vec(0, -1, 0), 0.1);
      });
    }
    for (const rig of this.ropeway.guideRigs) {
      rig.support.traverse((o) => {
        const n = o.name;
        if (!n) return;
        if (/-yoke-beam$/.test(n)) add(o, vec(0, 1, 0), 0.12);
        else if (/-yoke-post$/.test(n)) add(o, vec(0, 0, n.includes('-post-b') ? 1 : -1), 0.08);
        else if (/base-plate$/.test(n)) add(o, vec(0, -1, 0), 0.06);
      });
    }
    add(this.ropeway.hanger, vec(0, -1, 0), 0.3);
    add(this.ropeway.cargo, vec(0, -1, 0), 0.34);
    add(this.ropeway.hangerB, vec(0, -1, 0), 0.3);
    add(this.ropeway.cargoB, vec(0, -1, 0), 0.34);
  }

  /** 0 = assembled (exact original positions), 1 = fully exploded. */
  setExplode(t: number): void {
    const clamped = Math.max(0, Math.min(1, t));
    if (this.explodeTargets.length === 0 && clamped > 0) this.collectExplodeTargets();
    this.explodeT = clamped;
    for (const entry of this.explodeTargets) {
      entry.obj.position
        .copy(entry.base)
        .addScaledVector(entry.dir, entry.dist * clamped);
    }
  }

  get explode(): number {
    return this.explodeT;
  }

  // --------------------------------------------------------------- picking

  private pointerDownAt = { x: 0, y: 0, time: 0 };

  private onPointerDown = (e: PointerEvent): void => {
    this.pointerDownAt = { x: e.clientX, y: e.clientY, time: performance.now() };
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (e.buttons !== 0) return;
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.set(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1,
    );
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hit = this.raycaster.intersectObjects(this.scene.children, true)[0];
    this.renderer.domElement.style.cursor =
      hit && this.componentOf(hit.object) ? 'pointer' : 'grab';
  };

  private onPointerUp = (e: PointerEvent): void => {
    const moved = Math.hypot(e.clientX - this.pointerDownAt.x, e.clientY - this.pointerDownAt.y);
    if (moved > 5 || performance.now() - this.pointerDownAt.time > 450) return;
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.set(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1,
    );
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.scene.children, true);
    for (const hit of hits) {
      const id = this.componentOf(hit.object);
      if (id) {
        this.onSelect?.(id);
        return;
      }
    }
    this.onSelect?.(null);
  };

  private componentOf(obj: THREE.Object3D): string | null {
    let o: THREE.Object3D | null = obj;
    while (o) {
      const c = o.userData.component;
      if (typeof c === 'string') return c;
      o = o.parent;
    }
    return null;
  }

  /** Focus a component by id, using its preset. */
  focusComponent(id: string, preset: CameraPresetId): void {
    if (id === 'mountain') {
      this.setPreset('mountain');
    } else {
      this.setPreset(preset);
    }
  }

  // ------------------------------------------------------------------ loop

  start(): void {
    if (this.running) return;
    this.running = true;
    this.lastTime = performance.now();
    this.renderer.setAnimationLoop(this.tick);
  }

  stop(): void {
    this.running = false;
    this.renderer.setAnimationLoop(null);
  }

  private tick = (): void => {
    const now = performance.now();
    const dt = Math.min((now - this.lastTime) / 1000, params.sim.maxFrameDelta);
    this.lastTime = now;
    this.sim.update(dt);
    this.ropeway.update(this.sim.state);

    if (this.tween) {
      const t = Math.min(1, (now - this.tween.start) / this.tween.duration);
      const e = smootherstep(t);
      this.camera.position.lerpVectors(this.tween.p0, this.tween.p1, e);
      this.controls.target.lerpVectors(this.tween.t0, this.tween.t1, e);
      if (t >= 1) this.tween = null;
    } else if (this.followMode) {
      const carrier = this.followPoint(this.followMode).clone();
      const delta = carrier.clone().sub(this.lastCarrier);
      this.camera.position.add(delta);
      this.controls.target.add(delta);
      this.lastCarrier.copy(carrier);
    }

    this.controls.update();

    const terrainY = surfaceHeight(this.camera.position.x, -this.camera.position.z);
    if (terrainY > 0.05 && this.camera.position.y < terrainY + 0.55) {
      this.camera.position.y = terrainY + 0.55;
    }

    this.renderer.render(this.scene, this.camera);
    this.layoutLabels();
    this.labelRenderer.render(this.scene, this.camera);

    if (this.onFrame && now - this.lastHudUpdate > 66) {
      this.lastHudUpdate = now;
      this.onFrame(this.sim.state);
    }
  };

  dispose(): void {
    this.stop();
    this.resizeObserver.disconnect();
    window.removeEventListener('resize', this.resize);
    this.clearHighlight();
    this.controls.dispose();
    this.terrain.dispose();
    this.ropeway.dispose();
    // Sky dome, lights and anything else added straight to the scene.
    disposeTree(this.scene);
    if (this.sun.shadow.map) {
      this.sun.shadow.map.dispose();
      this.sun.shadow.map = null;
    }
    this.scene.environment = null;
    this.envTexture?.dispose();
    this.leaderPool.length = 0;
    this.techLabels.length = 0;
    this.renderer.dispose();
    this.labelHost.replaceChildren();
    this.renderer.domElement.remove();
  }

  // Convenience used by the HUD.
  get container(): HTMLElement {
    return this.renderer.domElement.parentElement as HTMLElement;
  }

  /** QA hook: prove the shadow map actually exists at runtime. */
  get shadowDiagnostics(): string {
    const m = this.sun.shadow.map;
    return `${m ? `${m.width}x${m.height}` : 'none'} / cam ${this.sun.shadow.camera.left}..${this.sun.shadow.camera.right}`;
  }

  /** QA hook: free-camera placement for verification screenshots. */
  setPose(eye: [number, number, number], target: [number, number, number]): void {
    this.followMode = null;
    this.controls.target.set(target[0], target[1], target[2]);
    this.camera.position.set(eye[0], eye[1], eye[2]);
    this.controls.update();
  }
}