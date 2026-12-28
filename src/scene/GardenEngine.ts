import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { Mage3DRig, buildMage3D } from './mage3D';
import {
  createBarkPBR,
  createBlossomSprigTexture,
  createMeadowPBR,
  createStonePBR,
  createWaterNormalMap,
} from './pbrTextures';
import {
  WATER_LEVEL,
  createMagicCircleTexture,
  createPetalTexture,
  createSoftGlowTexture,
  groundHeightAt,
} from './proceduralAssets';
import {
  SakuraTreeRecord,
  buildRealisticSakuraTree,
  createBarkMaterial,
  createBlossomSSSMaterial,
  createCurvedGrassBladeGeo,
  createRealisticGrassMaterial,
} from './realisticNature';
import {
  PixelArtGradeShader,
  SUN_DIRECTION,
  createGodRayMaterial,
  createMagicCircleMaterial,
  createShockwaveMaterial,
  createSpellBeamMaterial,
  createSunsetSkyMaterial,
} from './shaders';
import { PlaybackPhase, SceneSnapshot, TIMELINE_DURATION } from './types';

interface GardenEngineOptions {
  container: HTMLElement;
  reducedMotion: boolean;
  onSnapshot: (snapshot: SceneSnapshot) => void;
  onContextLost?: () => void;
}

const _vec3 = new THREE.Vector3();
const _target = new THREE.Vector3();
const _pos = new THREE.Vector3();
const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

