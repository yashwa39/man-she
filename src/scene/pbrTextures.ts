import * as THREE from 'three';

/**
 * Paired procedural pixel-art PBR texture set from tileable value/FBM noise:
 * - Albedo map quantized to warm golden-hour pixel-art ramps (SRGBColorSpace, NearestFilter)
 * - Tangent-space Normal map computed via Sobel finite differences (linear space)
 * - Roughness map (linear space)
 */
export interface PBRTextureSet {
  map: THREE.DataTexture;
  normalMap: THREE.DataTexture;
  roughnessMap: THREE.DataTexture;
  dispose: () => void;
}

const BAYER4 = [
  0, 8, 2, 10,
  12, 4, 14, 6,
  3, 11, 1, 9,
  15, 7, 13, 5,
];

function bayerThreshold(x: number, y: number): number {
  return (BAYER4[(y & 3) * 4 + (x & 3)] + 0.5) / 16 - 0.5;
}

function quantize(v: number, steps: number, x: number, y: number, dither = 0.65): number {
  const scaled = THREE.MathUtils.clamp(v, 0, 1) * (steps - 1) + bayerThreshold(x, y) * dither;
  return THREE.MathUtils.clamp(Math.round(scaled) / (steps - 1), 0, 1);
}

function tileableHash(ix: number, iy: number, period: number, seed: number): number {
  const x = ((ix % period) + period) % period;
  const y = ((iy % period) + period) % period;
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

function tileableNoise(x: number, y: number, period: number, seed: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = tileableHash(ix, iy, period, seed);
  const b = tileableHash(ix + 1, iy, period, seed);
  const c = tileableHash(ix, iy + 1, period, seed);
  const d = tileableHash(ix + 1, iy + 1, period, seed);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function fbmTileable(u: number, v: number, baseFreq: number, octaves: number, seed: number): number {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let freq = baseFreq;
  for (let i = 0; i < octaves; i++) {
    sum += tileableNoise(u * freq, v * freq, freq, seed + i * 13.3) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2;
  }
  return sum / norm;
}

function buildNormalFromHeight(
  height: Float32Array,
  size: number,
  strength: number,
  repeat: number,
): THREE.DataTexture {
  const data = new Uint8Array(size * size * 4);
  const sample = (x: number, y: number) => {
    const wx = ((x % size) + size) % size;
    const wy = ((y % size) + size) % size;
    return height[wy * size + wx];
  };

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const hL = sample(x - 1, y);
      const hR = sample(x + 1, y);
      const hD = sample(x, y - 1);
      const hU = sample(x, y + 1);
      let nx = (hL - hR) * strength;
      let ny = (hD - hU) * strength;
      let nz = 1.0;
      const invLen = 1.0 / Math.hypot(nx, ny, nz);
      nx *= invLen;
      ny *= invLen;
      nz *= invLen;
      const o = (y * size + x) * 4;
      data[o] = Math.round((nx * 0.5 + 0.5) * 255);
      data[o + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      data[o + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      data[o + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.generateMipmaps = false;
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  return tex;
}

function makePixelColorTex(data: Uint8Array, size: number, repeat: number): THREE.DataTexture {
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.generateMipmaps = false;
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  return tex;
}

function makePixelDataTex(data: Uint8Array, size: number, repeat: number): THREE.DataTexture {
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.generateMipmaps = false;
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Luminous golden-hour pixel-art meadow turf (64x64 crisp NearestFilter + Bayer dither)
 * with bright olive/sage grass tufts, warm loam speckles, and scattered pink petals.
 */
export function createMeadowPBR(_maxAniso: number): PBRTextureSet {
  const size = 64;
  const repeat = 14;
  const height = new Float32Array(size * size);
  const albedo = new Uint8Array(size * size * 4);
  const rough = new Uint8Array(size * size * 4);

  const ramp: [number, number, number][] = [
    [94, 112, 62],
    [110, 130, 68],
    [126, 146, 76],
    [142, 160, 84],
  ];

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      const macro = fbmTileable(u, v, 2, 2, 1.2);
      const tuft = tileableNoise(u * 8, v * 8, 8, 7.8);
      const petalNoise = tileableNoise(u * 8, v * 8, 8, 19.4);
      const h = macro * 0.72 + tuft * 0.28;
      const i = y * size + x;
      height[i] = quantize(h, 4, x, y, 0.12);

      const isPetal = petalNoise > 0.96 && macro > 0.5;
      const o = i * 4;
      if (isPetal) {
        albedo[o] = 230;
        albedo[o + 1] = 178;
        albedo[o + 2] = 198;
      } else {
        const q = quantize(macro * 0.82 + tuft * 0.18, ramp.length, x, y, 0.14);
        const idx = Math.round(q * (ramp.length - 1));
        albedo[o] = ramp[idx][0];
        albedo[o + 1] = ramp[idx][1];
        albedo[o + 2] = ramp[idx][2];
      }
      albedo[o + 3] = 255;

      const dew = THREE.MathUtils.clamp(0.92 - macro * 0.28, 0.58, 0.96);
      const rv = Math.round((isPetal ? 0.6 : dew) * 255);
      rough[o] = rv;
      rough[o + 1] = rv;
      rough[o + 2] = rv;
      rough[o + 3] = 255;
    }
  }

  const map = makePixelColorTex(albedo, size, repeat);
  const normalMap = buildNormalFromHeight(height, size, 1.6, repeat);
  const roughnessMap = makePixelDataTex(rough, size, repeat);

  return {
    map,
    normalMap,
    roughnessMap,
    dispose: () => {
      map.dispose();
      normalMap.dispose();
      roughnessMap.dispose();
    },
  };
}

/**
 * Warm cherry-tree bark pixel-art PBR set (64x64 crisp NearestFilter) with horizontal lenticels.
 */
export function createBarkPBR(_maxAniso: number): PBRTextureSet {
  const size = 64;
  const repeat = 2;
  const height = new Float32Array(size * size);
  const albedo = new Uint8Array(size * size * 4);
  const rough = new Uint8Array(size * size * 4);

  const ramp: [number, number, number][] = [
    [82, 48, 54],
    [110, 68, 66],
    [138, 88, 80],
    [168, 114, 98],
  ];

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      const furrow = fbmTileable(u * 2, v * 0.5, 4, 3, 3.3);
      const lenticel = (y % 7 === 0 || y % 11 === 0) && tileableNoise(u * 8, v * 16, 16, 11.7) > 0.52 ? 0.35 : 0;
      const h = THREE.MathUtils.clamp(furrow * 0.72 + lenticel, 0, 1);
      const i = y * size + x;
      height[i] = quantize(h, 4, x, y, 0.25);

      const q = quantize(h, ramp.length, x, y, 0.14);
      const idx = Math.round(q * (ramp.length - 1));
      const o = i * 4;
      albedo[o] = ramp[idx][0];
      albedo[o + 1] = ramp[idx][1];
      albedo[o + 2] = ramp[idx][2];
      albedo[o + 3] = 255;

      const rv = Math.round(THREE.MathUtils.lerp(0.94, 0.74, lenticel > 0 ? 1 : 0) * 255);
      rough[o] = rv;
      rough[o + 1] = rv;
      rough[o + 2] = rv;
      rough[o + 3] = 255;
    }
  }

  const map = makePixelColorTex(albedo, size, repeat);
  const normalMap = buildNormalFromHeight(height, size, 1.9, repeat);
  const roughnessMap = makePixelDataTex(rough, size, repeat);

  return {
    map,
    normalMap,
    roughnessMap,
    dispose: () => {
      map.dispose();
      normalMap.dispose();
      roughnessMap.dispose();
    },
  };
}

/**
 * Warm dusk-ivory carved stone flagstones for the central mage dais (64x64 pixel art).
 */
export function createStonePBR(_maxAniso: number): PBRTextureSet {
  const size = 64;
  const repeat = 2;
  const height = new Float32Array(size * size);
  const albedo = new Uint8Array(size * size * 4);
  const rough = new Uint8Array(size * size * 4);

  const ramp: [number, number, number][] = [
    [104, 92, 108],
    [136, 124, 136],
    [168, 154, 158],
    [198, 184, 178],
  ];

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      const row = Math.floor(y / 16);
      const offsetX = (row % 2) * 16;
      const isMortar = y % 16 === 0 || (x + offsetX) % 32 === 0;
      const n = fbmTileable(u, v, 8, 3, 21.4);
      const moss = !isMortar && y % 16 <= 2 && n > 0.56;
      const h = isMortar ? 0.1 : n * 0.72 + 0.25;
      const i = y * size + x;
      height[i] = quantize(h, 4, x, y, 0.2);

      const o = i * 4;
      if (isMortar) {
        albedo[o] = 74;
        albedo[o + 1] = 66;
        albedo[o + 2] = 82;
      } else if (moss) {
        albedo[o] = 116;
        albedo[o + 1] = 148;
        albedo[o + 2] = 84;
      } else {
        const q = quantize(h, ramp.length, x, y, 0.14);
        const idx = Math.round(q * (ramp.length - 1));
        albedo[o] = ramp[idx][0];
        albedo[o + 1] = ramp[idx][1];
        albedo[o + 2] = ramp[idx][2];
      }
      albedo[o + 3] = 255;

      const rv = Math.round((isMortar ? 0.96 : moss ? 0.9 : 0.72) * 255);
      rough[o] = rv;
      rough[o + 1] = rv;
      rough[o + 2] = rv;
      rough[o + 3] = 255;
    }
  }

  const map = makePixelColorTex(albedo, size, repeat);
  const normalMap = buildNormalFromHeight(height, size, 2.0, repeat);
  const roughnessMap = makePixelDataTex(rough, size, repeat);

  return {
    map,
    normalMap,
    roughnessMap,
    dispose: () => {
      map.dispose();
      normalMap.dispose();
      roughnessMap.dispose();
    },
  };
}

