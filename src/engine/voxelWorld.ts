import * as THREE from 'three';
import { BiomePreset, ChunkCoord } from '../types/oxreplay';

export const CHUNK_WORLD_SIZE = 8; // compact world scale (1 chunk = 8 units in WebGL preview for smooth 32-chunk view)
const CELLS_PER_CHUNK = 4; // 4x4 high-readability voxel columns per chunk
const BLOCK_SIZE = CHUNK_WORLD_SIZE / CELLS_PER_CHUNK;

export interface VoxelPalette {
  skyDay: number;
  skyShader: number;
  fogDay: number;
  fogShader: number;
  sunDay: number;
  sunShader: number;
  hemiSky: number;
  hemiGround: number;
  waterColor: number;
  waterLevel: number;
}

export function getBiomePalette(biome: BiomePreset): VoxelPalette {
  if (biome === 'harbor') {
    return {
      skyDay: 0x1d293d,
      skyShader: 0x131d31,
      fogDay: 0x1d293d,
      fogShader: 0x152238,
      sunDay: 0xffd5a0,
      sunShader: 0xffb86b,
      hemiSky: 0x6287b8,
      hemiGround: 0x1a1e29,
      waterColor: 0x16446b,
      waterLevel: 2.2,
    };
  }
  if (biome === 'canyon') {
    return {
      skyDay: 0x5c473e,
      skyShader: 0x3b2c2d,
      fogDay: 0x6c5145,
      fogShader: 0x4b3532,
      sunDay: 0xffe4bc,
      sunShader: 0xffa85a,
      hemiSky: 0xc29e88,
      hemiGround: 0x42241a,
      waterColor: 0x2b5f6c,
      waterLevel: 0.4,
    };
  }
  return {
    skyDay: 0x2d435c,
    skyShader: 0x1d273b,
    fogDay: 0x334963,
    fogShader: 0x232d42,
    sunDay: 0xfff0d6,
    sunShader: 0xffc684,
    hemiSky: 0x9ab4d4,
    hemiGround: 0x2b362b,
    waterColor: 0x21577a,
    waterLevel: 1.6,
  };
}

// Deterministic pseudo-random helper
function hash2D(x: number, z: number): number {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

export function sampleTerrainHeight(wx: number, wz: number, biome: BiomePreset): number {
  const dist = Math.hypot(wx, wz);
  if (biome === 'alpine') {
    const ridge = Math.sin(wx * 0.08) * Math.cos(wz * 0.08) * 3.8;
    const peak = Math.max(0, 1 - dist / 24) * 9.5;
    const detail = Math.sin(wx * 0.24 + wz * 0.17) * 1.1;
    const outer = Math.sin(dist * 0.09) * 2.2;
    return Math.round((2 + peak + ridge + detail + outer) * 0.5) * 2;
  }
  if (biome === 'harbor') {
    const basin = dist < 14 ? -1.4 : (dist - 14) * 0.18;
    const hills = Math.sin(wx * 0.11) * Math.cos(wz * 0.09) * 2.2;
    const coast = Math.max(0.2, 2.8 + basin + hills);
    return Math.round(coast * 0.5) * 2;
  }
  // canyon
  const channel = Math.abs(wx * 0.75 + Math.sin(wz * 0.08) * 6);
  const mesa = channel < 7 ? 0.5 : Math.min(11, (channel - 7) * 0.85);
  const step = Math.floor(mesa / 2) * 2;
  const strata = Math.sin(wz * 0.14) * 1.2;
  return Math.max(0, Math.round((step + strata) * 0.5) * 2);
}

function getBlockColor(
  biome: BiomePreset,
  height: number,
  wx: number,
  wz: number
): { hex: number; roughness: number } {
  const jitter = (hash2D(wx, wz) - 0.5) * 0.06;
  const baseColor = new THREE.Color();

  if (biome === 'alpine') {
    if (height >= 12) baseColor.setHex(0xdce6f2); // snow
    else if (height >= 8) baseColor.setHex(0x7c8491); // stone
    else if (height >= 3) baseColor.setHex(0x4d7346); // pine grass
    else baseColor.setHex(0x6e6a60); // gravel
    baseColor.offsetHSL(0, 0, jitter);
    return { hex: baseColor.getHex(), roughness: height >= 12 ? 0.72 : 0.92 };
  }

  if (biome === 'harbor') {
    if (height <= 2.2) baseColor.setHex(0x8e7c5d); // sand/shore
    else if (height >= 6) baseColor.setHex(0x6b7280); // cobblestone ridge
    else baseColor.setHex(0x47684b); // coastal turf
    baseColor.offsetHSL(0, 0, jitter);
    return { hex: baseColor.getHex(), roughness: 0.88 };
  }

  // canyon
  if (height >= 9) baseColor.setHex(0xb85e3a);
  else if (height >= 5) baseColor.setHex(0xc97648);
  else if (height >= 2) baseColor.setHex(0x9d4b31);
  else baseColor.setHex(0x6b5c4d);
  baseColor.offsetHSL(0, 0, jitter);
  return { hex: baseColor.getHex(), roughness: 0.95 };
}

export function createProceduralBlockTexture(renderer: THREE.WebGLRenderer): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#e5e7eb';
  ctx.fillRect(0, 0, 64, 64);

  // Subtle Minecraft-inspired pixel noise shading for authentic tactile block readability
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const n = hash2D(x * 3.1, y * 5.7);
      const shade = 212 + Math.floor((n - 0.5) * 42);
      ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
      ctx.fillRect(x * 4, y * 4, 4, 4);
    }
  }
  ctx.strokeStyle = 'rgba(0,0,0,0.09)';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, 62, 62);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return tex;
}

