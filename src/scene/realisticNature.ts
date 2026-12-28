import * as THREE from 'three';
import { PBRTextureSet } from './pbrTextures';
import { SUN_DIRECTION } from './shaders';

export interface SakuraTreeRecord {
  group: THREE.Group;
  distFromCenter: number;
  targetScale: number;
  phaseOffset: number;
  baseRotY: number;
  swayAmp: number;
  bloomProgress: number;
}

/**
 * Builds a branching cherry blossom tree with natural silhouette, flared roots,
 * pixel-art PBR bark, and airy layered alpha-cutout pixel blossom clusters
 * glowing with warm backlit Subsurface Scattering!
 */
export function buildRealisticSakuraTree(
  seed: number,
  barkMat: THREE.MeshStandardMaterial,
  blossomClusterMat: THREE.MeshStandardMaterial,
  clusterGeo: THREE.BufferGeometry,
  castShadow: boolean,
): SakuraTreeRecord {
  const rand = (n: number) => {
    const s = Math.sin(seed * 127.1 + n * 311.7) * 43758.5453;
    return s - Math.floor(s);
  };

  const group = new THREE.Group();

  const trunkH = 3.5 + rand(1) * 1.45;
  const leanX = (rand(2) - 0.5) * 1.05;
  const leanZ = (rand(3) - 0.5) * 1.05;

  const trunkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.35, 0),
    new THREE.Vector3(leanX * 0.25, trunkH * 0.28, leanZ * 0.25),
    new THREE.Vector3(leanX * 0.78, trunkH * 0.65, leanZ * 0.65),
    new THREE.Vector3(leanX, trunkH, leanZ),
  ]);
  const trunkGeo = new THREE.TubeGeometry(trunkCurve, 10, 0.28 + rand(4) * 0.08, 7, false);
  const posAttr = trunkGeo.attributes.position as THREE.BufferAttribute;
  const center = new THREE.Vector3();
  for (let i = 0; i < posAttr.count; i++) {
    const y = posAttr.getY(i);
    const t = THREE.MathUtils.clamp((y + 0.35) / (trunkH + 0.35), 0, 1);
    trunkCurve.getPointAt(t, center);
    const rootFlare = t < 0.16 ? 1 + Math.pow(1 - t / 0.16, 2) * 0.65 : 1;
    const taper = THREE.MathUtils.lerp(1.25, 0.44, t) * rootFlare;
    posAttr.setX(i, center.x + (posAttr.getX(i) - center.x) * taper);
    posAttr.setZ(i, center.z + (posAttr.getZ(i) - center.z) * taper);
  }
  trunkGeo.computeVertexNormals();
  const trunkMesh = new THREE.Mesh(trunkGeo, barkMat);
  trunkMesh.castShadow = castShadow;
  trunkMesh.receiveShadow = true;
  group.add(trunkMesh);

  for (let r = 0; r < 4; r++) {
    const ra = (r / 4) * Math.PI * 2 + rand(50 + r) * 0.7;
    const rootCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(Math.cos(ra) * 0.12, 0.42, Math.sin(ra) * 0.12),
      new THREE.Vector3(Math.cos(ra) * 0.56, 0.06, Math.sin(ra) * 0.56),
      new THREE.Vector3(Math.cos(ra) * 1.05, -0.22, Math.sin(ra) * 1.05),
    ]);
    const rGeo = new THREE.TubeGeometry(rootCurve, 4, 0.11, 5, false);
    const rMesh = new THREE.Mesh(rGeo, barkMat);
    rMesh.castShadow = castShadow;
    rMesh.receiveShadow = true;
    group.add(rMesh);
  }

  const branchTips: { pos: THREE.Vector3; radius: number }[] = [
    { pos: new THREE.Vector3(leanX, trunkH + 0.55, leanZ), radius: 1.55 },
  ];
  const branchCount = 5 + (seed % 2);

  for (let b = 0; b < branchCount; b++) {
    const ang = (b / branchCount) * Math.PI * 2 + rand(10 + b) * 0.55;
    const spread = 2.0 + rand(20 + b) * 1.45;
    const startT = 0.52 + rand(30 + b) * 0.4;
    const startPt = trunkCurve.getPointAt(startT);
    const midPt = new THREE.Vector3(
      startPt.x + Math.cos(ang) * spread * 0.58,
      startPt.y + 0.72 + rand(40 + b) * 0.48,
      startPt.z + Math.sin(ang) * spread * 0.58,
    );
    const endPt = new THREE.Vector3(
      startPt.x + Math.cos(ang) * spread,
      startPt.y + 1.15 + rand(50 + b) * 0.85,
      startPt.z + Math.sin(ang) * spread,
    );
    const bCurve = new THREE.CatmullRomCurve3([startPt, midPt, endPt]);
    const bGeo = new THREE.TubeGeometry(bCurve, 6, 0.095, 5, false);
    const bMesh = new THREE.Mesh(bGeo, barkMat);
    bMesh.castShadow = castShadow;
    bMesh.receiveShadow = true;
    group.add(bMesh);

    branchTips.push({ pos: endPt, radius: 1.4 + rand(70 + b) * 0.4 });
    branchTips.push({
      pos: midPt.clone().add(new THREE.Vector3(0, 0.42, 0)),
      radius: 1.2,
    });

    const subAng = ang + (b % 2 === 0 ? 0.65 : -0.65);
    const subEnd = new THREE.Vector3(
      midPt.x + Math.cos(subAng) * 1.25,
      midPt.y + 0.78 + rand(80 + b) * 0.4,
      midPt.z + Math.sin(subAng) * 1.25,
    );
    const subCurve = new THREE.CatmullRomCurve3([midPt, subEnd]);
    const subGeo = new THREE.TubeGeometry(subCurve, 3, 0.05, 5, false);
    const subMesh = new THREE.Mesh(subGeo, barkMat);
    subMesh.castShadow = false;
    group.add(subMesh);
    branchTips.push({ pos: subEnd, radius: 1.15 });
  }

  branchTips.forEach((tip, ti) => {
    const cardsHere = ti === 0 ? 5 : 4;
    for (let c = 0; c < cardsHere; c++) {
      const card = new THREE.Mesh(clusterGeo, blossomClusterMat);
      const s = tip.radius * (1.35 + rand(90 + ti * 7 + c) * 0.58);
      card.scale.set(s, s * 0.9, s);
      card.position.set(
        tip.pos.x + (rand(110 + ti * 7 + c) - 0.5) * 1.32,
        tip.pos.y + (rand(120 + ti * 7 + c) - 0.35) * 0.74,
        tip.pos.z + (rand(130 + ti * 7 + c) - 0.5) * 1.32,
      );
      card.rotation.set(
        (rand(140 + ti * 5 + c) - 0.5) * 1.1,
        rand(150 + ti * 5 + c) * Math.PI * 2,
        (rand(160 + ti * 5 + c) - 0.5) * 0.85,
      );
      card.castShadow = castShadow && c < 2;
      card.receiveShadow = true;
      group.add(card);
    }
  });

  return {
    group,
    distFromCenter: 0,
    targetScale: 1,
    phaseOffset: seed * 0.73,
    baseRotY: 0,
    swayAmp: 0.011 + (seed % 4) * 0.004,
    bloomProgress: 0,
  };
}