/**
 * Crisp pixel-art water ripple normal map (64x64 NearestFilter).
 */
export function createWaterNormalMap(_maxAniso: number): THREE.DataTexture {
  const size = 64;
  const height = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      const w1 = fbmTileable(u, v, 4, 2, 41.2);
      const w2 = Math.sin((u * 4 + v * 2) * Math.PI * 2) * 0.16;
      height[y * size + x] = quantize(w1 * 0.78 + w2, 5, x, y, 0.35);
    }
  }
  return buildNormalFromHeight(height, size, 1.4, 4);
}

/**
 * Luminous crisp pixel-art cherry blossom twig cluster (128x128 alpha-cutout NearestFilter)
 * featuring layered pink/cream pixel flowers, golden centers, and dark plum twigs!
 */
export function createBlossomSprigTexture(_maxAniso: number): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, size, size);

  const rand = (n: number) => {
    const s = Math.sin(n * 127.1 + 31.7) * 43758.5453;
    return s - Math.floor(s);
  };

  const pxRect = (x: number, y: number, w: number, h: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  };

  // Delicate pixel twigs radiating from cluster base
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.4;
    for (let s = 0; s < 16; s++) {
      const d = s * 2.5;
      pxRect(size / 2 + Math.cos(a) * d, size / 2 + 4 + Math.sin(a) * d * 0.8, 3, 3, '#5a303a');
    }
  }

  // Pixel-stamped lush sakura blossoms with warm highlights & crisp depth
  const drawPixelFlower = (cx: number, cy: number, r: number, tone: number) => {
    const petalHi = tone > 0.62 ? '#fff4f9' : tone > 0.28 ? '#ffd8ea' : '#ffb8d6';
    const petalMid = tone > 0.62 ? '#ffd2e6' : tone > 0.28 ? '#ffa8cd' : '#f282b2';
    const petalSh = tone > 0.62 ? '#f59bc1' : '#e06798';

    // Subtle dark-rose rim under-silhouette for pixel-art pop
    for (let p = 0; p < 5; p++) {
      const a = (p / 5) * Math.PI * 2 + tone * 2;
      const px = cx + Math.cos(a) * r * 0.62;
      const py = cy + Math.sin(a) * r * 0.62;
      pxRect(px - r * 0.46, py - r * 0.46, r * 0.92, r * 0.92, '#7d3354');
    }

    // 5 bright rounded pixel petals
    for (let p = 0; p < 5; p++) {
      const a = (p / 5) * Math.PI * 2 + tone * 2;
      const px = cx + Math.cos(a) * r * 0.6;
      const py = cy + Math.sin(a) * r * 0.6;
      const col = py < cy ? petalHi : py < cy + r * 0.2 ? petalMid : petalSh;
      pxRect(px - r * 0.36, py - r * 0.36, r * 0.72, r * 0.72, col);
      // Bright sunward corner pixel highlight
      if (py <= cy) {
        pxRect(px - r * 0.22, py - r * 0.28, Math.max(2, r * 0.28), Math.max(2, r * 0.28), '#ffffff');
      }
    }

    // Rose center & golden pollen pixel
    pxRect(cx - 2.5, cy - 2.5, 5, 5, '#d64c7d');
    pxRect(cx - 1, cy - 1, 2, 2, '#ffe990');
  };

  // Back shadowed blossoms first, bright sunlit blossoms on top
  for (let i = 0; i < 32; i++) {
    const rad = Math.sqrt(rand(i * 11 + 1)) * 44;
    const ang = rand(i * 11 + 2) * Math.PI * 2;
    const cx = size / 2 + Math.cos(ang) * rad;
    const cy = size / 2 + Math.sin(ang) * rad * 0.86;
    const flowerR = 7 + rand(i * 11 + 3) * 5.5;
    const tone = i < 10 ? 0.15 : i < 22 ? 0.5 : 0.85;
    drawPixelFlower(cx, cy, flowerR, tone);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = false;
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Crisp pixel-art anime face texture (128x128 NearestFilter) for the 3D elf mage head:
 * calm jade-teal eyes with white catchlights, soft rosy blush, delicate nose, knowing smile.
 */
export function createMageFaceTexture(_maxAniso: number): THREE.CanvasTexture {
  const w = 128;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;

  // Warm fair porcelain anime skin
  ctx.fillStyle = '#f5e2d8';
  ctx.fillRect(0, 0, w, h);

  // Soft pixel cheek blush beneath outer eyes
  ctx.fillStyle = '#f0a4b0';
  ctx.fillRect(18, 78, 16, 6);
  ctx.fillRect(94, 78, 16, 6);

  // Crisp pixel jade-teal eyes proportioned for the full voxel cube face
  const drawPixelEye = (cx: number, cy: number) => {
    // Upper dark lash line
    ctx.fillStyle = '#2a1c34';
    ctx.fillRect(cx - 16, cy - 10, 32, 6);
    ctx.fillRect(cx - 18, cy - 6, 4, 4);
    ctx.fillRect(cx + 14, cy - 6, 4, 4);
    // Sclera
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(cx - 14, cy - 4, 28, 18);
    // Jade-teal iris
    ctx.fillStyle = '#1b585c';
    ctx.fillRect(cx - 8, cy - 4, 16, 6);
    ctx.fillStyle = '#389e92';
    ctx.fillRect(cx - 8, cy + 2, 16, 7);
    ctx.fillStyle = '#8ee0d4';
    ctx.fillRect(cx - 6, cy + 9, 12, 5);
    // Deep pupil + sparkling catchlight pixels
    ctx.fillStyle = '#132a2e';
    ctx.fillRect(cx - 4, cy + 1, 8, 7);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(cx - 8, cy - 2, 6, 5);
    ctx.fillRect(cx + 4, cy + 8, 3, 3);
    // Soft lower lash hint
    ctx.fillStyle = '#6c5068';
    ctx.fillRect(cx - 10, cy + 14, 20, 2);
    // Delicate silver-lavender brow
    ctx.fillStyle = '#888da8';
    ctx.fillRect(cx - 14, cy - 20, 28, 4);
  };

  drawPixelEye(36, 58);
  drawPixelEye(92, 58);

  // Tiny subtle nose pixel
  ctx.fillStyle = '#cfa094';
  ctx.fillRect(62, 82, 4, 4);

  // Gentle knowing pixel smile
  ctx.fillStyle = '#8a4c58';
  ctx.fillRect(52, 99, 24, 4);
  ctx.fillRect(48, 96, 4, 3);
  ctx.fillRect(76, 96, 4, 3);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = false;
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Striped charcoal-and-ivory vest texture (NearestFilter pixel art).
 */
export function createStripedVestTexture(): THREE.CanvasTexture {
  const size = 32;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  for (let y = 0; y < size; y += 4) {
    ctx.fillStyle = (y / 4) % 2 === 0 ? '#2b2d38' : '#f4f0f5';
    ctx.fillRect(0, y, size, 4);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.generateMipmaps = false;
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  return tex;
}