export function buildVoxelPlayerRig(): THREE.Group {
  const group = new THREE.Group();
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xe6b89c, roughness: 0.78 });
  const jacketMat = new THREE.MeshStandardMaterial({
    color: 0x2563eb,
    roughness: 0.62,
    metalness: 0.08,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x7c3aed,
    roughness: 0.35,
    metalness: 0.45,
  });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 });
  const bootMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.42,
    metalness: 0.25,
  });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x291f1a, roughness: 0.88 });
  const visorMat = new THREE.MeshStandardMaterial({
    color: 0x93c5fd,
    roughness: 0.2,
    metalness: 0.85,
  });

  // Boots + Legs (bottom-center grounded at y=0)
  const legGeo = new THREE.BoxGeometry(0.42, 1.05, 0.42);
  const bootGeo = new THREE.BoxGeometry(0.44, 0.22, 0.48);
  const leftLeg = new THREE.Mesh(legGeo, pantsMat);
  leftLeg.position.set(-0.24, 0.62, 0);
  leftLeg.castShadow = true;
  const leftBoot = new THREE.Mesh(bootGeo, bootMat);
  leftBoot.position.set(-0.24, 0.11, 0.03);
  leftBoot.castShadow = true;

  const rightLeg = new THREE.Mesh(legGeo, pantsMat);
  rightLeg.position.set(0.24, 0.62, 0);
  rightLeg.castShadow = true;
  const rightBoot = new THREE.Mesh(bootGeo, bootMat);
  rightBoot.position.set(0.24, 0.11, 0.03);
  rightBoot.castShadow = true;

  // Torso + replay camera backpack
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.15, 0.52), jacketMat);
  torso.position.set(0, 1.72, 0);
  torso.castShadow = true;

  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.99, 0.14, 0.56), trimMat);
  belt.position.set(0, 1.24, 0);

  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.72, 0.26), bootMat);
  pack.position.set(0, 1.74, -0.36);
  pack.castShadow = true;

  // Arms
  const armGeo = new THREE.BoxGeometry(0.36, 1.02, 0.36);
  const leftArm = new THREE.Mesh(armGeo, jacketMat);
  leftArm.name = 'leftArm';
  leftArm.position.set(-0.68, 1.7, 0);
  leftArm.castShadow = true;

  const rightArm = new THREE.Mesh(armGeo, jacketMat);
  rightArm.name = 'rightArm';
  rightArm.position.set(0.68, 1.7, 0);
  rightArm.castShadow = true;

  // Head + hair + headset lens
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.86, 0.86), skinMat);
  head.position.set(0, 2.75, 0);
  head.castShadow = true;

  const hair = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.28, 0.9), hairMat);
  hair.position.set(0, 3.08, -0.02);

  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.16, 0.14), visorMat);
  visor.position.set(0, 2.78, 0.42);

  group.add(
    leftLeg,
    leftBoot,
    rightLeg,
    rightBoot,
    torso,
    belt,
    pack,
    leftArm,
    rightArm,
    head,
    hair,
    visor
  );
  return group;
}

