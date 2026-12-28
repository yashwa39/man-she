import * as THREE from 'three';
import { createMageFaceTexture, createStripedVestTexture } from './pbrTextures';

export interface Mage3DRig {
  root: THREE.Group;
  upperBody: THREE.Group;
  staffPivot: THREE.Group;
  twinTailL: THREE.Group;
  twinTailR: THREE.Group;
  ribbonTail: THREE.Mesh;
  capelet: THREE.Group;
  gemAnchor: THREE.Object3D;
  gemMaterial: THREE.MeshPhysicalMaterial;
  dispose: () => void;
}

/**
 * Hand-crafted 3D Voxel / Pixel-Art Elf Mage modeled faithfully after the attached illustration:
 * - Crisp stepped voxel boots + dark slate tights grounded flush at y = 0
 * - Pleated white voxel coat skirt with brushed-gold hem voxels
 * - Dark belt & silver buckle voxels
 * - Striped inner vest panel + high mandarin collar + crimson brooch voxel
 * - Stepped gold-trimmed shoulder capelet + wide voxel bell sleeves & hands
 * - Cube voxel head with crisp pixel-art face on +Z (jade-teal eyes, blush, calm smile)
 * - Horizontal stepped pointy elf ears + dangling gold/crimson ruby earring voxels
 * - Layered silver-lavender voxel hair cap, bangs, side locks & swaying stepped twin-tail plumes
 * - Iconic diagonal voxel crimson staff with stepped gold crescent ring, fluttering ribbon & glowing ruby orb
 */
