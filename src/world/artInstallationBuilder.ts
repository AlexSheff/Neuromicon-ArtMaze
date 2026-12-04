import * as THREE from 'three';

export type ArtInstallationArchetype =
  | 'monumental_stele'
  | 'suspended_luminous'
  | 'sculptural_altar'
  | 'acoustic_resonance';

export interface PhysicalArtInstallationOptions {
  title: string;
  symbol: string;
  subtitle: string;
  imageUrl?: string;
  accentHex: string;
  secondaryHex: string;
  stoneHex?: string;
  archetype?: ArtInstallationArchetype;
  maxWidth?: number;
  maxHeight?: number;
  centerY?: number;
  mountGeneration: number;
  getCurrentGeneration: () => number;
  isInteractive?: boolean;
}

let sharedLightShaftTex: THREE.Texture | null = null;
let sharedSoftGlowTex: THREE.Texture | null = null;

export function getSharedLightShaftTexture(): THREE.Texture {
  if (sharedLightShaftTex) return sharedLightShaftTex;
  if (typeof document === 'undefined') {
    const tex = new THREE.DataTexture(new Uint8Array([255, 255, 255, 128]), 1, 1);
    tex.needsUpdate = true;
    tex.userData = { cachedSignage: true };
    sharedLightShaftTex = tex;
    return tex;
  }

  const w = 128;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Vertical beam fading at top and bottom, combined with horizontal Gaussian bell curve
  const imgData = ctx.createImageData(w, h);
  const data = imgData.data;
  for (let y = 0; y < h; y++) {
    const v = y / (h - 1);
    // Soft fade near bottom (v=1) and gentle feather at top (v=0)
    const vFade =
      Math.pow(Math.sin(Math.min(1, v) * Math.PI), 0.72) * (1 - v * 0.25);
    for (let x = 0; x < w; x++) {
      const u = (x / (w - 1)) * 2 - 1;
      const hFade = Math.exp(-u * u * 3.6);
      const alpha = Math.max(0, Math.min(255, Math.round(vFade * hFade * 210)));
      const idx = (y * w + x) * 4;
      data[idx] = 255;
      data[idx + 1] = 255;
      data[idx + 2] = 255;
      data[idx + 3] = alpha;
    }
  }
  ctx.putImageData(imgData, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearFilter;
  tex.userData = { cachedSignage: true };
  sharedLightShaftTex = tex;
  return tex;
}

export function getSharedSoftGlowTexture(): THREE.Texture {
  if (sharedSoftGlowTex) return sharedSoftGlowTex;
  if (typeof document === 'undefined') {
    const tex = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
    tex.needsUpdate = true;
    tex.userData = { cachedSignage: true };
    sharedSoftGlowTex = tex;
    return tex;
  }
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(
    size * 0.5,
    size * 0.5,
    4,
    size * 0.5,
    size * 0.5,
    size * 0.49
  );
  grad.addColorStop(0.0, 'rgba(255, 255, 255, 0.78)');
  grad.addColorStop(0.35, 'rgba(255, 255, 255, 0.32)');
  grad.addColorStop(0.75, 'rgba(255, 255, 255, 0.08)');
  grad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearFilter;
  tex.userData = { cachedSignage: true };
  sharedSoftGlowTex = tex;
  return tex;
}

export function clearSharedArtTextures(): void {
  if (sharedLightShaftTex) {
    if (sharedLightShaftTex.userData) {
      sharedLightShaftTex.userData.cachedSignage = false;
    }
    sharedLightShaftTex.dispose();
    sharedLightShaftTex = null;
  }
  if (sharedSoftGlowTex) {
    if (sharedSoftGlowTex.userData) {
      sharedSoftGlowTex.userData.cachedSignage = false;
    }
    sharedSoftGlowTex.dispose();
    sharedSoftGlowTex = null;
  }
}

export function mergeArtGeometries(
  geometries: THREE.BufferGeometry[]
): THREE.BufferGeometry {
  const nonIndexed = geometries.map((g) => {
    const ni = g.index ? g.toNonIndexed() : g.clone();
    g.dispose();
    return ni;
  });

  let totalVertices = 0;
  for (const g of nonIndexed) {
    const pos = g.getAttribute('position');
    if (pos) totalVertices += pos.count;
  }

  const positions = new Float32Array(totalVertices * 3);
  const normals = new Float32Array(totalVertices * 3);
  const uvs = new Float32Array(totalVertices * 2);

  let vOffset = 0;
  for (const g of nonIndexed) {
    const pos = g.getAttribute('position');
    const norm = g.getAttribute('normal');
    const uv = g.getAttribute('uv');
    if (pos) {
      positions.set(pos.array as ArrayLike<number>, vOffset * 3);
      if (norm && norm.count === pos.count) {
        normals.set(norm.array as ArrayLike<number>, vOffset * 3);
      }
      if (uv && uv.count === pos.count) {
        uvs.set(uv.array as ArrayLike<number>, vOffset * 2);
      }
      vOffset += pos.count;
    }
    g.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  return merged;
}

function createArtPlaceholderTexture(
  symbol: string,
  title: string,
  subtitle: string,
  accentHex: string
): THREE.Texture {
  if (typeof document === 'undefined') {
    const tex = new THREE.DataTexture(new Uint8Array([16, 20, 32, 255]), 1, 1);
    tex.needsUpdate = true;
    return tex;
  }

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(256, 230, 18, 256, 256, 320);
  grad.addColorStop(0, '#121b2d');
  grad.addColorStop(0.65, '#070b14');
  grad.addColorStop(1, '#04060b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  ctx.strokeStyle = `${accentHex}88`;
  ctx.lineWidth = 3;
  ctx.strokeRect(18, 18, 476, 476);

  ctx.textAlign = 'center';
  ctx.fillStyle = accentHex;
  ctx.font = '700 68px Georgia, serif';
  ctx.fillText(symbol || '◈', 256, 210);

  ctx.fillStyle = '#f5f0e6';
  ctx.font = '700 28px Georgia, serif';
  ctx.fillText((title || 'Artwork').slice(0, 26), 256, 286, 420);

  ctx.fillStyle = '#9db2cc';
  ctx.font = '500 18px sans-serif';
  ctx.fillText((subtitle || '').slice(0, 36), 256, 328, 420);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  return tex;
}

export function buildImageUrlCandidates(imageUrl: string): string[] {
  const rawFileName = imageUrl.split('/').pop()?.split('?')[0] || '';
  const base = (import.meta.env.BASE_URL || '/').replace(/\/$/, '');
  const candidates: string[] = [];
  if (rawFileName) {
    candidates.push(`/assets/art/${rawFileName}`);
    if (base) {
      candidates.push(`${base}/assets/art/${rawFileName}`);
    }
    candidates.push(`assets/art/${rawFileName}`);
    candidates.push(`./assets/art/${rawFileName}`);
    if (rawFileName.endsWith('.png')) {
      const jpgAlt = rawFileName.replace(/\.png$/, '.jpg');
      candidates.push(`/assets/art/${jpgAlt}`);
      candidates.push(`assets/art/${jpgAlt}`);
    } else if (rawFileName.endsWith('.jpg')) {
      const pngAlt = rawFileName.replace(/\.jpg$/, '.png');
      candidates.push(`/assets/art/${pngAlt}`);
      candidates.push(`assets/art/${pngAlt}`);
    }
  }
  if (imageUrl.startsWith('http')) {
    candidates.push(imageUrl);
  }
  if (candidates.length === 0) {
    candidates.push(imageUrl);
  }
  return candidates;
}

/**
 * Builds a museum-grade physical artwork installation that preserves the artwork's exact
 * original aspect ratio (`naturalWidth / naturalHeight`), never crops into a circle,
 * and avoids GPU resource leaks on fast transitions by scaling unit primitives in-place.
 */
export function buildPhysicalArtInstallation(
  opts: PhysicalArtInstallationOptions
): THREE.Group {
  const {
    title,
    symbol,
    subtitle,
    imageUrl,
    accentHex,
    secondaryHex,
    stoneHex = '#111622',
    archetype = 'monumental_stele',
    maxWidth = 3.5,
    maxHeight = 2.65,
    centerY = 2.35,
    mountGeneration,
    getCurrentGeneration,
  } = opts;

  const group = new THREE.Group();
  group.name = 'physical_art_installation';

  const frameMat = new THREE.MeshStandardMaterial({
    color: stoneHex,
    roughness: 0.34,
    metalness: 0.72,
  });

  const trimMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    roughness: 0.2,
    metalness: 0.88,
    emissive: accentHex,
    emissiveIntensity: 0.22,
  });

  const backingMat = new THREE.MeshStandardMaterial({
    color: '#060911',
    roughness: 0.82,
    metalness: 0.14,
  });

  // 1. Grounded architectural support depending on archetype (1 merged static draw call)
  const archParts: THREE.BufferGeometry[] = [];
  if (archetype === 'sculptural_altar') {
    const step1 = new THREE.BoxGeometry(maxWidth * 0.96, 0.16, 1.05);
    step1.translate(0, 0.08, 0.05);
    archParts.push(step1);

    const step2 = new THREE.BoxGeometry(maxWidth * 0.76, 0.28, 0.72);
    step2.translate(0, 0.3, 0.04);
    archParts.push(step2);

    const spineL = new THREE.BoxGeometry(0.14, centerY, 0.22);
    spineL.translate(-maxWidth * 0.24, centerY * 0.5 + 0.18, -0.14);
    archParts.push(spineL);

    const spineR = new THREE.BoxGeometry(0.14, centerY, 0.22);
    spineR.translate(maxWidth * 0.24, centerY * 0.5 + 0.18, -0.14);
    archParts.push(spineR);
  } else if (archetype === 'suspended_luminous') {
    const baseRing = new THREE.CylinderGeometry(1.1, 1.28, 0.12, 32);
    baseRing.translate(0, 0.06, 0);
    archParts.push(baseRing);

    const mastL = new THREE.CylinderGeometry(0.04, 0.055, centerY + 1.65, 10);
    mastL.translate(-maxWidth * 0.56, (centerY + 1.65) * 0.5, -0.06);
    archParts.push(mastL);

    const mastR = new THREE.CylinderGeometry(0.04, 0.055, centerY + 1.65, 10);
    mastR.translate(maxWidth * 0.56, (centerY + 1.65) * 0.5, -0.06);
    archParts.push(mastR);

    const crossBar = new THREE.BoxGeometry(maxWidth * 1.18, 0.08, 0.12);
    crossBar.translate(0, centerY + 1.62, -0.06);
    archParts.push(crossBar);
  } else if (archetype === 'acoustic_resonance') {
    const plinth = new THREE.CylinderGeometry(1.45, 1.65, 0.22, 36);
    plinth.translate(0, 0.11, 0);
    archParts.push(plinth);

    const spine = new THREE.BoxGeometry(0.24, centerY + 0.4, 0.24);
    spine.translate(0, (centerY + 0.4) * 0.5 + 0.1, -0.16);
    archParts.push(spine);
  } else {
    // monumental_stele
    const plinth = new THREE.BoxGeometry(maxWidth * 0.88, 0.22, 0.92);
    plinth.translate(0, 0.11, 0.02);
    archParts.push(plinth);

    const pier = new THREE.BoxGeometry(maxWidth * 0.54, centerY + 0.35, 0.26);
    pier.translate(0, (centerY + 0.35) * 0.5 + 0.12, -0.18);
    archParts.push(pier);
  }

  const archMesh = new THREE.Mesh(mergeArtGeometries(archParts), frameMat);
  group.add(archMesh);

  // Soft floor pool directly beneath the artwork installation
  const floorPool = new THREE.Mesh(
    new THREE.CircleGeometry(maxWidth * 0.72, 36),
    new THREE.MeshBasicMaterial({
      color: accentHex,
      map: getSharedSoftGlowTexture(),
      transparent: true,
      opacity: 0.24,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  floorPool.rotation.x = -Math.PI * 0.5;
  floorPool.position.set(0, 0.024, 0.18);
  group.add(floorPool);

  // Acoustic resonance halo ring (if acoustic_resonance or suspended_luminous)
  if (
    archetype === 'acoustic_resonance' ||
    archetype === 'suspended_luminous'
  ) {
    const haloRing = new THREE.Mesh(
      new THREE.TorusGeometry(Math.max(maxWidth, maxHeight) * 0.54, 0.022, 10, 48),
      trimMat
    );
    haloRing.name = 'art_resonance_ring';
    haloRing.position.set(0, centerY, -0.14);
    group.add(haloRing);
  }

  // 2. Unit-scalable Artwork Frame Assembly (preserves true aspect ratio cleanly without re-creating geometry)
  const frameGroup = new THREE.Group();
  frameGroup.name = 'art_frame_assembly';
  frameGroup.position.set(0, centerY, 0.05);
  group.add(frameGroup);

  // Warm/cool ambient halo behind canvas
  const backGlowMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({
      color: secondaryHex,
      map: getSharedSoftGlowTexture(),
      transparent: true,
      opacity: 0.28,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  backGlowMesh.position.set(0, 0, -0.09);
  frameGroup.add(backGlowMesh);

  const backingMesh = new THREE.Mesh(
    new THREE.BoxGeometry(1, 1, 0.09),
    backingMat
  );
  backingMesh.position.set(0, 0, -0.045);
  frameGroup.add(backingMesh);

  const topRail = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 0.13), trimMat);
  const bottomRail = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 0.13), trimMat);
  const leftRail = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 0.13), trimMat);
  const rightRail = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 0.13), trimMat);
  frameGroup.add(topRail, bottomRail, leftRail, rightRail);

  const fallbackTex = createArtPlaceholderTexture(
    symbol,
    title,
    subtitle,
    accentHex
  );

  // Use subtle emissive self-illumination so the artwork stays crisp under low ambient cosmic light
  const paintingMat = new THREE.MeshStandardMaterial({
    map: fallbackTex,
    emissive: '#ffffff',
    emissiveMap: fallbackTex,
    emissiveIntensity: 0.28,
    roughness: 0.42,
    metalness: 0.04,
    side: THREE.FrontSide,
  });

  const canvasMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), paintingMat);
  canvasMesh.name = 'art_canvas_surface';
  canvasMesh.position.set(0, 0, 0.012);
  frameGroup.add(canvasMesh);

  const applyFrameDimensions = (w: number, h: number) => {
    const border = 0.068;
    canvasMesh.scale.set(w, h, 1);
    backingMesh.scale.set(w + border * 2.2, h + border * 2.2, 1);
    backGlowMesh.scale.set(w * 1.45, h * 1.45, 1);

    topRail.scale.set(w + border * 2.2, border, 1);
    topRail.position.set(0, h * 0.5 + border * 0.5, 0.005);

    bottomRail.scale.set(w + border * 2.2, border, 1);
    bottomRail.position.set(0, -(h * 0.5 + border * 0.5), 0.005);

    leftRail.scale.set(border, h, 1);
    leftRail.position.set(-(w * 0.5 + border * 0.5), 0, 0.005);

    rightRail.scale.set(border, h, 1);
    rightRail.position.set(w * 0.5 + border * 0.5, 0, 0.005);
  };

  // Default balanced 4:3 frame until natural image aspect loads
  const initW = Math.min(maxWidth, maxHeight * 1.28);
  const initH = initW / 1.28;
  applyFrameDimensions(initW, initH);

  if (imageUrl && typeof document !== 'undefined') {
    const loader = new THREE.TextureLoader();
    loader.setCrossOrigin('anonymous');
    const candidates = buildImageUrlCandidates(imageUrl);
    let cIdx = 0;

    const tryLoadCandidate = () => {
      if (cIdx >= candidates.length) return;
      const candidateUrl = candidates[cIdx++];
      loader.load(
        candidateUrl,
        (loadedTex) => {
          if (mountGeneration !== getCurrentGeneration() || !group.parent) {
            loadedTex.dispose();
            return;
          }
          fallbackTex.dispose();
          loadedTex.colorSpace = THREE.SRGBColorSpace;
          loadedTex.generateMipmaps = true;
          loadedTex.minFilter = THREE.LinearMipmapLinearFilter;
          loadedTex.magFilter = THREE.LinearFilter;
          loadedTex.anisotropy = 8;

          paintingMat.map = loadedTex;
          paintingMat.emissiveMap = loadedTex;
          paintingMat.needsUpdate = true;

          const img = loadedTex.image as
            | { naturalWidth?: number; naturalHeight?: number; width?: number; height?: number }
            | undefined;
          const nw = img?.naturalWidth || img?.width || 0;
          const nh = img?.naturalHeight || img?.height || 0;
          if (nw > 0 && nh > 0) {
            const aspect = nw / nh;
            let fittedW = maxWidth;
            let fittedH = fittedW / aspect;
            if (fittedH > maxHeight) {
              fittedH = maxHeight;
              fittedW = fittedH * aspect;
            }
            applyFrameDimensions(fittedW, fittedH);
          }
        },
        undefined,
        () => {
          tryLoadCandidate();
        }
      );
    };
    tryLoadCandidate();
  }

  return group;
}