/**
 * Luminous sakura blossom material with warm golden-rose Subsurface Scattering (SSS)
 * so canopies glow brightly in sunset light rather than falling flat/muddy in shadow!
 */
export function createBlossomSSSMaterial(
  blossomSprigTex: THREE.CanvasTexture,
  sunDir: THREE.Vector3 = SUN_DIRECTION,
): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    map: blossomSprigTex,
    alphaTest: 0.42,
    side: THREE.DoubleSide,
    roughness: 0.76,
    metalness: 0.0,
    color: '#e6cad6',
    emissive: '#42162b',
    emissiveIntensity: 0.08,
  });

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uSunDir = { value: sunDir.clone().normalize() };
    shader.fragmentShader =
      `uniform vec3 uSunDir;\n` +
      shader.fragmentShader.replace(
        '#include <lights_fragment_end>',
        /* glsl */ `
        #include <lights_fragment_end>
        // Warm golden-rose subsurface scattering glowing softly through blossoms
        vec3 viewDirW = normalize(vViewPosition);
        float backScatter = pow(clamp(dot(-viewDirW, normalize((viewMatrix * vec4(uSunDir, 0.0)).xyz)), 0.0, 1.0), 2.4);
        reflectedLight.directDiffuse += vec3(0.90, 0.56, 0.62) * (0.12 + 0.30 * backScatter) * diffuseColor.rgb;
      `,
      );
  };

  return mat;
}