export function buildMage3D(maxAniso: number, castShadow: boolean): Mage3DRig {
  const disposables: { dispose: () => void }[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposables.push(m);
    return m;
  };

  // --- Calibrated PBR Voxel Materials (contrasting matte cloth/leather vs gleaming gold/ruby) ---
  const whiteCoatMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#ece6ec',
      roughness: 0.82,
      metalness: 0.02,
    }),
  );
  const goldTrimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#d4a64e',
      roughness: 0.24,
      metalness: 0.88,
    }),
  );
  const silverMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#c8cfdb',
      roughness: 0.26,
      metalness: 0.86,
    }),
  );
  const tightsMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#2a2f3e',
      roughness: 0.84,
      metalness: 0.04,
    }),
  );
  const bootMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#6e4934',
      roughness: 0.62,
      metalness: 0.06,
    }),
  );
  const bootSoleMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#34221a',
      roughness: 0.86,
      metalness: 0.02,
    }),
  );
  const beltMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#252733',
      roughness: 0.66,
      metalness: 0.08,
    }),
  );
  const vestTex = createStripedVestTexture();
  disposables.push(vestTex);
  const vestMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: vestTex,
      roughness: 0.82,
      metalness: 0.02,
    }),
  );
  const skinMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#f4dfd6',
      roughness: 0.68,
      metalness: 0.0,
    }),
  );
  const faceTex = createMageFaceTexture(maxAniso);
  disposables.push(faceTex);
  const faceMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: faceTex,
      roughness: 0.64,
      metalness: 0.0,
    }),
  );
  const hairMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#dad6ea',
      roughness: 0.5,
      metalness: 0.06,
      emissive: '#382e4d',
      emissiveIntensity: 0.12,
    }),
  );
  const hairShadowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#bfb9d4',
      roughness: 0.58,
      metalness: 0.04,
      emissive: '#2c223f',
      emissiveIntensity: 0.08,
    }),
  );
  const staffWoodMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#6b1922',
      roughness: 0.38,
      metalness: 0.14,
    }),
  );
  const ribbonMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#a62230',
      roughness: 0.72,
      metalness: 0.05,
    }),
  );
  const gemMaterial = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#c41226',
      emissive: '#ff2842',
      emissiveIntensity: 0.85,
      roughness: 0.1,
      metalness: 0.14,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      ior: 1.77,
    }),
  );

  // Shared helper creating a crisp voxel box block positioned in local coordinates
  const addBox = (
    parent: THREE.Object3D,
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material | THREE.Material[],
    shadows = true,
  ): THREE.Mesh => {
    const mesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, h, d)), mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = shadows && castShadow;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };

  const root = new THREE.Group();

  // --- 1. Stepped Voxel Legs & Cuffed Knee-High Chestnut Boots (flush at y = 0) ---
  const buildLeg = (side: number, zOff: number) => {
    const legG = new THREE.Group();
    legG.position.set(side * 0.21, 0, zOff);

    // Boot sole resting squarely on dais y = 0
    addBox(legG, 0.28, 0.1, 0.42, 0, 0.05, 0.06, bootSoleMat);
    // Boot toe & lower foot voxel
    addBox(legG, 0.26, 0.14, 0.36, 0, 0.17, 0.08, bootMat);
    // Ankle & shin voxel shaft
    addBox(legG, 0.24, 0.34, 0.26, 0, 0.4, 0, bootMat);
    // Upper calf shaft
    addBox(legG, 0.28, 0.26, 0.3, 0, 0.7, 0, bootMat);
    // Folded boot cuff rim
    addBox(legG, 0.34, 0.1, 0.36, 0, 0.87, 0, bootMat);
    // Dark slate tights thigh
    addBox(legG, 0.24, 0.56, 0.26, 0, 1.18, 0, tightsMat);

    return legG;
  };
  root.add(buildLeg(-1, 0.05));
  root.add(buildLeg(1, -0.05));

  // --- 2. Flared Stepped Voxel Coat Skirt with Crisp Gold Hem ---
  // Tier 1 (bottom wide pleated hem)
  addBox(root, 1.44, 0.12, 1.16, 0, 1.28, 0, goldTrimMat);
  // Subtle front/back/side pleat voxels for genuine pixel-art depth
  for (const sx of [-0.46, 0, 0.46]) {
    addBox(root, 0.28, 0.12, 1.26, sx, 1.28, 0, goldTrimMat);
    addBox(root, 0.28, 0.24, 1.22, sx, 1.46, 0, whiteCoatMat);
  }
  // Tier 2 (lower coat skirt)
  addBox(root, 1.38, 0.24, 1.12, 0, 1.46, 0, whiteCoatMat);
  // Tier 3 (mid skirt)
  addBox(root, 1.16, 0.24, 0.94, 0, 1.7, 0, whiteCoatMat);
  // Tier 4 (upper skirt tapering to waist)
  addBox(root, 0.9, 0.22, 0.72, 0, 1.92, 0, whiteCoatMat);

  // --- 3. Waist Belt & Metallic Silver Buckle ---
  addBox(root, 0.76, 0.12, 0.62, 0, 2.04, 0, beltMat);
  addBox(root, 0.2, 0.16, 0.08, 0, 2.04, 0.32, silverMat);
  addBox(root, 0.08, 0.08, 0.09, 0, 2.04, 0.325, beltMat);

  // --- 4. Upper Body Pivot (breathing & casting lean) ---
  const upperBody = new THREE.Group();
  upperBody.position.set(0, 2.06, 0);
  root.add(upperBody);

  // White voxel torso bodice
  addBox(upperBody, 0.68, 0.64, 0.5, 0, 0.34, 0, whiteCoatMat);
  // Striped charcoal-ivory vest peeking down front center
  addBox(upperBody, 0.26, 0.6, 0.08, 0, 0.34, 0.23, vestMat);
  // Crisp vertical gold placket trim flanking the vest
  addBox(upperBody, 0.07, 0.62, 0.09, -0.15, 0.34, 0.24, goldTrimMat);
  addBox(upperBody, 0.07, 0.62, 0.09, 0.15, 0.34, 0.24, goldTrimMat);

  // High mandarin collar + gold top ring + crimson brooch gem voxel
  addBox(upperBody, 0.36, 0.14, 0.32, 0, 0.71, 0, whiteCoatMat);
  addBox(upperBody, 0.38, 0.05, 0.34, 0, 0.78, 0, goldTrimMat);
  addBox(upperBody, 0.09, 0.1, 0.08, 0, 0.7, 0.18, gemMaterial, false);

  // --- 5. Iconic Stepped Shoulder Capelet ---
  const capelet = new THREE.Group();
  capelet.position.set(0, 0.66, 0);
  upperBody.add(capelet);

  addBox(capelet, 0.96, 0.14, 0.66, 0, -0.02, -0.02, whiteCoatMat);
  addBox(capelet, 1.12, 0.16, 0.74, 0, -0.17, -0.03, whiteCoatMat);
  // Gold bottom trim border wrapping capelet
  addBox(capelet, 1.16, 0.08, 0.78, 0, -0.29, -0.03, goldTrimMat);
  // Front notched opening reveal showing striped vest
  addBox(capelet, 0.22, 0.2, 0.12, 0, -0.18, 0.34, vestMat);

  // --- 6. Stepped Voxel Arms with Gold-Trimmed Bell Sleeves ---
  const buildArm = (side: number, rotZ: number, rotX: number) => {
    const armG = new THREE.Group();
    armG.position.set(side * 0.44, 0.56, 0.02);
    armG.rotation.set(rotX, 0, rotZ);

    // Shoulder voxel
    addBox(armG, 0.24, 0.22, 0.24, 0, -0.1, 0, whiteCoatMat);
    // Flared mid sleeve
    addBox(armG, 0.3, 0.22, 0.3, 0, -0.32, 0, whiteCoatMat);
    // Gold upper cuff stripe
    addBox(armG, 0.34, 0.07, 0.34, 0, -0.46, 0, goldTrimMat);
    // White sleeve rim
    addBox(armG, 0.36, 0.08, 0.36, 0, -0.54, 0, whiteCoatMat);
    // Gold outer cuff border
    addBox(armG, 0.38, 0.08, 0.38, 0, -0.62, 0, goldTrimMat);
    // Pixel skin hand voxel gripping staff
    addBox(armG, 0.18, 0.16, 0.18, 0, -0.74, 0, skinMat);

    return armG;
  };
  upperBody.add(buildArm(-1, -0.42, -0.48));
  upperBody.add(buildArm(1, 0.54, -0.92));

  // --- 7. Voxel Head, Crisp Pixel Face, Pointy Elf Ears & Ruby Earrings ---
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.09, 0.02);
  upperBody.add(headGroup);

  // Neck voxel
  addBox(headGroup, 0.18, 0.18, 0.18, 0, -0.25, 0, skinMat);

  // Crisp cube anime voxel head: pixel-art face strictly on +Z front face!
  const headMaterials: THREE.Material[] = [
    skinMat,        // +X
    skinMat,        // -X
    hairMat,        // +Y (top hair)
    skinMat,        // -Y (chin)
    faceMat,        // +Z (crisp pixel eyes, blush, smile!)
    hairShadowMat,  // -Z (back hair)
  ];
  addBox(headGroup, 0.58, 0.56, 0.56, 0, 0.02, 0, headMaterials);

  // Stepped horizontal pointy voxel elf ears + dangling crimson ruby earrings
  for (const side of [-1, 1]) {
    addBox(headGroup, 0.14, 0.12, 0.1, side * 0.35, -0.02, -0.02, skinMat);
    addBox(headGroup, 0.14, 0.09, 0.08, side * 0.48, -0.01, -0.02, skinMat);
    addBox(headGroup, 0.1, 0.06, 0.06, side * 0.58, 0.01, -0.02, skinMat);

    // Gold earring stem + glowing crimson drop voxel
    addBox(headGroup, 0.04, 0.12, 0.04, side * 0.31, -0.15, 0.04, goldTrimMat, false);
    addBox(headGroup, 0.08, 0.12, 0.08, side * 0.31, -0.25, 0.04, gemMaterial, false);
  }

  // Layered silver-lavender voxel hair crown & back curtain
  addBox(headGroup, 0.66, 0.14, 0.64, 0, 0.32, -0.02, hairMat);
  addBox(headGroup, 0.56, 0.08, 0.52, 0, 0.4, -0.03, hairMat);
  addBox(headGroup, 0.64, 0.62, 0.16, 0, 0.0, -0.28, hairShadowMat);
  addBox(headGroup, 0.52, 0.24, 0.12, 0, -0.32, -0.26, hairShadowMat);

  // Crisp stepped forehead bangs framing her pixel eyes
  addBox(headGroup, 0.14, 0.16, 0.1, -0.22, 0.22, 0.29, hairMat);
  addBox(headGroup, 0.12, 0.22, 0.1, -0.09, 0.18, 0.3, hairMat);
  addBox(headGroup, 0.12, 0.18, 0.1, 0.04, 0.2, 0.3, hairMat);
  addBox(headGroup, 0.14, 0.22, 0.1, 0.17, 0.18, 0.3, hairMat);
  addBox(headGroup, 0.12, 0.16, 0.1, 0.26, 0.22, 0.28, hairMat);

  // Cheek-framing voxel side locks
  for (const side of [-1, 1]) {
    addBox(headGroup, 0.11, 0.44, 0.14, side * 0.3, 0.02, 0.18, hairMat);
    addBox(headGroup, 0.09, 0.22, 0.11, side * 0.28, -0.24, 0.16, hairMat);
  }

  // Iconic long stepped voxel twin-tail hair plumes (animated in sunset breeze!)
  const buildTwinTail = (side: number) => {
    const g = new THREE.Group();
    g.position.set(side * 0.32, 0.22, -0.14);

    // Dark hair tie voxel
    addBox(g, 0.14, 0.14, 0.14, 0, 0, 0, beltMat);

    // Stepped voxel chain fanning gracefully outward & downward like the reference art
    const segs: [number, number, number, number, number, number][] = [
      [0.2, 0.18, 0.18, side * 0.16, 0.04, -0.06],
      [0.22, 0.22, 0.2, side * 0.34, -0.04, -0.14],
      [0.22, 0.28, 0.2, side * 0.5, -0.24, -0.22],
      [0.2, 0.34, 0.18, side * 0.64, -0.5, -0.28],
      [0.18, 0.36, 0.16, side * 0.74, -0.8, -0.32],
      [0.15, 0.32, 0.14, side * 0.78, -1.08, -0.3],
      [0.11, 0.28, 0.11, side * 0.74, -1.32, -0.26],
      [0.08, 0.2, 0.08, side * 0.66, -1.5, -0.22],
    ];
    segs.forEach(([w, h, d, x, y, z], i) => {
      addBox(g, w, h, d, x, y, z, i % 3 === 1 ? hairShadowMat : hairMat);
    });

    // Inner wispy stepped sub-strand
    addBox(g, 0.13, 0.34, 0.13, side * 0.32, -0.44, -0.28, hairShadowMat);
    addBox(g, 0.11, 0.36, 0.11, side * 0.44, -0.76, -0.3, hairMat);
    addBox(g, 0.08, 0.26, 0.08, side * 0.48, -1.04, -0.26, hairShadowMat);

    return g;
  };
  const twinTailL = buildTwinTail(-1);
  const twinTailR = buildTwinTail(1);
  headGroup.add(twinTailL);
  headGroup.add(twinTailR);

  // --- 8. Iconic Diagonal Pixel-Art Crimson Staff & Stepped Gold Crescent ---
  const staffPivot = new THREE.Group();
  staffPivot.position.set(0.08, 0.18, 0.56);
  staffPivot.rotation.set(0.08, -0.12, -0.82);
  upperBody.add(staffPivot);

  // Crisp square voxel mahogany-red staff shaft
  addBox(staffPivot, 0.1, 3.32, 0.1, 0, 0.25, 0, staffWoodMat);
  // Gold bottom end ferrule cap
  addBox(staffPivot, 0.16, 0.12, 0.16, 0, -1.42, 0, goldTrimMat);
  addBox(staffPivot, 0.12, 0.12, 0.12, 0, -1.52, 0, goldTrimMat);
  // Gold top socket collar
  addBox(staffPivot, 0.18, 0.12, 0.18, 0, 1.88, 0, goldTrimMat);
  addBox(staffPivot, 0.14, 0.14, 0.14, 0, 1.98, 0, goldTrimMat);

  // Stepped pixel-art open gold crescent moon ring surrounding the floating ruby orb
  const crescentBlocks: [number, number][] = [
    [-0.36, 2.22],
    [-0.38, 2.34],
    [-0.34, 2.46],
    [-0.24, 2.58],
    [-0.12, 2.66],
    [0.0, 2.68],
    [0.12, 2.66],
    [0.24, 2.58],
    [0.34, 2.46],
    [0.38, 2.34],
    [0.34, 2.2],
    [0.24, 2.08],
    [-0.24, 2.08],
    [0.0, 2.02],
  ];
  crescentBlocks.forEach(([bx, by]) => {
    addBox(staffPivot, 0.12, 0.12, 0.12, bx, by, 0, goldTrimMat);
  });
  // Finial tooth voxels at crescent tips
  addBox(staffPivot, 0.08, 0.14, 0.08, -0.44, 2.18, 0, goldTrimMat);
  addBox(staffPivot, 0.08, 0.14, 0.08, 0.42, 2.16, 0, goldTrimMat);

  // Wrapped crimson ribbon sash beneath crescent + animated stepped pixel ribbon tail
  addBox(staffPivot, 0.16, 0.12, 0.16, 0, 1.78, 0, ribbonMat);

  const ribbonTail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.11, 0.3, 0.07)), ribbonMat);
  ribbonTail.position.set(0.12, 1.62, -0.02);
  ribbonTail.castShadow = castShadow;
  staffPivot.add(ribbonTail);
  addBox(ribbonTail, 0.1, 0.28, 0.06, 0.11, -0.22, -0.02, ribbonMat);
  addBox(ribbonTail, 0.08, 0.24, 0.05, 0.22, -0.44, -0.04, ribbonMat);

  // Glowing stepped voxel crimson ruby orb floating inside the gold crescent
  const gemAnchor = new THREE.Object3D();
  gemAnchor.position.set(0, 2.35, 0);
  staffPivot.add(gemAnchor);

  const coreGem = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, 0.28, 0.28)), gemMaterial);
  gemAnchor.add(coreGem);
  addBox(gemAnchor, 0.36, 0.18, 0.18, 0, 0, 0, gemMaterial, false);
  addBox(gemAnchor, 0.18, 0.36, 0.18, 0, 0, 0, gemMaterial, false);
  addBox(gemAnchor, 0.18, 0.18, 0.36, 0, 0, 0, gemMaterial, false);

  return {
    root,
    upperBody,
    staffPivot,
    twinTailL,
    twinTailR,
    ribbonTail,
    capelet,
    gemAnchor,
    gemMaterial,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
