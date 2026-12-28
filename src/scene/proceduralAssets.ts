import * as THREE from 'three';

export const WATER_LEVEL = 0.08;

/**
 * Rolling golden-hour valley heightfield:
 * - Raised heroic knoll centered at (0, 0) where the carved stone dais & 3D mage stand
 * - Shallow oval mirror pond curving gracefully right in front (centered around z = 8.4)
 * - Sweeping amphitheater hillsides framing the sunset horizon
 */
export function groundHeightAt(x: number, z: number): number {
  const r2 = x * x + z * z;
  const r = Math.sqrt(r2);

  // Raised central dais knoll
  const knoll = Math.exp(-r2 / 38) * 1.12;

  // Natural sweeping valley perimeter hills
  const rimRise = Math.pow(Math.max(0, r - 18) / 36, 1.55) * 4.2;

  // Gentle organic meadow ripples flattened right under dais
  const flattenNearCenter = THREE.MathUtils.smoothstep(r, 2.2, 10.0);
  const undulation =
    (Math.sin(x * 0.085 + 0.4) * Math.cos(z * 0.075 - 0.3) * 0.78 +
      Math.sin(x * 0.18 - z * 0.14) * 0.28) *
    flattenNearCenter;

  // Serene foreground mirror pond depression reflecting the sunset, sakura trees & 3D mage
  const px = x / 9.8;
  const pz = (z - 8.6) / 4.8;
  const pondDist = px * px + pz * pz;
  const pondCarve = pondDist < 1.35 ? Math.pow(Math.max(0, 1.35 - pondDist), 1.45) * 1.15 : 0;

  // Distant sunset mountain flanks keeping the blazing sun gap open
  const flankMask = Math.min(1, Math.abs(x) / 26);
  const backRidge = z < -28 ? Math.min(5.8, (-z - 28) * 0.14) * (0.28 + 0.72 * flankMask) : 0;

  return knoll + 0.32 + undulation + rimRise * (0.45 + 0.55 * flankMask) + backRidge - pondCarve;
}

export function createSoftGlowTexture(
  innerColor = 'rgba(255, 240, 200, 1)',
  midColor = 'rgba(255, 175, 130, 0.45)',
  outerColor = 'rgba(255, 130, 140, 0)',
): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, innerColor);
  grad.addColorStop(0.32, midColor);
  grad.addColorStop(1, outerColor);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = false;
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  return tex;
}

export function createMagicCircleTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  const cx = size / 2;
  const cy = size / 2;

  ctx.clearRect(0, 0, size, size);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = '#ffffff';
  ctx.fillStyle = '#ffffff';

  const ring = (r: number, width: number, alpha = 1) => {
    ctx.globalAlpha = alpha;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
  };

  ring(116, 2.2, 0.96);
  ring(102, 1.8, 0.92);
  ring(72, 1.8, 0.88);
  ring(45, 1.5, 0.82);
  ring(26, 1.4, 0.78);

  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    ctx.globalAlpha = i % 4 === 0 ? 0.95 : 0.55;
    ctx.lineWidth = i % 4 === 0 ? 1.8 : 1;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 102, Math.sin(a) * 102);
    ctx.lineTo(Math.cos(a) * (i % 4 === 0 ? 115 : 109), Math.sin(a) * (i % 4 === 0 ? 115 : 109));
    ctx.stroke();
  }

  const drawPolygon = (sides: number, r: number, rot: number, lw: number, alpha: number) => {
    ctx.globalAlpha = alpha;
    ctx.lineWidth = lw;
    ctx.beginPath();
    for (let i = 0; i <= sides; i++) {
      const a = rot + (i / sides) * Math.PI * 2;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  };

  drawPolygon(4, 96, 0, 1.8, 0.88);
  drawPolygon(4, 96, Math.PI / 4, 1.8, 0.88);
  drawPolygon(6, 70, 0, 1.5, 0.78);
  drawPolygon(6, 70, Math.PI / 6, 1.5, 0.78);

  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.save();
    ctx.rotate(a);
    ctx.globalAlpha = 0.85;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, -28);
    ctx.lineTo(10, -52);
    ctx.lineTo(0, -70);
    ctx.lineTo(-10, -52);
    ctx.closePath();
    ctx.stroke();
    ctx.fillRect(-2.5, -99, 5, 5);
    ctx.restore();
  }

  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = false;
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  return tex;
}

export function createPetalTexture(): THREE.CanvasTexture {
  const size = 16;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, size, size);

  // Crisp pixel-art notched sakura petal
  const rows = [
    '..###...###..',
    '.#####.#####.',
    '#############',
    '#####***#####',
    '.####***####.',
    '..###+++###..',
    '...##+++##...',
    '....#####....',
    '.....###.....',
  ];
  const ox = 1;
  const oy = 3;
  for (let y = 0; y < rows.length; y++) {
    const row = rows[y];
    for (let x = 0; x < row.length; x++) {
      const ch = row[x];
      if (ch === '.') continue;
      ctx.fillStyle = ch === '*' ? '#fff7fa' : ch === '+' ? '#ffd1e5' : '#ff9bc3';
      ctx.fillRect(ox + x, oy + y, 1, 1);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = false;
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  return tex;
}