export function buildLandmarksGroup(biome: BiomePreset): THREE.Group {
  const group = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.86 });
  const darkStoneMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.78 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.6 });
  const lanternMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.5,
    roughness: 0.3,
  });

  if (biome === 'alpine') {
    const baseY = sampleTerrainHeight(0, 0, biome);
    const keep = new THREE.Mesh(new THREE.BoxGeometry(10, 12, 10), stoneMat);
    keep.position.set(0, baseY + 4, 0);
    keep.castShadow = true;
    keep.receiveShadow = true;
    group.add(keep);

    const spirePositions: [number, number, number][] = [
      [-5, 7, -5],
      [5, 7, -5],
      [-5, 7, 5],
      [5, 7, 5],
    ];
    for (const [sx, h, sz] of spirePositions) {
      const tower = new THREE.Mesh(new THREE.BoxGeometry(3.2, h + 10, 3.2), darkStoneMat);
      tower.position.set(sx, baseY + h * 0.5, sz);
      tower.castShadow = true;
      const cap = new THREE.Mesh(new THREE.ConeGeometry(2.6, 4.2, 4), roofMat);
      cap.rotation.y = Math.PI / 4;
      cap.position.set(sx, baseY + h + 7.1, sz);
      cap.castShadow = true;
      const beacon = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.8, 0.8), lanternMat);
      beacon.position.set(sx, baseY + h + 2.5, sz + 1.45);
      group.add(tower, cap, beacon);
    }
  } else if (biome === 'harbor') {
    const baseY = sampleTerrainHeight(8, -6, biome);
    const lighthouse = new THREE.Mesh(new THREE.BoxGeometry(4.2, 15, 4.2), stoneMat);
    lighthouse.position.set(8, Math.max(2, baseY) + 7.5, -6);
    lighthouse.castShadow = true;
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(3.0, 2.4, 3.0), lanternMat);
    lamp.position.set(8, Math.max(2, baseY) + 16, -6);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(3.2, 3.4, 4), darkStoneMat);
    cap.rotation.y = Math.PI / 4;
    cap.position.set(8, Math.max(2, baseY) + 18.8, -6);
    group.add(lighthouse, lamp, cap);

    // Wooden dock pier
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x5c3d2e, roughness: 0.9 });
    const pier = new THREE.Mesh(new THREE.BoxGeometry(16, 0.8, 4.2), woodMat);
    pier.position.set(-2, 2.7, 2);
    pier.receiveShadow = true;
    group.add(pier);
    for (let i = -7; i <= 7; i += 4.5) {
      const lampPost = new THREE.Mesh(new THREE.BoxGeometry(0.4, 2.4, 0.4), darkStoneMat);
      lampPost.position.set(i - 2, 4.1, 3.6);
      const glow = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.6, 0.6), lanternMat);
      glow.position.set(i - 2, 5.4, 3.6);
      group.add(lampPost, glow);
    }
  } else {
    // Monumental viaduct bridge
    const deck = new THREE.Mesh(new THREE.BoxGeometry(42, 1.6, 5.6), stoneMat);
    deck.position.set(0, 10.2, 0);
    deck.castShadow = true;
    deck.receiveShadow = true;
    group.add(deck);
    for (let x = -16; x <= 16; x += 8) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(2.8, 12, 4.6), darkStoneMat);
      pillar.position.set(x, 4.5, 0);
      pillar.castShadow = true;
      group.add(pillar);
    }
  }

  return group;
}