/**
 * Curved tapered grass blade geometry sized crisply for pixel-art visibility.
 */
export function createCurvedGrassBladeGeo(): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(0.14, 0.74, 1, 3);
  geo.translate(0, 0.37, 0);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const t = THREE.MathUtils.clamp(y / 0.74, 0, 1);
    const widthScale = Math.pow(1 - t, 0.8);
    pos.setX(i, pos.getX(i) * widthScale);
    pos.setZ(i, t * t * 0.16);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Luminous golden-hour swaying grass shader with warm root AO, traveling breeze gusts,
 * backlit golden Subsurface Scattering, and peach-rose sunset horizon fog blend.
 */
export function createRealisticGrassMaterial(): {
  material: THREE.ShaderMaterial;
  uniforms: { uTime: { value: number }; uSunDir: { value: THREE.Vector3 } };
} {
  const uniforms = {
    uTime: { value: 0 },
    uSunDir: { value: SUN_DIRECTION.clone().normalize() },
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying float vHeightT;
      varying vec3 vWorldPos;
      varying vec3 vInstanceTint;

      void main() {
        vHeightT = clamp(position.y / 0.74, 0.0, 1.0);
        #ifdef USE_INSTANCING_COLOR
          vInstanceTint = instanceColor;
        #else
          vInstanceTint = vec3(0.55, 0.72, 0.34);
        #endif

        vec4 worldCenter = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        vec3 p = position;

        float wave1 = sin(uTime * 1.9 + worldCenter.x * 0.22 + worldCenter.z * 0.17);
        float wave2 = cos(uTime * 3.1 + worldCenter.z * 0.45 - worldCenter.x * 0.18);
        float bend = (wave1 * 0.16 + wave2 * 0.05) * (vHeightT * vHeightT);
        p.x += bend;
        p.z += bend * 0.55;

        vec4 wp = modelMatrix * instanceMatrix * vec4(p, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSunDir;
      varying float vHeightT;
      varying vec3 vWorldPos;
      varying vec3 vInstanceTint;

      void main() {
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float backLight = pow(clamp(dot(-viewDir, normalize(uSunDir)), 0.0, 1.0), 2.4);

        // Soft colored root ambient occlusion
        float rootAO = mix(0.42, 0.94, smoothstep(0.0, 0.70, vHeightT));
        vec3 baseCol = vInstanceTint * vec3(0.76, 0.80, 0.68);
        vec3 tipCol  = vInstanceTint * vec3(1.08, 1.04, 0.70);
        vec3 col = mix(baseCol, tipCol, vHeightT) * rootAO;

        // Gentle warm golden subsurface scattering shining through grass tips
        col += vec3(0.88, 0.60, 0.30) * (0.05 + backLight * 0.30) * vHeightT;

        // Match cozy dusk rose-peach sunset horizon fog
        float dist = length(cameraPosition - vWorldPos);
        float fogF = 1.0 - exp(-pow(dist * 0.0102, 2.0));
        vec3 fogCol = vec3(0.62, 0.36, 0.35);
        col = mix(col, fogCol, clamp(fogF, 0.0, 1.0));

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  return { material, uniforms };
}

export function createBarkMaterial(barkPBR: PBRTextureSet): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    map: barkPBR.map,
    normalMap: barkPBR.normalMap,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughnessMap: barkPBR.roughnessMap,
    roughness: 1.0,
    metalness: 0.0,
    color: '#ffe6e0',
  });
}