function easeOutBack(t: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function detectSoftwareWebGL(): boolean {
  const gl = document.createElement('canvas').getContext('webgl2');
  if (!gl) return true;
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
  const gpu = String(gl.getParameter(param));
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
}

interface FlowerInstance {
  x: number;
  y: number;
  z: number;
  dist: number;
  scale: number;
  rotY: number;
  tiltX: number;
  tiltZ: number;
  currentScale: number;
}

interface PetalData {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  vrx: number;
  vry: number;
  vrz: number;
  scale: number;
  phase: number;
}

// Hand-placed amphitheater of realistic sakura trees leaving clear sunset horizon & pond sightline
const TREE_SPOTS: { x: number; z: number; scale: number }[] = [
  { x: -7.8, z: -2.2, scale: 1.18 },
  { x: 8.0, z: -2.8, scale: 1.24 },
  { x: -11.4, z: 4.0, scale: 1.12 },
  { x: 11.8, z: 3.6, scale: 1.18 },
  { x: -7.2, z: -10.5, scale: 1.32 },
  { x: 7.6, z: -11.0, scale: 1.36 },
  { x: -15.2, z: -5.8, scale: 1.44 },
  { x: 15.5, z: -5.2, scale: 1.4 },
  { x: -14.8, z: 9.8, scale: 1.22 },
  { x: 15.2, z: 9.5, scale: 1.26 },
  { x: -13.0, z: -16.8, scale: 1.54 },
  { x: 13.4, z: -17.2, scale: 1.5 },
  { x: -19.5, z: 1.6, scale: 1.36 },
  { x: 19.8, z: 1.2, scale: 1.38 },
  { x: -20.2, z: -12.0, scale: 1.58 },
  { x: 20.6, z: -12.4, scale: 1.54 },
  { x: -17.5, z: 15.2, scale: 1.2 },
  { x: 17.8, z: 14.8, scale: 1.24 },
  { x: -12.6, z: 18.8, scale: 1.16 },
  { x: 12.8, z: 19.0, scale: 1.18 },
  { x: -25.5, z: -4.4, scale: 1.72 },
  { x: 25.8, z: -4.0, scale: 1.75 },
  { x: -26.8, z: -18.5, scale: 1.88 },
  { x: 27.2, z: -19.0, scale: 1.84 },
  { x: -23.5, z: 10.6, scale: 1.5 },
  { x: 23.8, z: 10.2, scale: 1.48 },
  { x: -16.5, z: -25.5, scale: 1.76 },
  { x: 16.8, z: -26.2, scale: 1.8 },
  { x: -10.2, z: -28.8, scale: 1.65 },
  { x: 10.5, z: -29.0, scale: 1.6 },
];

export class GardenEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer | null = null;
  private gradePass: ShaderPass | null = null;
  private bloomPass: UnrealBloomPass | null = null;

  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private reducedMotion: boolean;
  private onSnapshot: (snapshot: SceneSnapshot) => void;
  private onContextLost?: () => void;

  private frameId = 0;
  private disposed = false;
  private clock = new THREE.Clock();
  private ambientTime = 0;
  private elapsed = 0;
  private playing = false;
  private complete = false;
  private lastSnapshotEmit = 0;

  private camPosCurve: THREE.CatmullRomCurve3;
  private camLookCurve: THREE.CatmullRomCurve3;
  private pointer = new THREE.Vector2(0, 0);
  private dampedPointer = new THREE.Vector2(0, 0);

  private skyMat!: THREE.ShaderMaterial;
  private magicCircleMat!: THREE.ShaderMaterial;
  private magicCircleOuterMat!: THREE.ShaderMaterial;
  private shockwaveMat!: THREE.ShaderMaterial;
  private spellBeamMat!: THREE.ShaderMaterial;
  private godRayMats: THREE.ShaderMaterial[] = [];
  private waterNormalMap!: THREE.DataTexture;

  private mageRig!: Mage3DRig;
  private mageShadowPlane!: THREE.Mesh;
  private gemSprite!: THREE.Sprite;
  private gemHaloSprite!: THREE.Sprite;
  private gemLight!: THREE.PointLight;
  private circleMesh!: THREE.Mesh;
  private circleOuterMesh!: THREE.Mesh;
  private shockwaveMesh!: THREE.Mesh;
  private spellBeamMesh!: THREE.Mesh;
  private spiralRings: THREE.Mesh[] = [];
  private lanternGlowMats: THREE.MeshBasicMaterial[] = [];

  private trees: SakuraTreeRecord[] = [];
  private grassUniforms!: { uTime: { value: number }; uSunDir: { value: THREE.Vector3 } };
  private flowerMesh!: THREE.InstancedMesh;
  private flowerCenterMesh!: THREE.InstancedMesh;
  private flowers: FlowerInstance[] = [];
  private petalMesh!: THREE.InstancedMesh;
  private petals: PetalData[] = [];
  private motePoints!: THREE.Points;
  private moteBasePositions!: Float32Array;
  private motePhases!: Float32Array;

  private disposables: { dispose: () => void }[] = [];
  private resizeObserver: ResizeObserver;

  constructor(options: GardenEngineOptions) {
    this.container = options.container;
    this.reducedMotion = options.reducedMotion;
    this.onSnapshot = options.onSnapshot;
    this.onContextLost = options.onContextLost;

    this.isSoftwareGl = detectSoftwareWebGL();

    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    const pixelTarget = this.computePixelBufferSize(width, height);

    // Crisp authentic HD-2D pixel-art buffer (antialias strictly off, nearest-neighbor upscaling)
    this.renderer = new THREE.WebGLRenderer({
      antialias: false,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.78;
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(pixelTarget.width, pixelTarget.height, false);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const canvas = this.renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.imageRendering = 'pixelated';
    this.container.appendChild(canvas);

    canvas.addEventListener('webglcontextlost', this.handleContextLost, false);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#211430');
    this.scene.fog = new THREE.FogExp2('#9E5B58', 0.0102);

    this.camera = new THREE.PerspectiveCamera(48, width / height, 0.2, 260);

    // Sweeping theatrical camera spline showcasing the full 3D mage, mirror pond, trees & sky
    this.camPosCurve = new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(0.75, 2.75, 9.8),   // 0.00: Heroic opening with mirror pond foreground
        new THREE.Vector3(-2.3, 3.45, 5.4),   // 0.14: Act I push-in left orbiting 3D twin-tails
        new THREE.Vector3(1.5, 4.1, 4.7),     // 0.24: Act I close on face & ruby staff orb
        new THREE.Vector3(6.8, 5.4, 6.2),     // 0.36: Act II sweeping 3D side orbit
        new THREE.Vector3(-5.6, 6.2, 10.6),   // 0.48: Act II backlit sun arc over pond
        new THREE.Vector3(7.2, 9.2, 16.8),    // 0.65: Act III chasing shockwave bloom
        new THREE.Vector3(2.8, 11.4, 23.6),   // 0.82: Act III valley canopy reveal
        new THREE.Vector3(0.0, 9.8, 30.2),    // 1.00: Act IV grand sunset mirror-pond panorama
      ],
      false,
      'centripetal',
    );

    this.camLookCurve = new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(0.0, 2.95, 0.0),
        new THREE.Vector3(0.25, 3.45, 0.0),
        new THREE.Vector3(0.42, 3.85, 0.0),
        new THREE.Vector3(0.0, 2.95, 0.0),
        new THREE.Vector3(0.0, 2.45, 1.2),
        new THREE.Vector3(0.0, 2.9, -1.0),
        new THREE.Vector3(0.0, 3.4, -2.5),
        new THREE.Vector3(0.0, 4.1, -2.5),
      ],
      false,
      'centripetal',
    );

    this.buildSkyHDRIAndLighting();
    this.buildTerrainAndDais();
    this.buildMirrorPond();
    this.buildGodRays();
    this.buildMageAndSpellRig();
    this.buildRealisticGrass();
    this.buildSakuraTrees();
    this.buildWildflowers();
    this.buildLanterns();
    this.buildPetalSystem();
    this.buildSpellMotes();
    this.setupPostProcessing(pixelTarget.width, pixelTarget.height);

    if (this.reducedMotion) {
      this.jumpToComplete();
    } else {
      this.applyCameraForTimeline(0, 0);
    }

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    window.addEventListener('pointermove', this.handlePointerMove, { passive: true });
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);

    this.emitSnapshot(true);
    this.clock.start();
    this.tick();
  }

  public startSequence(): void {
    this.elapsed = 0;
    this.playing = true;
    this.complete = false;
    this.resetBloomState();
    this.emitSnapshot(true);
  }

  public replay(): void {
    this.startSequence();
  }

  public jumpToComplete(): void {
    this.elapsed = TIMELINE_DURATION;
    this.playing = false;
    this.complete = true;
    this.trees.forEach((t) => {
      t.bloomProgress = 1;
      t.group.scale.setScalar(t.targetScale);
    });
    this.flowers.forEach((f) => {
      f.currentScale = f.scale;
    });
    this.applyCameraForTimeline(TIMELINE_DURATION, 0);
    this.emitSnapshot(true);
  }

  private resetBloomState(): void {
    this.trees.forEach((t) => {
      t.bloomProgress = 0;
      t.group.scale.setScalar(0.001);
    });
    this.flowers.forEach((f) => {
      f.currentScale = 0.001;
    });
    this.updateFlowerMatrices();
  }

  /**
   * 5 & 6: Bake our rich golden-hour sunset sky dome directly into PMREM scene.environment
   * so all metallic gold trims, ruby crystal, water, and dew sheen reflect genuine evening light!
   */
  private buildSkyHDRIAndLighting(): void {
    const skyGeo = new THREE.SphereGeometry(185, 56, 32);
    this.skyMat = createSunsetSkyMaterial();
    const skyMesh = new THREE.Mesh(skyGeo, this.skyMat);
    this.scene.add(skyMesh);
    this.disposables.push(skyGeo, this.skyMat);

    // Bake HDRI evening environment map from sky shader
    const envScene = new THREE.Scene();
    const envSky = new THREE.Mesh(new THREE.SphereGeometry(40, 32, 16), this.skyMat);
    envScene.add(envSky);
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    pmrem.compileEquirectangularShader();
    const envRT = pmrem.fromScene(envScene, 0.025);
    this.scene.environment = envRT.texture;
    envSky.geometry.dispose();
    pmrem.dispose();
    this.disposables.push(envRT);

    // Quiet twilight lavender sky vs warm muted olive bounce
    const hemi = new THREE.HemisphereLight('#B47BA8', '#4A3B2B', 0.62);
    hemi.position.set(0, 48, 0);
    this.scene.add(hemi);

    // Sculpted 3/4 golden-hour sun key casting soft diagonal shadows across the hills & pond bank
    const sunKey = new THREE.DirectionalLight('#F2AB68', 1.75);
    sunKey.position.copy(SUN_DIRECTION).multiplyScalar(62);
    sunKey.castShadow = !this.isSoftwareGl;
    sunKey.shadow.mapSize.set(2048, 2048);
    sunKey.shadow.camera.near = 10;
    sunKey.shadow.camera.far = 148;
    const d = 38;
    sunKey.shadow.camera.left = -d;
    sunKey.shadow.camera.right = d;
    sunKey.shadow.camera.top = d;
    sunKey.shadow.camera.bottom = -d;
    sunKey.shadow.bias = -0.00045;
    sunKey.shadow.normalBias = 0.032;
    sunKey.shadow.radius = 4.2;
    this.scene.add(sunKey);
    this.scene.add(sunKey.target);

    // Soft warm peach front bounce keeping the voxel mage's face & outfit legible without glare
    const faceFill = new THREE.DirectionalLight('#F2BC98', 0.68);
    faceFill.position.set(14, 12, 22);
    this.scene.add(faceFill);

    // Subtle sunset-pink rim light separating the silver-lavender twin-tails & canopies
    const rimBounce = new THREE.DirectionalLight('#DC7AA4', 0.34);
    rimBounce.position.set(-18, 6, 12);
    this.scene.add(rimBounce);

    // Warm crimson-gold spell light bound to the staff ruby orb
    this.gemLight = new THREE.PointLight('#F08462', 0.66, 32, 1.45);
    this.scene.add(this.gemLight);
  }

  /**
   * 1–4: Procedural noise albedo + tangent-space normal map + dew roughness map + baked Ambient Occlusion
   * beneath every cherry blossom tree, lantern, dais, and valley hollow.
   */
  private buildTerrainAndDais(): void {
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const meadowPBR = createMeadowPBR(maxAniso);
    const stonePBR = createStonePBR(maxAniso);
    this.disposables.push(meadowPBR, stonePBR);

    const size = 150;
    const segs = 136;
    const geo = new THREE.PlaneGeometry(size, size, segs, segs);
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(pos.count * 3);
    const lowCol = new THREE.Color('#566338');
    const midCol = new THREE.Color('#76874B');
    const crestCol = new THREE.Color('#9A9E5C');
    const wetBank = new THREE.Color('#5C4440');

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const y = groundHeightAt(x, z);
      pos.setY(i, y);

      const hMix = THREE.MathUtils.clamp((y + 0.1) / 3.8, 0, 1);
      _color.copy(lowCol).lerp(midCol, smoothstep(0.0, 0.45, hMix));
      _color.lerp(crestCol, smoothstep(0.45, 1.0, hMix));

      // Warm damp shoreline framing the mirror pond bank
      const shoreDist = y - WATER_LEVEL;
      if (shoreDist < 0.35) {
        _color.lerp(wetBank, smoothstep(0.35, -0.1, shoreDist) * 0.6);
      }

      // Soft colored radial Ambient Occlusion darkening under every cherry blossom tree trunk
      let ao = 1.0;
      for (let t = 0; t < TREE_SPOTS.length; t++) {
        const sp = TREE_SPOTS[t];
        const d2 = (x - sp.x) * (x - sp.x) + (z - sp.z) * (z - sp.z);
        const rad = 2.8 * sp.scale;
        if (d2 < rad * rad) {
          const factor = Math.sqrt(d2) / rad;
          ao = Math.min(ao, THREE.MathUtils.lerp(0.6, 1.0, factor * factor));
        }
      }
      const daisR = Math.hypot(x, z);
      if (daisR > 1.8 && daisR < 4.2) {
        ao = Math.min(ao, THREE.MathUtils.lerp(0.68, 1.0, (daisR - 1.8) / 2.4));
      }
      _color.multiplyScalar(ao);

      colors[i * 3] = _color.r;
      colors[i * 3 + 1] = _color.g;
      colors[i * 3 + 2] = _color.b;
    }

    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();

    const terrainMat = new THREE.MeshStandardMaterial({
      map: meadowPBR.map,
      normalMap: meadowPBR.normalMap,
      normalScale: new THREE.Vector2(0.5, 0.5),
      roughnessMap: meadowPBR.roughnessMap,
      roughness: 1.0,
      metalness: 0.0,
      vertexColors: true,
    });
    const ground = new THREE.Mesh(geo, terrainMat);
    ground.receiveShadow = true;
    this.scene.add(ground);
    this.disposables.push(geo, terrainMat);

    // Carved circular mossy stone dais beneath the 3D elf mage
    const centerY = groundHeightAt(0, 0);
    const daisMat = new THREE.MeshStandardMaterial({
      map: stonePBR.map,
      normalMap: stonePBR.normalMap,
      normalScale: new THREE.Vector2(0.6, 0.6),
      roughnessMap: stonePBR.roughnessMap,
      roughness: 1.0,
      metalness: 0.05,
    });

    const step1 = new THREE.Mesh(new THREE.CylinderGeometry(2.55, 2.8, 0.28, 32), daisMat);
    step1.position.set(0, centerY - 0.06, 0);
    step1.receiveShadow = true;
    step1.castShadow = !this.isSoftwareGl;
    this.scene.add(step1);

    const step2 = new THREE.Mesh(new THREE.CylinderGeometry(1.95, 2.15, 0.16, 32), daisMat);
    step2.position.set(0, centerY + 0.08, 0);
    step2.receiveShadow = true;
    step2.castShadow = !this.isSoftwareGl;
    this.scene.add(step2);

    this.disposables.push(daisMat, step1.geometry, step2.geometry);

    // Distant mountain ridge ring fading into sunset mist
    const ridgeGeo = new THREE.CylinderGeometry(94, 112, 24, 64, 1, true);
    const rPos = ridgeGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < rPos.count; i++) {
      const y = rPos.getY(i);
      if (y > 0) {
        const ang = Math.atan2(rPos.getZ(i), rPos.getX(i));
        const peak =
          Math.sin(ang * 5 + 0.6) * 5.6 +
          Math.cos(ang * 11 - 0.3) * 3.2 +
          Math.sin(ang * 19 + 1.2) * 1.5;
        const sunAng = Math.atan2(SUN_DIRECTION.z, SUN_DIRECTION.x);
        const sunGap = 1 - Math.exp(-Math.pow(Math.sin((ang - sunAng) * 0.5) * 3.0, 2));
        rPos.setY(i, Math.max(-2, (6.5 + peak) * (0.32 + 0.68 * sunGap)));
      } else {
        rPos.setY(i, -6);
      }
    }
    ridgeGeo.computeVertexNormals();
    const ridgeMat = new THREE.MeshStandardMaterial({
      color: '#7B4A68',
      roughness: 1.0,
      metalness: 0.0,
      side: THREE.BackSide,
    });
    const ridge = new THREE.Mesh(ridgeGeo, ridgeMat);
    this.scene.add(ridge);
    this.disposables.push(ridgeGeo, ridgeMat);
  }

  /**
   * 7: Real-time Planar Mirror Reflection Pond right in front of the mage's dais
   * reflecting the blazing sunset sky, sakura trees, floating petals & 3D mage!
   */
  private buildMirrorPond(): void {
    const pondGeo = new THREE.CircleGeometry(10.8, 48);
    pondGeo.scale(1.0, 0.5, 1.0);
    this.waterNormalMap = createWaterNormalMap(this.renderer.capabilities.getMaxAnisotropy());
    this.disposables.push(pondGeo, this.waterNormalMap);

    if (!this.isSoftwareGl) {
      const mirror = new Reflector(pondGeo, {
        clipBias: 0.004,
        textureWidth: 320,
        textureHeight: 180,
        color: 0xc8a2b2,
      });
      mirror.rotation.x = -Math.PI / 2;
      mirror.position.set(0, WATER_LEVEL, 8.6);
      this.scene.add(mirror);
    }

    // Translucent rippled glass-water glaze catching golden sunset sky reflections
    const glazeMat = new THREE.MeshPhysicalMaterial({
      color: this.isSoftwareGl ? '#b07a8a' : '#e0b8c6',
      normalMap: this.waterNormalMap,
      normalScale: new THREE.Vector2(0.18, 0.18),
      roughness: 0.1,
      metalness: this.isSoftwareGl ? 0.5 : 0.12,
      transparent: true,
      opacity: this.isSoftwareGl ? 0.9 : 0.28,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      envMapIntensity: 1.25,
    });
    const glaze = new THREE.Mesh(pondGeo, glazeMat);
    glaze.rotation.x = -Math.PI / 2;
    glaze.position.set(0, WATER_LEVEL + 0.015, 8.6);
    glaze.receiveShadow = true;
    this.scene.add(glaze);
    this.disposables.push(glazeMat);
  }

  /** 10: Volumetric golden-hour sunbeam light shafts */
  private buildGodRays(): void {
    const rayGeo = new THREE.PlaneGeometry(14, 48);
    for (let i = 0; i < 6; i++) {
      const mat = createGodRayMaterial();
      const ray = new THREE.Mesh(rayGeo, mat);
      const offsetX = -19 + i * 7.6;
      ray.position.set(offsetX, 14, -20 + Math.abs(offsetX) * 0.25);
      ray.rotation.z = -0.34 + i * 0.03;
      ray.rotation.y = 0.24;
      ray.renderOrder = 2;
      this.scene.add(ray);
      this.godRayMats.push(mat);
      this.disposables.push(mat);
    }
    this.disposables.push(rayGeo);
  }

  private buildMageAndSpellRig(): void {
    const daisTopY = groundHeightAt(0, 0) + 0.16;
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();

    // True full 3D articulated elf mage standing flush on the carved stone dais
    this.mageRig = buildMage3D(maxAniso, !this.isSoftwareGl);
    this.mageRig.root.position.set(0, daisTopY, 0);
    this.mageRig.root.scale.setScalar(1.06);
    this.scene.add(this.mageRig.root);

    // Soft radial contact shadow grounded beneath her boots
    const shadowTex = createSoftGlowTexture(
      'rgba(22, 10, 26, 0.72)',
      'rgba(22, 10, 26, 0.34)',
      'rgba(22, 10, 26, 0)',
    );
    const contactGeo = new THREE.PlaneGeometry(2.6, 2.2);
    contactGeo.rotateX(-Math.PI / 2);
    const contactMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.72,
    });
    this.mageShadowPlane = new THREE.Mesh(contactGeo, contactMat);
    this.mageShadowPlane.position.set(0, daisTopY + 0.015, 0);
    this.scene.add(this.mageShadowPlane);

    // Luminous ruby flare sprite locked directly to her 3D staff orb
    const gemTex = createSoftGlowTexture(
      'rgba(255, 250, 232, 1)',
      'rgba(255, 86, 98, 0.85)',
      'rgba(255, 80, 120, 0)',
    );
    const haloTex = createSoftGlowTexture(
      'rgba(255, 232, 180, 0.92)',
      'rgba(255, 145, 175, 0.42)',
      'rgba(255, 145, 175, 0)',
    );
    this.gemSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: gemTex,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        opacity: 0.5,
      }),
    );
    this.gemSprite.scale.set(0.62, 0.62, 1);

    this.gemHaloSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: haloTex,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        opacity: 0.22,
      }),
    );
    this.gemHaloSprite.scale.set(2.2, 2.2, 1);

    this.mageRig.gemAnchor.add(this.gemSprite);
    this.mageRig.gemAnchor.add(this.gemHaloSprite);

    // Intricate glowing magic circles on the stone dais & hillside
    const circleTex = createMagicCircleTexture();
    const innerGeo = new THREE.PlaneGeometry(10.8, 10.8);
    innerGeo.rotateX(-Math.PI / 2);
    this.magicCircleMat = createMagicCircleMaterial(circleTex);
    this.magicCircleMat.polygonOffset = true;
    this.magicCircleMat.polygonOffsetFactor = -1;
    this.circleMesh = new THREE.Mesh(innerGeo, this.magicCircleMat);
    this.circleMesh.position.set(0, daisTopY + 0.04, 0);
    this.circleMesh.renderOrder = 3;
    this.scene.add(this.circleMesh);

    const outerGeo = new THREE.PlaneGeometry(25, 25);
    outerGeo.rotateX(-Math.PI / 2);
    this.magicCircleOuterMat = createMagicCircleMaterial(circleTex);
    this.magicCircleOuterMat.uniforms.uColorA.value.set('#FFC19E');
    this.magicCircleOuterMat.uniforms.uColorB.value.set('#F472B6');
    this.circleOuterMesh = new THREE.Mesh(outerGeo, this.magicCircleOuterMat);
    this.circleOuterMesh.position.set(0, daisTopY + 0.02, 0);
    this.circleOuterMesh.renderOrder = 2;
    this.scene.add(this.circleOuterMesh);

    const waveGeo = new THREE.PlaneGeometry(2, 2);
    waveGeo.rotateX(-Math.PI / 2);
    this.shockwaveMat = createShockwaveMaterial();
    this.shockwaveMesh = new THREE.Mesh(waveGeo, this.shockwaveMat);
    this.shockwaveMesh.position.set(0, daisTopY + 0.22, 0);
    this.shockwaveMesh.renderOrder = 4;
    this.scene.add(this.shockwaveMesh);

    const beamGeo = new THREE.CylinderGeometry(1.15, 2.35, 38, 32, 1, true);
    this.spellBeamMat = createSpellBeamMaterial();
    this.spellBeamMesh = new THREE.Mesh(beamGeo, this.spellBeamMat);
    this.spellBeamMesh.position.set(0, daisTopY + 19, 0);
    this.spellBeamMesh.renderOrder = 4;
    this.scene.add(this.spellBeamMesh);

    const ringGeo = new THREE.TorusGeometry(2.1, 0.032, 8, 64);
    for (let i = 0; i < 3; i++) {
      const rMat = new THREE.MeshBasicMaterial({
        color: i === 1 ? '#FFB0D0' : '#FFD886',
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const ring = new THREE.Mesh(ringGeo, rMat);
      ring.position.set(0, daisTopY + 1.4 + i * 0.9, 0);
      ring.rotation.x = Math.PI / 2 + (i - 1) * 0.24;
      ring.rotation.y = i * 0.8;
      this.scene.add(ring);
      this.spiralRings.push(ring);
      this.disposables.push(rMat);
    }

    this.disposables.push(
      shadowTex,
      contactGeo,
      contactMat,
      gemTex,
      haloTex,
      circleTex,
      innerGeo,
      outerGeo,
      waveGeo,
      beamGeo,
      ringGeo,
      this.magicCircleMat,
      this.magicCircleOuterMat,
      this.shockwaveMat,
      this.spellBeamMat,
    );
  }

  /**
   * 8: 7,200 curved tapered instanced grass blades with root ambient occlusion,
   * traveling golden-hour wind wave gusts, and backlit Subsurface Scattering!
   */
  private buildRealisticGrass(): void {
    const bladeGeo = createCurvedGrassBladeGeo();
    const { material, uniforms } = createRealisticGrassMaterial();
    this.grassUniforms = uniforms;

    const maxCount = 7200;
    const mesh = new THREE.InstancedMesh(bladeGeo, material, maxCount);

    const tints = [
      new THREE.Color('#4E662E'),
      new THREE.Color('#5F7836'),
      new THREE.Color('#738C40'),
      new THREE.Color('#8A964A'),
      new THREE.Color('#5A7334'),
    ];

    let placed = 0;
    for (let i = 0; i < maxCount * 2 && placed < maxCount; i++) {
      const r = 2.6 + Math.pow(Math.random(), 0.72) * 34;
      const a = Math.random() * Math.PI * 2;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      const y = groundHeightAt(x, z);
      // Keep the mirror pond crystal clear!
      if (y < WATER_LEVEL + 0.14) continue;

      const h = 0.58 + Math.random() * 1.05;
      const w = 0.9 + Math.random() * 1.1;
      _dummy.position.set(x, y - 0.04, z);
      _dummy.rotation.set((Math.random() - 0.5) * 0.2, Math.random() * Math.PI * 2, (Math.random() - 0.5) * 0.2);
      _dummy.scale.set(w, h, w);
      _dummy.updateMatrix();
      mesh.setMatrixAt(placed, _dummy.matrix);
      mesh.setColorAt(placed, tints[placed % tints.length]);
      placed++;
    }
    mesh.count = placed;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();

    this.scene.add(mesh);
    this.disposables.push(bladeGeo, material);
  }

  /**
   * Realistic multi-tier cherry blossom trees with flared roots, normal-mapped bark,
   * and airy alpha-cutout blossom sprig cards glowing with backlit Subsurface Scattering!
   */
  private buildSakuraTrees(): void {
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const barkPBR = createBarkPBR(maxAniso);
    const barkMat = createBarkMaterial(barkPBR);
    const sprigTex = createBlossomSprigTexture(maxAniso);
    const blossomMat = createBlossomSSSMaterial(sprigTex, SUN_DIRECTION);

    // Slightly cupped cluster card geometry so light plays realistically across petals
    const clusterGeo = new THREE.PlaneGeometry(1.75, 1.55, 2, 2);
    const cPos = clusterGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < cPos.count; i++) {
      const x = cPos.getX(i);
      const y = cPos.getY(i);
      cPos.setZ(i, -(x * x + y * y) * 0.16);
    }
    clusterGeo.computeVertexNormals();

    this.disposables.push(barkPBR, barkMat, sprigTex, blossomMat, clusterGeo);

    TREE_SPOTS.forEach((spot, i) => {
      const castShadow = !this.isSoftwareGl && i < 16;
      const rec = buildRealisticSakuraTree(i + 1, barkMat, blossomMat, clusterGeo, castShadow);
      const y = groundHeightAt(spot.x, spot.z);
      rec.group.position.set(spot.x, y - 0.08, spot.z);
      rec.baseRotY = (i * 2.39996) % (Math.PI * 2);
      rec.group.rotation.y = rec.baseRotY;
      rec.group.scale.setScalar(0.001);
      rec.distFromCenter = Math.hypot(spot.x, spot.z);
      rec.targetScale = spot.scale;
      this.scene.add(rec.group);
      this.trees.push(rec);
    });
  }

  private buildWildflowers(): void {
    const petalShape = new THREE.Shape();
    for (let i = 0; i < 5; i++) {
      const a0 = (i / 5) * Math.PI * 2;
      const aMid = a0 + Math.PI / 5;
      const a1 = ((i + 1) / 5) * Math.PI * 2;
      const rIn = 0.05;
      const rOut = 0.28;
      if (i === 0) petalShape.moveTo(Math.cos(a0) * rIn, Math.sin(a0) * rIn);
      petalShape.quadraticCurveTo(
        Math.cos(a0 + 0.22) * rOut,
        Math.sin(a0 + 0.22) * rOut,
        Math.cos(aMid) * (rOut * 0.88),
        Math.sin(aMid) * (rOut * 0.88),
      );
      petalShape.quadraticCurveTo(
        Math.cos(a1 - 0.22) * rOut,
        Math.sin(a1 - 0.22) * rOut,
        Math.cos(a1) * rIn,
        Math.sin(a1) * rIn,
      );
    }
    const flowerGeo = new THREE.ShapeGeometry(petalShape);
    flowerGeo.rotateX(-Math.PI / 2);

    const flowerMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      emissive: '#8f3a5c',
      emissiveIntensity: 0.28,
      roughness: 0.65,
      metalness: 0.0,
      side: THREE.DoubleSide,
    });

    const centerGeo = new THREE.CircleGeometry(0.06, 6);
    centerGeo.rotateX(-Math.PI / 2);
    centerGeo.translate(0, 0.012, 0);
    const centerMat = new THREE.MeshBasicMaterial({ color: '#FFE082' });

    const count = 1650;
    this.flowerMesh = new THREE.InstancedMesh(flowerGeo, flowerMat, count);
    this.flowerCenterMesh = new THREE.InstancedMesh(centerGeo, centerMat, count);

    const palette = [
      new THREE.Color('#FFE4EE'),
      new THREE.Color('#FFB8D2'),
      new THREE.Color('#F78DB7'),
      new THREE.Color('#FFF4F7'),
      new THREE.Color('#FDB6CE'),
    ];

    for (let i = 0; i < count * 2 && this.flowers.length < count; i++) {
      const r = 2.6 + Math.pow(Math.random(), 0.62) * 32;
      const a = Math.random() * Math.PI * 2;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      const groundY = groundHeightAt(x, z);
      const isFloatingOnPond = groundY < WATER_LEVEL;
      const y = isFloatingOnPond ? WATER_LEVEL + 0.025 : groundY + 0.1 + Math.random() * 0.2;
      const scale = isFloatingOnPond ? 0.52 + Math.random() * 0.45 : 0.68 + Math.random() * 1.1;

      this.flowers.push({
        x,
        y,
        z,
        dist: r,
        scale,
        rotY: Math.random() * Math.PI * 2,
        tiltX: isFloatingOnPond ? 0 : (Math.random() - 0.5) * 0.45,
        tiltZ: isFloatingOnPond ? 0 : (Math.random() - 0.5) * 0.45,
        currentScale: 0.001,
      });

      this.flowerMesh.setColorAt(this.flowers.length - 1, palette[i % palette.length]);
    }

    this.flowerMesh.count = this.flowers.length;
    this.flowerCenterMesh.count = this.flowers.length;
    if (this.flowerMesh.instanceColor) this.flowerMesh.instanceColor.needsUpdate = true;
    this.flowerMesh.frustumCulled = false;
    this.flowerCenterMesh.frustumCulled = false;
    this.updateFlowerMatrices();

    this.scene.add(this.flowerMesh);
    this.scene.add(this.flowerCenterMesh);
    this.disposables.push(flowerGeo, flowerMat, centerGeo, centerMat);
  }

  private updateFlowerMatrices(): void {
    for (let i = 0; i < this.flowers.length; i++) {
      const f = this.flowers[i];
      _dummy.position.set(f.x, f.y, f.z);
      _dummy.rotation.set(f.tiltX, f.rotY, f.tiltZ);
      _dummy.scale.setScalar(Math.max(0.0001, f.currentScale));
      _dummy.updateMatrix();
      this.flowerMesh.setMatrixAt(i, _dummy.matrix);
      this.flowerCenterMesh.setMatrixAt(i, _dummy.matrix);
    }
    this.flowerMesh.instanceMatrix.needsUpdate = true;
    this.flowerCenterMesh.instanceMatrix.needsUpdate = true;
  }

  private buildLanterns(): void {
    const stoneMat = new THREE.MeshStandardMaterial({
      color: '#8E7E8A',
      roughness: 0.84,
      metalness: 0.05,
    });
    const postGeo = new THREE.CylinderGeometry(0.11, 0.16, 0.85, 8);
    const roofGeo = new THREE.ConeGeometry(0.4, 0.3, 6);
    const coreGeo = new THREE.BoxGeometry(0.22, 0.24, 0.22);

    const spots = [
      { x: -4.2, z: 1.5 },
      { x: 4.2, z: 1.5 },
      { x: -6.8, z: 3.4 },
      { x: 6.8, z: 3.4 },
      { x: -4.8, z: -4.2 },
      { x: 4.8, z: -4.2 },
      { x: -8.6, z: -6.5 },
      { x: 8.6, z: -6.5 },
      { x: -11.2, z: 12.6 },
      { x: 11.2, z: 12.6 },
    ];

    spots.forEach((sp) => {
      const y = groundHeightAt(sp.x, sp.z);
      if (y < WATER_LEVEL + 0.08) return;
      const g = new THREE.Group();
      const post = new THREE.Mesh(postGeo, stoneMat);
      post.position.y = 0.42;
      post.castShadow = !this.isSoftwareGl;
      g.add(post);

      const glowMat = new THREE.MeshBasicMaterial({ color: '#FFD284' });
      this.lanternGlowMats.push(glowMat);
      this.disposables.push(glowMat);
      const core = new THREE.Mesh(coreGeo, glowMat);
      core.position.y = 0.96;
      g.add(core);

      const roof = new THREE.Mesh(roofGeo, stoneMat);
      roof.position.y = 1.24;
      roof.castShadow = !this.isSoftwareGl;
      g.add(roof);

      g.position.set(sp.x, y - 0.04, sp.z);
      this.scene.add(g);
    });

    this.disposables.push(stoneMat, postGeo, roofGeo, coreGeo);
  }

  /** 9: High-res curved sakura petal particle burst swirling on 3D wind */
  private buildPetalSystem(): void {
    const petalTex = createPetalTexture();
    const petalGeo = new THREE.PlaneGeometry(0.28, 0.28);
    const pPos = petalGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pPos.count; i++) {
      const x = pPos.getX(i);
      const y = pPos.getY(i);
      pPos.setZ(i, (x * x + y * y) * 1.45);
    }
    petalGeo.computeVertexNormals();

    const petalMat = new THREE.MeshBasicMaterial({
      map: petalTex,
      transparent: true,
      alphaTest: 0.1,
      side: THREE.DoubleSide,
      color: '#FFE4EE',
    });

    const count = 1100;
    this.petalMesh = new THREE.InstancedMesh(petalGeo, petalMat, count);
    this.petalMesh.frustumCulled = false;

    const tints = [
      new THREE.Color('#FFF2F6'),
      new THREE.Color('#FFD0E2'),
      new THREE.Color('#FFA9C9'),
      new THREE.Color('#FFDBE8'),
    ];

    for (let i = 0; i < count; i++) {
      const r = 1.5 + Math.random() * 34;
      const a = Math.random() * Math.PI * 2;
      this.petals.push({
        x: Math.cos(a) * r,
        y: 1.5 + Math.random() * 18,
        z: Math.sin(a) * r,
        vx: 0.8 + Math.random() * 1.4,
        vy: -0.35 - Math.random() * 0.65,
        vz: -0.3 + Math.random() * 0.9,
        rx: Math.random() * Math.PI * 2,
        ry: Math.random() * Math.PI * 2,
        rz: Math.random() * Math.PI * 2,
        vrx: (Math.random() - 0.5) * 2.4,
        vry: (Math.random() - 0.5) * 2.1,
        vrz: (Math.random() - 0.5) * 2.4,
        scale: 0.55 + Math.random() * 1.1,
        phase: Math.random() * Math.PI * 2,
      });
      this.petalMesh.setColorAt(i, tints[i % tints.length]);
    }
    if (this.petalMesh.instanceColor) this.petalMesh.instanceColor.needsUpdate = true;
    this.scene.add(this.petalMesh);
    this.disposables.push(petalTex, petalGeo, petalMat);
  }

  private buildSpellMotes(): void {
    const count = 160;
    const positions = new Float32Array(count * 3);
    this.moteBasePositions = new Float32Array(count * 3);
    this.motePhases = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const r = 0.8 + Math.pow(Math.random(), 0.7) * 22;
      const a = Math.random() * Math.PI * 2;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      const y = Math.max(WATER_LEVEL, groundHeightAt(x, z)) + 0.5 + Math.random() * 12;
      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = z;
      this.moteBasePositions[i * 3] = x;
      this.moteBasePositions[i * 3 + 1] = y;
      this.moteBasePositions[i * 3 + 2] = z;
      this.motePhases[i] = Math.random() * Math.PI * 2;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    const tex = createSoftGlowTexture(
      'rgba(255, 244, 214, 1)',
      'rgba(245, 185, 128, 0.45)',
      'rgba(245, 150, 180, 0)',
    );
    const mat = new THREE.PointsMaterial({
      size: 0.34,
      map: tex,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      opacity: 0.48,
    });

    this.motePoints = new THREE.Points(geo, mat);
    this.scene.add(this.motePoints);
    this.disposables.push(geo, tex, mat);
  }

  private computePixelBufferSize(viewportW: number, viewportH: number): { width: number; height: number } {
    const aspect = Math.max(0.4, viewportW / Math.max(1, viewportH));
    // Crisp HD-2D pixel grid (~288px tall landscape, ~240px portrait)
    const targetH = viewportW < 640 ? 240 : 288;
    const targetW = Math.max(160, Math.round(targetH * aspect));
    return { width: targetW, height: targetH };
  }

  /**
   * Pixel-art EffectComposer pipeline rendered strictly at the low-res pixel buffer:
   * RenderPass -> gentle UnrealBloom -> Bayer-dithered PixelArtGradeShader -> OutputPass
   */
  private setupPostProcessing(pixelWidth: number, pixelHeight: number): void {
    if (this.isSoftwareGl) return;
    const composer = new EffectComposer(this.renderer);
    composer.setPixelRatio(1);
    composer.setSize(pixelWidth, pixelHeight);
    composer.addPass(new RenderPass(this.scene, this.camera));

    const bloom = new UnrealBloomPass(new THREE.Vector2(pixelWidth, pixelHeight), 0.14, 0.34, 0.96);
    composer.addPass(bloom);
    this.bloomPass = bloom;

    const grade = new ShaderPass(PixelArtGradeShader);
    composer.addPass(grade);
    this.gradePass = grade;

    composer.addPass(new OutputPass());
    this.composer = composer;
  }

  private getPhase(t: number): PlaybackPhase {
    if (!this.playing && !this.complete) return 'idle';
    if (t < 4.0) return 'charge';
    if (t < 7.5) return 'circle';
    if (t < 12.5) return 'bloom';
    return 'reveal';
  }

  private applyCameraForTimeline(t: number, dt: number): void {
    const progress = THREE.MathUtils.clamp(t / TIMELINE_DURATION, 0, 1);

    const eased =
      progress < 0.5
        ? progress * progress * 1.15 + progress * 0.425
        : 1 - Math.pow(1 - progress, 1.85) * 0.92;
    const curveU = THREE.MathUtils.clamp(
      this.playing || this.complete ? THREE.MathUtils.lerp(progress, eased, 0.35) : 0,
      0,
      1,
    );

    this.camPosCurve.getPoint(curveU, _pos);
    this.camLookCurve.getPoint(curveU, _target);

    this.dampedPointer.x = THREE.MathUtils.damp(
      this.dampedPointer.x,
      this.pointer.x,
      3.2,
      Math.max(dt, 0.016),
    );
    this.dampedPointer.y = THREE.MathUtils.damp(
      this.dampedPointer.y,
      this.pointer.y,
      3.2,
      Math.max(dt, 0.016),
    );

    if (!this.playing) {
      const driftAmp = this.complete ? 1.8 : 0.45;
      _pos.x +=
        Math.sin(this.ambientTime * 0.24) * driftAmp * 0.65 +
        this.dampedPointer.x * (this.complete ? 2.6 : 0.65);
      _pos.y +=
        Math.cos(this.ambientTime * 0.19) * driftAmp * 0.25 +
        this.dampedPointer.y * (this.complete ? 1.15 : 0.28);
    }

    this.camera.position.copy(_pos);
    this.camera.lookAt(_target);

    let targetFov = 48;
    if (this.playing) {
      if (t < 4.0) {
        targetFov = THREE.MathUtils.lerp(48, 42, smoothstep(0, 3.6, t));
      } else if (t < 7.5) {
        targetFov = THREE.MathUtils.lerp(42, 55, smoothstep(4.0, 6.8, t));
      } else {
        targetFov = THREE.MathUtils.lerp(55, 49, smoothstep(7.5, 16.0, t));
      }
      const dutch =
        smoothstep(0.6, 2.4, t) * (1 - smoothstep(2.4, 4.6, t)) * -0.048 +
        smoothstep(4.2, 5.8, t) * (1 - smoothstep(5.8, 7.6, t)) * 0.036;
      this.camera.rotation.z += dutch;
    } else if (this.complete) {
      targetFov = 49;
    }

    if (Math.abs(this.camera.fov - targetFov) > 0.01) {
      this.camera.fov = targetFov;
      this.camera.updateProjectionMatrix();
    }
  }

  private tick = (): void => {
    if (this.disposed) return;

    const dt = Math.min(this.clock.getDelta(), 0.05);
    this.ambientTime += dt;

    if (this.playing) {
      this.elapsed += dt;
      if (this.elapsed >= TIMELINE_DURATION) {
        this.elapsed = TIMELINE_DURATION;
        this.playing = false;
        this.complete = true;
        this.emitSnapshot(true);
      }
    }

    const t = this.elapsed;

    // 1. Update sky, volumetric god rays, water ripples & grass breeze
    this.skyMat.uniforms.uTime.value = this.ambientTime;
    const spellRadiance = this.playing
      ? smoothstep(0.3, 3.8, t) * (1 - 0.55 * smoothstep(10.5, 15.5, t))
      : this.complete
        ? 0.24
        : 0.08;
    this.skyMat.uniforms.uSpellGlow.value = spellRadiance;
    this.grassUniforms.uTime.value = this.ambientTime;

    this.waterNormalMap.offset.x = this.ambientTime * 0.02;
    this.waterNormalMap.offset.y = this.ambientTime * 0.014;

    for (let i = 0; i < this.godRayMats.length; i++) {
      this.godRayMats[i].uniforms.uTime.value = this.ambientTime;
      this.godRayMats[i].uniforms.uOpacity.value = 0.06 + spellRadiance * 0.05;
    }

    // 2. Camera choreography
    this.applyCameraForTimeline(t, dt);

    // 3. Animate the full 3D elf mage (breathing, swaying twin-tails, ribbon flutter, raising staff!)
    const daisTopY = groundHeightAt(0, 0) + 0.16;
    const floatLift = this.playing
      ? smoothstep(2.0, 4.8, t) * (1 - smoothstep(10.2, 13.8, t)) * 0.28
      : 0;
    this.mageRig.root.position.y = daisTopY + floatLift;
    this.mageShadowPlane.scale.setScalar(1 - floatLift * 0.6);

    const castLift = this.playing ? smoothstep(0.4, 3.8, t) * (1 - 0.65 * smoothstep(9.0, 14.0, t)) : 0;
    this.mageRig.upperBody.rotation.x = -0.06 * castLift + Math.sin(this.ambientTime * 1.4) * 0.02;
    this.mageRig.upperBody.position.y = 2.02 + Math.sin(this.ambientTime * 1.9) * 0.02;
    this.mageRig.staffPivot.rotation.z = -0.82 + castLift * 0.34;
    this.mageRig.staffPivot.position.y = 0.18 + castLift * 0.22;

    const windBoost = this.playing && t >= 4.0 && t <= 12.2 ? 2.1 : 1.0;
    this.mageRig.twinTailL.rotation.z = Math.sin(this.ambientTime * 1.8) * 0.06 * windBoost - 0.05;
    this.mageRig.twinTailL.rotation.x = Math.cos(this.ambientTime * 1.3) * 0.05 * windBoost;
    this.mageRig.twinTailR.rotation.z = -Math.sin(this.ambientTime * 1.9 + 0.7) * 0.06 * windBoost + 0.05;
    this.mageRig.twinTailR.rotation.x = Math.cos(this.ambientTime * 1.4 + 0.4) * 0.05 * windBoost;
    this.mageRig.ribbonTail.rotation.z = Math.sin(this.ambientTime * 3.1) * 0.12 * windBoost;
    this.mageRig.capelet.rotation.x = Math.sin(this.ambientTime * 1.7) * 0.03 * windBoost;

    // 4. Ruby staff orb ignition & glow flare
    const gemPulse = 0.86 + 0.14 * Math.sin(this.ambientTime * 7.2);
    const gemStrength = this.playing
      ? THREE.MathUtils.lerp(0.5, 2.5, smoothstep(0.2, 3.6, t)) *
        (1 - 0.62 * smoothstep(9.0, 14.0, t))
      : this.complete
        ? 0.72
        : 0.48;
    this.mageRig.gemMaterial.emissiveIntensity = 0.7 + gemStrength * 2.2 * gemPulse;
    this.gemSprite.scale.setScalar((0.58 + gemStrength * 0.62) * gemPulse);
    this.gemSprite.material.opacity = THREE.MathUtils.clamp(0.4 + gemStrength * 0.45, 0, 1);
    this.gemHaloSprite.scale.setScalar((1.6 + gemStrength * 2.2) * gemPulse);
    this.gemHaloSprite.material.opacity = THREE.MathUtils.clamp(0.18 + gemStrength * 0.34, 0, 0.85);

    this.mageRig.gemAnchor.getWorldPosition(_vec3);
    this.gemLight.position.copy(_vec3);
    this.gemLight.intensity = 0.75 + gemStrength * 2.6 * gemPulse;

    // 5. Magic circles, rising energy column, halos & expanding shockwave
    const circleVis = this.playing
      ? smoothstep(2.4, 4.4, t) * (1 - 0.58 * smoothstep(10.8, 15.2, t))
      : this.complete
        ? 0.34
        : 0;
    const circleExpand = this.playing ? smoothstep(2.4, 5.4, t) : this.complete ? 1 : 0;
    this.circleMesh.scale.setScalar(0.18 + circleExpand * 0.92);
    this.circleMesh.rotation.y = this.ambientTime * 0.24;
    this.magicCircleMat.uniforms.uTime.value = this.ambientTime;
    this.magicCircleMat.uniforms.uOpacity.value = circleVis * 0.95;

    this.circleOuterMesh.scale.setScalar(0.15 + smoothstep(3.8, 7.6, t) * 1.05);
    this.circleOuterMesh.rotation.y = -this.ambientTime * 0.14;
    this.magicCircleOuterMat.uniforms.uTime.value = this.ambientTime;
    this.magicCircleOuterMat.uniforms.uOpacity.value = this.playing
      ? smoothstep(3.8, 5.2, t) * (1 - 0.68 * smoothstep(10.5, 14.5, t)) * 0.72
      : this.complete
        ? 0.22
        : 0;

    const shockRadius = this.playing ? smoothstep(6.2, 12.2, t) * 44 : 0;
    const shockVis = this.playing ? smoothstep(6.2, 6.7, t) * (1 - smoothstep(10.6, 12.5, t)) : 0;
    this.shockwaveMesh.scale.setScalar(Math.max(0.01, shockRadius));
    this.shockwaveMat.uniforms.uOpacity.value = shockVis * 0.92;

    const beamVis = this.playing ? smoothstep(4.2, 5.8, t) * (1 - smoothstep(7.8, 9.8, t)) : 0;
    this.spellBeamMat.uniforms.uTime.value = this.ambientTime;
    this.spellBeamMat.uniforms.uOpacity.value = beamVis * 0.72;
    this.spellBeamMesh.visible = beamVis > 0.01;

    this.spiralRings.forEach((ring, i) => {
      const mat = ring.material as THREE.MeshBasicMaterial;
      const ringVis = this.playing
        ? smoothstep(1.2 + i * 0.5, 3.2 + i * 0.5, t) * (1 - smoothstep(8.5, 11.2, t))
        : 0;
      mat.opacity = ringVis * 0.65;
      ring.visible = ringVis > 0.01;
      ring.position.y =
        daisTopY + 1.0 + i * 0.95 + Math.sin(this.ambientTime * 2.2 + i * 2.0) * 0.28 + beamVis * 2.6;
      ring.rotation.z += dt * (i % 2 === 0 ? 1.15 : -0.95);
      ring.scale.setScalar(0.85 + ringVis * 0.35 + i * 0.14);
    });

    // 6. Sakura trees & wildflowers burst upward radially behind the shockwave!
    const bloomWaveRadius = this.playing ? Math.max(0, (t - 6.0) * 6.8) : this.complete ? 999 : 0;

    for (let i = 0; i < this.trees.length; i++) {
      const tr = this.trees[i];
      const localProgress = this.complete
        ? 1
        : THREE.MathUtils.clamp((bloomWaveRadius - tr.distFromCenter + 2.5) / 6.5, 0, 1);
      tr.bloomProgress = localProgress;
      const s =
        localProgress > 0 ? tr.targetScale * Math.max(0.001, easeOutBack(localProgress)) : 0.001;
      tr.group.scale.setScalar(s);
      tr.group.rotation.z = Math.sin(this.ambientTime * 1.15 + tr.phaseOffset) * tr.swayAmp;
    }

    let flowerDirty = false;
    for (let i = 0; i < this.flowers.length; i++) {
      const f = this.flowers[i];
      const targetS = this.complete
        ? f.scale
        : bloomWaveRadius > f.dist - 0.5
          ? f.scale *
            Math.min(
              1,
              easeOutBack(THREE.MathUtils.clamp((bloomWaveRadius - (f.dist - 0.5)) / 3.0, 0, 1)),
            )
          : 0.001;
      if (Math.abs(f.currentScale - targetS) > 0.002) {
        f.currentScale = targetS;
        flowerDirty = true;
      }
    }
    if (flowerDirty || (this.playing && t >= 6.0 && t <= 13.0)) {
      this.updateFlowerMatrices();
    }

    // 7. Tumbling sakura petals
    const petalDensity = this.playing ? smoothstep(3.0, 8.2, t) : this.complete ? 1.0 : 0.16;
    const activePetals = Math.floor(this.petals.length * petalDensity);
    const petalWind = this.playing && t >= 6.8 && t <= 11.8 ? 1.85 : 1.0;

    for (let i = 0; i < this.petals.length; i++) {
      if (i >= activePetals) {
        _dummy.scale.setScalar(0);
        _dummy.updateMatrix();
        this.petalMesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }
      const p = this.petals[i];
      p.x += (p.vx * petalWind + Math.sin(this.ambientTime * 1.2 + p.phase) * 0.55) * dt;
      p.y += (p.vy + Math.cos(this.ambientTime * 1.6 + p.phase) * 0.25) * dt;
      p.z += (p.vz + Math.sin(this.ambientTime * 0.9 + p.phase) * 0.45) * dt;
      p.rx += p.vrx * dt;
      p.ry += p.vry * dt;
      p.rz += p.vrz * dt;

      if (p.y < WATER_LEVEL - 0.1 || p.x > 38) {
        const a = Math.random() * Math.PI * 2;
        const r = Math.random() * 28;
        p.x = Math.cos(a) * r - 10;
        p.y = 10 + Math.random() * 14;
        p.z = Math.sin(a) * r;
      }

      _dummy.position.set(p.x, p.y, p.z);
      _dummy.rotation.set(p.rx, p.ry, p.rz);
      _dummy.scale.setScalar(p.scale);
      _dummy.updateMatrix();
      this.petalMesh.setMatrixAt(i, _dummy.matrix);
    }
    this.petalMesh.instanceMatrix.needsUpdate = true;

    // 8. Rising golden dust motes
    const mPos = this.motePoints.geometry.attributes.position as THREE.BufferAttribute;
    const swirlSpeed = this.playing ? 1.45 : 0.4;
    for (let i = 0; i < this.motePhases.length; i++) {
      const bx = this.moteBasePositions[i * 3];
      const by = this.moteBasePositions[i * 3 + 1];
      const bz = this.moteBasePositions[i * 3 + 2];
      const ph = this.motePhases[i];
      const yLift = ((by + this.ambientTime * (0.45 + swirlSpeed * 0.28) + ph) % 14) + 0.5;
      mPos.setXYZ(
        i,
        bx + Math.sin(this.ambientTime * 0.55 + ph) * 0.9,
        yLift,
        bz + Math.cos(this.ambientTime * 0.48 + ph) * 0.9,
      );
    }
    mPos.needsUpdate = true;

    // 9. Lantern warmth flicker
    const lanternPulse = 0.88 + 0.12 * Math.sin(this.ambientTime * 4.2);
    for (let i = 0; i < this.lanternGlowMats.length; i++) {
      this.lanternGlowMats[i].color.setRGB(1.0 * lanternPulse, 0.78 * lanternPulse, 0.46 * lanternPulse);
    }

    // 10. Drive dynamic post-process motion blur & spell crest flash!
    if (this.gradePass) {
      const speedBlur = this.playing
        ? smoothstep(4.2, 6.2, t) * (1 - smoothstep(10.5, 13.8, t)) * 0.68
        : 0;
      const flash = this.playing
        ? smoothstep(6.1, 6.5, t) * (1 - smoothstep(6.5, 7.6, t))
        : 0;
      this.gradePass.uniforms.uMotionBlur.value = speedBlur;
      this.gradePass.uniforms.uSpellFlash.value = flash;
    }

    if (this.composer) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }

    if (this.ambientTime - this.lastSnapshotEmit > 0.08) {
      this.emitSnapshot(false);
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 6);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 6);
  }

  private emitSnapshot(force: boolean): void {
    if (!force && this.ambientTime - this.lastSnapshotEmit < 0.08) return;
    this.lastSnapshotEmit = this.ambientTime;
    const phase = this.getPhase(this.elapsed);
    this.onSnapshot({
      phase,
      elapsed: this.elapsed,
      progress: THREE.MathUtils.clamp(this.elapsed / TIMELINE_DURATION, 0, 1),
      isComplete: this.complete,
    });
  }

  private handlePointerMove = (e: PointerEvent): void => {
    const x = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
    const y = -((e.clientY / Math.max(1, window.innerHeight)) * 2 - 1);
    this.pointer.set(x, y);
  };

  private handleResize(): void {
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    const pixelTarget = this.computePixelBufferSize(width, height);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(pixelTarget.width, pixelTarget.height, false);
    this.composer?.setPixelRatio(1);
    this.composer?.setSize(pixelTarget.width, pixelTarget.height);
    this.bloomPass?.resolution.set(pixelTarget.width, pixelTarget.height);
  }

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    this.onContextLost?.();
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    window.removeEventListener('pointermove', this.handlePointerMove);
    this.resizeObserver.disconnect();
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);

    this.mageRig.dispose();
    this.disposables.forEach((d) => d.dispose());
    this.composer?.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