export interface ChunkMeshBuildResult {
  group: THREE.Group;
  renderedChunkCount: number;
  missingChunkCount: number;
  dispose: () => void;
}

export function buildRecordedChunkWorld(
  biome: BiomePreset,
  capturedChunks: ChunkCoord[],
  previouslyCapturedChunks: ChunkCoord[],
  replayRenderDistance: number,
  showUnavailableBounds: boolean,
  blockTexture: THREE.CanvasTexture
): ChunkMeshBuildResult {
  const group = new THREE.Group();
  const capturedSet = new Set(capturedChunks.map((c) => `${c.cx},${c.cz}`));
  const prevSet = new Set(previouslyCapturedChunks.map((c) => `${c.cx},${c.cz}`));

  const visibleChunks: ChunkCoord[] = [];
  let missingCount = 0;

  // Determine which captured chunks fall inside the active replay render distance
  const effectiveRadius = Math.min(replayRenderDistance, 14); // preview radius cap for crisp 60fps WebGL
  for (let cx = -effectiveRadius; cx <= effectiveRadius; cx++) {
    for (let cz = -effectiveRadius; cz <= effectiveRadius; cz++) {
      if (Math.hypot(cx, cz) > effectiveRadius + 0.35) continue;
      const key = `${cx},${cz}`;
      if (capturedSet.has(key) || prevSet.has(key)) {
        visibleChunks.push({ cx, cz });
      } else {
        missingCount++;
      }
    }
  }

  const maxInstances = Math.max(1, visibleChunks.length * CELLS_PER_CHUNK * CELLS_PER_CHUNK);
  const blockGeo = new THREE.BoxGeometry(BLOCK_SIZE, 1, BLOCK_SIZE);
  const blockMat = new THREE.MeshStandardMaterial({
    map: blockTexture,
    roughness: 0.88,
    metalness: 0.04,
  });

  const mesh = new THREE.InstancedMesh(blockGeo, blockMat, maxInstances);
  mesh.castShadow = false;
  mesh.receiveShadow = true;

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  let instanceIdx = 0;

  // Pine / desert foliage accent instances
  const treeTransforms: { x: number; y: number; z: number; scale: number }[] = [];

  for (const chunk of visibleChunks) {
    const isPrev = !capturedSet.has(`${chunk.cx},${chunk.cz}`);
    const originX = chunk.cx * CHUNK_WORLD_SIZE;
    const originZ = chunk.cz * CHUNK_WORLD_SIZE;

    for (let ix = 0; ix < CELLS_PER_CHUNK; ix++) {
      for (let iz = 0; iz < CELLS_PER_CHUNK; iz++) {
        const wx = originX + (ix - CELLS_PER_CHUNK / 2 + 0.5) * BLOCK_SIZE;
        const wz = originZ + (iz - CELLS_PER_CHUNK / 2 + 0.5) * BLOCK_SIZE;
        const h = Math.max(0.8, sampleTerrainHeight(wx, wz, biome));

        dummy.position.set(wx, h * 0.5, wz);
        dummy.scale.set(1, h, 1);
        dummy.updateMatrix();
        mesh.setMatrixAt(instanceIdx, dummy.matrix);

        const colInfo = getBlockColor(biome, h, wx, wz);
        color.setHex(colInfo.hex);
        if (isPrev) {
          // Slightly desaturated tint for previously captured chunks
          color.lerp(new THREE.Color(0x475569), 0.35);
        }
        mesh.setColorAt(instanceIdx, color);
        instanceIdx++;

        if (
          biome !== 'canyon' &&
          h >= 3.2 &&
          h < 10 &&
          Math.hypot(wx, wz) > 8 &&
          hash2D(wx * 1.9, wz * 2.3) > 0.87
        ) {
          treeTransforms.push({ x: wx, y: h, z: wz, scale: 0.8 + hash2D(wx, wz) * 0.4 });
        }
      }
    }
  }

  mesh.count = instanceIdx;
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.computeBoundingSphere();
  group.add(mesh);

  // Add subtle trees
  const disposables: { dispose: () => void }[] = [blockGeo, blockMat];
  if (treeTransforms.length > 0) {
    const trunkGeo = new THREE.BoxGeometry(0.45, 2.2, 0.45);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4b3222, roughness: 0.94 });
    const leafGeo = new THREE.ConeGeometry(1.3, 3.2, 4);
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x264b33, roughness: 0.9 });
    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeTransforms.length);
    const leaves = new THREE.InstancedMesh(leafGeo, leafMat, treeTransforms.length);
    leaves.castShadow = true;

    treeTransforms.forEach((tr, i) => {
      dummy.position.set(tr.x, tr.y + 1.1 * tr.scale, tr.z);
      dummy.scale.set(tr.scale, tr.scale, tr.scale);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);

      dummy.position.set(tr.x, tr.y + 3.0 * tr.scale, tr.z);
      dummy.rotation.set(0, Math.PI / 4, 0);
      dummy.updateMatrix();
      leaves.setMatrixAt(i, dummy.matrix);
    });
    trunks.instanceMatrix.needsUpdate = true;
    leaves.instanceMatrix.needsUpdate = true;
    trunks.computeBoundingSphere();
    leaves.computeBoundingSphere();
    group.add(trunks, leaves);
    disposables.push(trunkGeo, trunkMat, leafGeo, leafMat);
  }

  // Water plane
  const palette = getBiomePalette(biome);
  const waterSize = effectiveRadius * CHUNK_WORLD_SIZE * 2.15;
  const waterGeo = new THREE.PlaneGeometry(waterSize, waterSize);
  const waterMat = new THREE.MeshStandardMaterial({
    color: palette.waterColor,
    roughness: 0.16,
    metalness: 0.25,
    transparent: true,
    opacity: 0.82,
  });
  const water = new THREE.Mesh(waterGeo, waterMat);
  water.rotation.x = -Math.PI / 2;
  water.position.y = palette.waterLevel;
  water.receiveShadow = true;
  group.add(water);
  disposables.push(waterGeo, waterMat);

  // Honestly mark unavailable chunks inside the requested render distance with subtle dashed floor frames
  if (showUnavailableBounds) {
    const linePositions: number[] = [];
    const half = CHUNK_WORLD_SIZE * 0.48;
    const y = palette.waterLevel + 0.08;
    for (let cx = -effectiveRadius; cx <= effectiveRadius; cx++) {
      for (let cz = -effectiveRadius; cz <= effectiveRadius; cz++) {
        if (Math.hypot(cx, cz) > effectiveRadius + 0.35) continue;
        const key = `${cx},${cz}`;
        if (!capturedSet.has(key) && !prevSet.has(key)) {
          const x = cx * CHUNK_WORLD_SIZE;
          const z = cz * CHUNK_WORLD_SIZE;
          linePositions.push(
            x - half, y, z - half, x + half, y, z - half,
            x + half, y, z - half, x + half, y, z + half,
            x + half, y, z + half, x - half, y, z + half,
            x - half, y, z + half, x - half, y, z - half
          );
        }
      }
    }
    if (linePositions.length > 0) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(linePositions, 3));
      const mat = new THREE.LineBasicMaterial({
        color: 0x475569,
        transparent: true,
        opacity: 0.32,
      });
      const grid = new THREE.LineSegments(geo, mat);
      group.add(grid);
      disposables.push(geo, mat);
    }
  }

  return {
    group,
    renderedChunkCount: visibleChunks.length,
    missingChunkCount: missingCount,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
