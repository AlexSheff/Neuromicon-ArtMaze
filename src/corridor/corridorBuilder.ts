import * as THREE from 'three';
import worldGraphData from '../../content/world.graph.json';
import { t } from '../i18n/strings';
import { OnboardingVisualState } from '../onboarding/types';
import { CorridorBranch } from '../room-sdk';
import { spatialAudioSystem } from '../systems/audio/spatialAudioSystem';
import { nebulaSkySystem } from '../systems/sky/nebulaSkySystem';
import { HubPlayerState } from '../state/playerState';
import {
  ALL_CHANNEL_TRACK_WORLDS,
  CHANNEL_COLLECTIONS,
  STANDALONE_MUSIC_WORLDS,
  YOUTUBE_INTRO_HERO_ID,
} from '../data/neuromiconCatalog';
import { SpatialArtScreenConfig } from '../engine/spatialArtPlayer';
import {
  buildRoundPortalNode,
  clearPortalCoronaTextureCache,
  PortalNodeUserData,
} from '../world/hubRotundaBuilder';
import {
  buildThresholdConstellations,
  updateThresholdConstellations,
} from './constellationBuilder';
import {
  buildThresholdSpatialArchitecture,
  updateSpatialMonuments,
} from './spatialMonumentsBuilder';
import {
  clearSharedArtTextures,
  getSharedLightShaftTexture,
} from '../world/artInstallationBuilder';

export interface WorldGraphNode {
  id: string;
  title: string;
  titleRu?: string;
  symbol: string;
  dimension: string;
  branch: CorridorBranch;
  segment: 1 | 2 | 3;
  status: 'ready' | 'planned';
  repo: string;
  ref: string;
  entryHash: string;
}

export type PausePanelActionId =
  | 'resume'
  | 'mute'
  | 'master-up'
  | 'master-down'
  | 'music-up'
  | 'music-down'
  | 'ambient-up'
  | 'ambient-down'
  | 'sfx-up'
  | 'sfx-down'
  | 'voice-up'
  | 'voice-down'
  | 'return-corridor'
  | 'open-codex';

export interface SpatialInteractiveTarget {
  id: string;
  kind:
    | 'onboarding-pedestal'
    | 'comfort-posture'
    | 'locomotion-switch'
    | 'threshold-branch'
    | 'corridor-door'
    | 'segment-portal'
    | 'room-door'
    | 'room-object'
    | 'room-mirror'
    | 'artwork'
    | 'corridor-return'
    | 'gallery-portal'
    | 'pause-action'
    | 'website-intro-cinema'
    | 'website-music-sanctuary'
    | 'website-philosophy-pillar'
    | 'website-network-beacon'
    | 'standalone-world-portal'
    | 'standalone-video'
    | 'collection-portal';
  title: string;
  titleRu: string;
  subtitle: string;
  subtitleRu: string;
  branch?: CorridorBranch;
  segment?: 1 | 2 | 3;
  roomId?: string;
  collectionId?: string;
  musicWorldId?: string;
  doorId?: 'A' | 'B' | 'C' | 'RH';
  objectId?: string;
  mirrorChoice?: 'accept' | 'reject' | 'back';
  seatedChoice?: boolean;
  status?: 'ready' | 'planned';
  pauseAction?: PausePanelActionId;
}

export function getWorldNodes(): WorldGraphNode[] {
  return (worldGraphData.nodes as WorldGraphNode[]) ?? [];
}

const signageTextureCache = new Map<string, THREE.CanvasTexture>();
const MAX_SIGNAGE_CACHE_ENTRIES = 512;

export function clearSignageTextureCache(): void {
  for (const tex of signageTextureCache.values()) {
    if (tex.userData) {
      tex.userData.cachedSignage = false;
    }
    tex.dispose();
  }
  signageTextureCache.clear();
  if (sharedFloorGlowTex) {
    if (sharedFloorGlowTex.userData) {
      sharedFloorGlowTex.userData.cachedSignage = false;
    }
    sharedFloorGlowTex.dispose();
    sharedFloorGlowTex = null;
  }
  if (sharedMoveHaloTex) {
    if (sharedMoveHaloTex.userData) {
      sharedMoveHaloTex.userData.cachedSignage = false;
    }
    sharedMoveHaloTex.dispose();
    sharedMoveHaloTex = null;
  }
  clearPortalCoronaTextureCache();
  clearSharedArtTextures();
}

function storeCachedSignageTexture(
  cacheKey: string,
  tex: THREE.CanvasTexture
): THREE.CanvasTexture {
  tex.userData = { cachedSignage: true };
  const onDispose = () => {
    signageTextureCache.delete(cacheKey);
    tex.removeEventListener('dispose', onDispose);
  };
  tex.addEventListener('dispose', onDispose);

  if (signageTextureCache.size >= MAX_SIGNAGE_CACHE_ENTRIES) {
    const oldestKey = signageTextureCache.keys().next().value;
    if (oldestKey !== undefined) {
      const oldestTex = signageTextureCache.get(oldestKey);
      signageTextureCache.delete(oldestKey);
      if (oldestTex) {
        if (oldestTex.userData) {
          oldestTex.userData.cachedSignage = false;
        }
        oldestTex.dispose();
      }
    }
  }
  signageTextureCache.set(cacheKey, tex);
  return tex;
}

/**
 * Power-of-Two (1024x512) High-Contrast VR & Desktop Legible Sci-Fi / Gothic Portal Display Texture
 * (EXPERIENCE_PROTOCOL.md §3.4 & TZ.md §4.4).
 * Uses 1024x512 resolution, 4x anisotropy, deep obsidian backing, and high-contrast sans-serif
 * typography with thick dark halo outline strokes so text is effortless to read in VR headsets and on desktop.
 */
export function createSignageTexture(
  symbol: string,
  title: string,
  subtitle: string,
  statusBadge: string,
  accentHex: string,
  badgeHex: string
): THREE.CanvasTexture {
  const cacheKey = `SIGN_V2|${symbol}|${title}|${subtitle}|${statusBadge}|${accentHex}|${badgeHex}`;
  const cached = signageTextureCache.get(cacheKey);
  if (cached) {
    signageTextureCache.delete(cacheKey);
    signageTextureCache.set(cacheKey, cached);
    return cached;
  }

  if (typeof document === 'undefined') {
    const tex = new THREE.DataTexture(
      new Uint8Array(8 * 8 * 4),
      8,
      8
    ) as unknown as THREE.CanvasTexture;
    tex.needsUpdate = true;
    return storeCachedSignageTexture(cacheKey, tex);
  }
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // High-contrast deep obsidian backing (zero noisy scanlines over text!)
  const bgGrad = ctx.createLinearGradient(0, 0, 0, 512);
  bgGrad.addColorStop(0, '#050814');
  bgGrad.addColorStop(0.5, '#03050c');
  bgGrad.addColorStop(1, '#020308');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, 1024, 512);

  // Soft ambient edge glow keeping center text zone dark & high-contrast
  const topWash = ctx.createRadialGradient(512, 36, 16, 512, 80, 520);
  topWash.addColorStop(0, `${accentHex}38`);
  topWash.addColorStop(0.6, 'rgba(15, 23, 42, 0.15)');
  topWash.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = topWash;
  ctx.fillRect(0, 0, 1024, 512);

  // Bold Sci-Fi / Gothic double neon frame
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 7;
  ctx.strokeRect(10, 10, 1004, 492);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(24, 24, 976, 464);

  // Corner luminous brackets
  ctx.fillStyle = accentHex;
  [
    [10, 10],
    [986, 10],
    [10, 474],
    [986, 474],
  ].forEach(([cx, cy]) => {
    ctx.fillRect(cx, cy, 28, 28);
  });

  // Left symbol glyph badge box
  ctx.fillStyle = '#070d1e';
  ctx.fillRect(42, 46, 224, 420);
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 4;
  ctx.strokeRect(42, 46, 224, 420);

  // Pointed gothic inner arch motif inside glyph box
  ctx.strokeStyle = `${accentHex}99`;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(58, 444);
  ctx.lineTo(58, 164);
  ctx.quadraticCurveTo(58, 76, 154, 62);
  ctx.quadraticCurveTo(250, 76, 250, 164);
  ctx.lineTo(250, 444);
  ctx.stroke();

  const drawCrispText = (
    text: string,
    x: number,
    y: number,
    font: string,
    fill: string,
    align: CanvasTextAlign = 'left',
    strokeWidth = 8,
    maxWidth?: number
  ) => {
    ctx.save();
    ctx.font = font;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.miterLimit = 2;
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = strokeWidth;
    if (maxWidth) {
      ctx.strokeText(text, x, y, maxWidth);
      ctx.fillStyle = fill;
      ctx.fillText(text, x, y, maxWidth);
    } else {
      ctx.strokeText(text, x, y);
      ctx.fillStyle = fill;
      ctx.fillText(text, x, y);
    }
    ctx.restore();
  };

  // Large high-contrast symbol glyph
  drawCrispText(
    symbol.slice(0, 5),
    154,
    262,
    '800 78px system-ui, -apple-system, "Segoe UI", sans-serif',
    '#ffffff',
    'center',
    10,
    196
  );

  // Main Title (Pure crisp white with black halo stroke, auto-fitted to 670px)
  const cleanTitle = title.slice(0, 32);
  const titleSize = cleanTitle.length > 22 ? 44 : 52;
  drawCrispText(
    cleanTitle,
    296,
    138,
    `800 ${titleSize}px system-ui, -apple-system, "Segoe UI", sans-serif`,
    '#ffffff',
    'left',
    9,
    676
  );

  // Subtitle (High-contrast luminous ice-white)
  drawCrispText(
    subtitle.slice(0, 42),
    296,
    244,
    '600 34px system-ui, -apple-system, "Segoe UI", sans-serif',
    '#eaf4ff',
    'left',
    7,
    676
  );

  // High-contrast divider line
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(296, 312);
  ctx.lineTo(972, 312);
  ctx.stroke();

  // High-contrast status badge container
  ctx.fillStyle = '#081126';
  ctx.fillRect(296, 344, 520, 88);
  ctx.strokeStyle = badgeHex;
  ctx.lineWidth = 3.5;
  ctx.strokeRect(296, 344, 520, 88);

  drawCrispText(
    `◈ ${statusBadge.slice(0, 26)}`,
    320,
    388,
    '700 32px "JetBrains Mono", monospace',
    '#ffffff',
    'left',
    7,
    476
  );

  // Spectrum indicator bars on bottom right
  const barCols = ['#4ea8de', '#e5c158', '#b388ff', '#66cc99'];
  for (let b = 0; b < 6; b++) {
    ctx.fillStyle = barCols[b % barCols.length];
    const bh = 24 + ((b * 15) % 44);
    ctx.fillRect(844 + b * 20, 430 - bh, 12, bh);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 4;
  tex.colorSpace = THREE.SRGBColorSpace;
  return storeCachedSignageTexture(cacheKey, tex);
}

/**
 * Power-of-Two (1024x384) Central Portal Overhead Banner Texture:
 * Displays `ARTMAZE // NEUROMICON PROJECT` and `github.com/AlexSheff/Neuromicon`
 * with ultra-crisp VR-legible high-contrast outlined typography.
 */
export function createArtmazeHeaderSignTexture(
  accentHex = '#e5c158',
  plasmaHex = '#9d4edd',
  repoUrl = 'github.com/AlexSheff/Neuromicon'
): THREE.CanvasTexture {
  const cacheKey = `HEADER_SIGN_V2|${accentHex}|${plasmaHex}|${repoUrl}`;
  const cached = signageTextureCache.get(cacheKey);
  if (cached) {
    signageTextureCache.delete(cacheKey);
    signageTextureCache.set(cacheKey, cached);
    return cached;
  }

  if (typeof document === 'undefined') {
    const tex = new THREE.DataTexture(
      new Uint8Array(8 * 8 * 4),
      8,
      8
    ) as unknown as THREE.CanvasTexture;
    tex.needsUpdate = true;
    return storeCachedSignageTexture(cacheKey, tex);
  }

  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 384;
  const ctx = canvas.getContext('2d')!;

  // High-contrast deep obsidian backing
  const bg = ctx.createLinearGradient(0, 0, 1024, 384);
  bg.addColorStop(0, '#040711');
  bg.addColorStop(0.5, '#070d1e');
  bg.addColorStop(1, '#040711');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 384);

  // Subtle radial glow behind text
  const glow = ctx.createRadialGradient(512, 192, 20, 512, 192, 480);
  glow.addColorStop(0, `${plasmaHex}40`);
  glow.addColorStop(0.6, `${accentHex}22`);
  glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 1024, 384);

  // Bold neon contour frame
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 7;
  ctx.strokeRect(10, 10, 1004, 364);

  ctx.strokeStyle = '#6ad2ff';
  ctx.lineWidth = 3;
  ctx.strokeRect(24, 24, 976, 336);

  const drawOutlinedCenter = (
    text: string,
    y: number,
    font: string,
    fill: string,
    strokeW = 9
  ) => {
    ctx.save();
    ctx.font = font;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.miterLimit = 2;
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = strokeW;
    ctx.strokeText(text, 512, y, 930);
    ctx.fillStyle = fill;
    ctx.fillText(text, 512, y, 930);
    ctx.restore();
  };

  // Main Headline: ARTMAZE // NEUROMICON PROJECT
  drawOutlinedCenter(
    'ARTMAZE // NEUROMICON PROJECT',
    118,
    '800 52px system-ui, -apple-system, "Segoe UI", sans-serif',
    '#ffffff',
    10
  );

  // Glowing separator line
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(140, 184);
  ctx.lineTo(884, 184);
  ctx.stroke();

  // GitHub Repository Link
  drawOutlinedCenter(
    `◈ https://${repoUrl.replace(/^https?:\/\//, '')} ◈`,
    246,
    '700 36px "JetBrains Mono", monospace',
    '#80e5ff',
    8
  );

  // Subtitle telemetry
  drawOutlinedCenter(
    'GOTHIC CATHEDRAL · QUARTZ PLASMA · 1149 MULTIDIMENSIONAL ROOMS',
    322,
    '700 24px "JetBrains Mono", monospace',
    '#ffe484',
    7
  );

  const tex = new THREE.CanvasTexture(canvas);
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 4;
  tex.colorSpace = THREE.SRGBColorSpace;
  return storeCachedSignageTexture(cacheKey, tex);
}

/**
 * Power-of-Two (256x512) Swirling Living Plasma Texture for Quartz Glass Columns:
 * Renders helical filaments of violet, cosmic blue, and warm gold/amber plasma.
 */
export function createPlasmaVortexTexture(
  primaryHex = '#9d4edd',
  secondaryHex = '#4ea8de',
  goldHex = '#e5c158'
): THREE.CanvasTexture {
  const cacheKey = `PLASMA_TEX|${primaryHex}|${secondaryHex}|${goldHex}`;
  const cached = signageTextureCache.get(cacheKey);
  if (cached) {
    signageTextureCache.delete(cacheKey);
    signageTextureCache.set(cacheKey, cached);
    return cached;
  }

  if (typeof document === 'undefined') {
    const tex = new THREE.DataTexture(
      new Uint8Array(8 * 8 * 4),
      8,
      8
    ) as unknown as THREE.CanvasTexture;
    tex.needsUpdate = true;
    return storeCachedSignageTexture(cacheKey, tex);
  }

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Deep translucent cosmic plasma core background
  const baseGrad = ctx.createLinearGradient(0, 0, 0, 512);
  baseGrad.addColorStop(0, 'rgba(18, 8, 38, 0.25)');
  baseGrad.addColorStop(0.25, `${primaryHex}66`);
  baseGrad.addColorStop(0.5, `${secondaryHex}77`);
  baseGrad.addColorStop(0.75, `${primaryHex}66`);
  baseGrad.addColorStop(1, 'rgba(18, 8, 38, 0.25)');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, 256, 512);

  // Swirling helical plasma streams (violet, cosmic blue, and warm gold)
  const streams = [
    { color: primaryHex, width: 18, phase: 0.0, freq: 2 },
    { color: secondaryHex, width: 14, phase: 2.1, freq: 3 },
    { color: goldHex, width: 10, phase: 4.2, freq: 2 },
    { color: '#ffffff', width: 4, phase: 2.1, freq: 3 },
  ];

  streams.forEach((st) => {
    ctx.strokeStyle = st.color;
    ctx.lineWidth = st.width;
    ctx.lineCap = 'round';
    for (let pass = 0; pass < 2; pass++) {
      ctx.beginPath();
      for (let y = 0; y <= 512; y += 8) {
        const tNorm = y / 512;
        const angle =
          tNorm * Math.PI * 2 * st.freq + st.phase + pass * Math.PI;
        const x = 128 + Math.sin(angle) * 86;
        if (y === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  });

  // Glowing plasma energy knots along the column height
  for (let k = 0; k < 10; k++) {
    const kx = 48 + ((k * 67) % 160);
    const ky = 36 + k * 46;
    const kr = 28 + (k % 3) * 14;
    const knot = ctx.createRadialGradient(kx, ky, 2, kx, ky, kr);
    const col = k % 3 === 0 ? goldHex : k % 3 === 1 ? primaryHex : secondaryHex;
    knot.addColorStop(0, '#ffffffdd');
    knot.addColorStop(0.35, `${col}bb`);
    knot.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = knot;
    ctx.fillRect(0, 0, 256, 512);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  return storeCachedSignageTexture(cacheKey, tex);
}

/**
 * Power-of-Two (512x512) Polished Dark Basalt Stone Floor Texture
 * with Sacred Geometry Lines, Recursive Fractals, and Glowing Electric Circuit Schematics.
 */
export function createCosmicFloorTexture(
  accentRgba: string,
  repeatX = 4,
  repeatY = 4
): THREE.CanvasTexture {
  if (typeof document === 'undefined') {
    const tex = new THREE.DataTexture(new Uint8Array(8 * 8 * 4), 8, 8);
    tex.needsUpdate = true;
    return tex as unknown as THREE.CanvasTexture;
  }
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Deep mirror-polished dark basalt & slate base (#050811)
  ctx.fillStyle = '#060913';
  ctx.fillRect(0, 0, 512, 512);

  // 4x4 dark basalt slabs with subtle obsidian mineral sheen
  const tileSize = 128;
  for (let ty = 0; ty < 4; ty++) {
    for (let tx = 0; tx < 4; tx++) {
      const shade = ((tx * 3 + ty * 5) % 4) * 2;
      ctx.fillStyle = `rgb(${8 + shade}, ${11 + shade}, ${20 + shade})`;
      ctx.fillRect(
        tx * tileSize + 2,
        ty * tileSize + 2,
        tileSize - 4,
        tileSize - 4
      );
      ctx.strokeStyle = 'rgba(130, 175, 240, 0.06)';
      ctx.lineWidth = 1;
      ctx.strokeRect(
        tx * tileSize + 4,
        ty * tileSize + 4,
        tileSize - 8,
        tileSize - 8
      );
    }
  }

  // Subtle basalt mineral cleavage grain
  for (let i = 0; i < 380; i++) {
    const gx = (i * 173) % 512;
    const gy = (i * 311) % 512;
    ctx.fillStyle =
      i % 2 === 0 ? 'rgba(180, 210, 255, 0.03)' : 'rgba(2, 4, 9, 0.08)';
    ctx.fillRect(gx, gy, 2, 2);
  }

  // Soft plasma & amber reflection pool across the polished stone
  const grad = ctx.createRadialGradient(256, 256, 16, 256, 256, 340);
  grad.addColorStop(0, accentRgba);
  grad.addColorStop(0.55, 'rgba(123, 44, 191, 0.12)');
  grad.addColorStop(1, 'rgba(5, 7, 14, 0.25)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // 1. SACRED GEOMETRY LINES & AXIAL GRID
  ctx.strokeStyle = 'rgba(229, 193, 88, 0.26)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i <= 512; i += 128) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }

  // 2. RECURSIVE FRACTAL STAR & HARMONIC MANDALA AT CENTER (256, 256)
  const fractalRadii = [210, 148, 104, 68, 36];
  fractalRadii.forEach((r, idx) => {
    ctx.strokeStyle =
      idx % 2 === 0
        ? 'rgba(229, 193, 88, 0.34)'
        : 'rgba(78, 168, 222, 0.32)';
    ctx.lineWidth = idx === 0 ? 2 : 1.3;
    ctx.beginPath();
    ctx.arc(256, 256, r, 0, Math.PI * 2);
    ctx.stroke();

    // 8-fold recursive octagram star fractal vertices
    const points = 8;
    ctx.beginPath();
    for (let p = 0; p <= points; p++) {
      const a = (p * 3 * Math.PI * 2) / points + idx * (Math.PI / 8);
      const px = 256 + Math.cos(a) * r;
      const py = 256 + Math.sin(a) * r;
      if (p === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();

    // Sub-fractal satellite rings at the 8 vertices of level 1 & 2
    if (idx === 1 || idx === 2) {
      ctx.strokeStyle = 'rgba(179, 136, 255, 0.28)';
      ctx.lineWidth = 1;
      for (let v = 0; v < 8; v++) {
        const va = (v * Math.PI) / 4;
        const vx = 256 + Math.cos(va) * r;
        const vy = 256 + Math.sin(va) * r;
        ctx.beginPath();
        ctx.arc(vx, vy, r * 0.24, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  });

  // 3. ELECTRIC CIRCUIT SCHEMATICS (45-degree routed PCB traces & glowing via nodes)
  const circuitPaths: Array<{
    color: string;
    pts: Array<[number, number]>;
  }> = [
    {
      color: 'rgba(78, 168, 222, 0.42)',
      pts: [
        [0, 64],
        [96, 64],
        [144, 112],
        [144, 192],
        [208, 256],
      ],
    },
    {
      color: 'rgba(229, 193, 88, 0.42)',
      pts: [
        [512, 64],
        [416, 64],
        [368, 112],
        [368, 192],
        [304, 256],
      ],
    },
    {
      color: 'rgba(179, 136, 255, 0.42)',
      pts: [
        [0, 448],
        [96, 448],
        [144, 400],
        [144, 320],
        [208, 256],
      ],
    },
    {
      color: 'rgba(78, 168, 222, 0.42)',
      pts: [
        [512, 448],
        [416, 448],
        [368, 400],
        [368, 320],
        [304, 256],
      ],
    },
    {
      color: 'rgba(229, 193, 88, 0.36)',
      pts: [
        [64, 0],
        [64, 88],
        [112, 136],
        [256, 136],
      ],
    },
    {
      color: 'rgba(179, 136, 255, 0.36)',
      pts: [
        [448, 512],
        [448, 424],
        [400, 376],
        [256, 376],
      ],
    },
  ];

  circuitPaths.forEach((cp) => {
    ctx.strokeStyle = cp.color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    cp.pts.forEach(([x, y], i) => {
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();

    // Glowing circuit via pads at vertices
    ctx.fillStyle = cp.color;
    cp.pts.forEach(([x, y]) => {
      ctx.beginPath();
      ctx.arc(x, y, 3.5, 0, Math.PI * 2);
      ctx.fill();
    });
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  tex.generateMipmaps = true;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Power-of-Two (512x512) Dark Basalt & Slate Gothic Cathedral Wall Texture:
 * Absorbs harsh light into deep shadows while framing pointed Gothic Lancet Arches,
 * rose tracery crowns, and subtle plasma accent halos.
 */
export function createArchitecturalWallTexture(
  baseHex: string,
  accentHex: string,
  sconceGlowHex = '#b388ff',
  repeatX = 4,
  repeatY = 1
): THREE.CanvasTexture {
  if (typeof document === 'undefined') {
    const tex = new THREE.DataTexture(new Uint8Array(8 * 8 * 4), 8, 8);
    tex.needsUpdate = true;
    return tex as unknown as THREE.CanvasTexture;
  }
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Deep light-absorbing basalt & slate base
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 512);

  // Atmospheric twilight vertical gradient: upper vaults recede into darkness, subtle plasma bounce in mid-lower register
  const vGrad = ctx.createLinearGradient(0, 0, 0, 512);
  vGrad.addColorStop(0, 'rgba(3, 5, 11, 0.85)');
  vGrad.addColorStop(0.32, `${sconceGlowHex}1c`);
  vGrad.addColorStop(0.68, 'rgba(6, 9, 18, 0.45)');
  vGrad.addColorStop(1, `${accentHex}22`);
  ctx.fillStyle = vGrad;
  ctx.fillRect(0, 0, 512, 512);

  // Ashlar basalt stone masonry courses
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.035)';
  ctx.lineWidth = 1;
  for (let row = 0; row < 16; row++) {
    const y = row * 32;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
    const offset = (row % 2) * 64;
    for (let col = offset; col < 512; col += 128) {
      ctx.beginPath();
      ctx.moveTo(col, y);
      ctx.lineTo(col, y + 32);
      ctx.stroke();
    }
  }

  // 2 Gothic Pointed Lancet Arch Bays per 512px repeat
  for (let bx = 0; bx < 2; bx++) {
    const x0 = bx * 256;
    const cx = x0 + 128;

    // Deep recessed gothic blind arcade bay
    ctx.fillStyle = 'rgba(3, 5, 10, 0.52)';
    ctx.beginPath();
    ctx.moveTo(x0 + 26, 480);
    ctx.lineTo(x0 + 26, 170);
    ctx.quadraticCurveTo(x0 + 26, 62, cx, 28);
    ctx.quadraticCurveTo(x0 + 230, 62, x0 + 230, 170);
    ctx.lineTo(x0 + 230, 480);
    ctx.closePath();
    ctx.fill();

    // Outer & inner Gothic pointed arch ribs
    ctx.strokeStyle = `${accentHex}66`;
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.strokeStyle = 'rgba(157, 78, 221, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x0 + 40, 472);
    ctx.lineTo(x0 + 40, 176);
    ctx.quadraticCurveTo(x0 + 40, 82, cx, 48);
    ctx.quadraticCurveTo(x0 + 216, 82, x0 + 216, 176);
    ctx.lineTo(x0 + 216, 472);
    ctx.stroke();

    // Gothic Rose / Trefoil Tracery Window in the upper lancet arch
    ctx.strokeStyle = `${accentHex}55`;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(cx, 118, 34, 0, Math.PI * 2);
    ctx.stroke();
    for (let p = 0; p < 6; p++) {
      const pa = (p * Math.PI) / 3;
      ctx.beginPath();
      ctx.arc(
        cx + Math.cos(pa) * 16,
        118 + Math.sin(pa) * 16,
        12,
        0,
        Math.PI * 2
      );
      ctx.stroke();
    }

    // Clustered vertical gothic mullion ribs
    ctx.strokeStyle = 'rgba(200, 220, 255, 0.06)';
    ctx.lineWidth = 1.5;
    [x0 + 84, cx, x0 + 172].forEach((mx) => {
      ctx.beginPath();
      ctx.moveTo(mx, 154);
      ctx.lineTo(mx, 472);
      ctx.stroke();
    });

    // Subtle localized plasma accent halo in the center of the gothic arch
    const halo = ctx.createRadialGradient(cx, 190, 6, cx, 190, 110);
    halo.addColorStop(0, `${sconceGlowHex}2e`);
    halo.addColorStop(0.55, `${accentHex}16`);
    halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = halo;
    ctx.fillRect(x0, 40, 256, 300);
  }

  // Basalt & bronze triforium stringcourses
  ctx.fillStyle = `${accentHex}55`;
  ctx.fillRect(0, 20, 512, 4);
  ctx.fillRect(0, 348, 512, 4);
  ctx.fillRect(0, 488, 512, 5);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  tex.generateMipmaps = true;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Power-of-Two (256x512) Sci-Fi / Gothic Dimensional Portal Vortex Texture:
 * Replaces flat door panels with a glowing non-Euclidean event-horizon vortex,
 * concentric Gothic-Tech portal rings, radial induction conduits, and built-in telemetry HUD.
 */
export function createDoorLeafTexture(
  baseHex: string,
  accentHex: string,
  plasmaHex = '#9d4edd'
): THREE.CanvasTexture {
  if (typeof document === 'undefined') {
    const tex = new THREE.DataTexture(new Uint8Array(8 * 8 * 4), 8, 8);
    tex.needsUpdate = true;
    return tex as unknown as THREE.CanvasTexture;
  }
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Deep cosmic event-horizon base
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 512);

  // Dimensional Portal Vortex Field: multi-stop glowing nebula & plasma singularity
  const portalVista = ctx.createRadialGradient(128, 224, 6, 128, 224, 235);
  portalVista.addColorStop(0, '#ffffffea');
  portalVista.addColorStop(0.14, accentHex);
  portalVista.addColorStop(0.42, `${plasmaHex}cc`);
  portalVista.addColorStop(0.76, 'rgba(9, 15, 34, 0.92)');
  portalVista.addColorStop(1, '#040710');
  ctx.fillStyle = portalVista;
  ctx.fillRect(14, 14, 228, 484);

  // Concentric non-Euclidean portal ripples & radial power feed traces inside the vortex
  const ringRadii = [34, 58, 84, 112, 142];
  ringRadii.forEach((r, idx) => {
    ctx.strokeStyle = idx % 2 === 0 ? `${accentHex}cc` : `${plasmaHex}aa`;
    ctx.lineWidth = idx === 0 ? 2.6 : 1.6;
    ctx.beginPath();
    ctx.ellipse(128, 224, r * 0.72, r * 1.18, 0, 0, Math.PI * 2);
    ctx.stroke();
  });

  // 12 radial induction spokes feeding from the outer portal ring into the singularity core
  ctx.strokeStyle = `${accentHex}66`;
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    ctx.beginPath();
    ctx.moveTo(128 + Math.cos(a) * 24, 224 + Math.sin(a) * 38);
    ctx.lineTo(128 + Math.cos(a) * 102, 224 + Math.sin(a) * 165);
    ctx.stroke();
  }

  // Star & plasma sparks suspended in the portal horizon
  for (let s = 0; s < 54; s++) {
    const sx = 28 + ((s * 59) % 200);
    const sy = 32 + ((s * 83) % 440);
    ctx.fillStyle = s % 3 === 0 ? accentHex : '#ffffffdd';
    ctx.fillRect(sx, sy, s % 4 === 0 ? 2.2 : 1.5, s % 4 === 0 ? 2.2 : 1.5);
  }

  // Outer Sci-Fi / Gothic Neon Portal Containment Frame
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 5;
  ctx.strokeRect(8, 8, 240, 496);

  // Pointed Gothic-Sci-Fi Arch Containment Contour
  ctx.strokeStyle = '#ffffffdd';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(22, 490);
  ctx.lineTo(22, 164);
  ctx.quadraticCurveTo(22, 44, 128, 20);
  ctx.quadraticCurveTo(234, 44, 234, 164);
  ctx.lineTo(234, 490);
  ctx.stroke();

  // Built-in Sci-Fi Telemetry HUD Overlay at lower portal threshold
  ctx.fillStyle = 'rgba(4, 8, 18, 0.84)';
  ctx.fillRect(38, 392, 180, 74);
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 1.8;
  ctx.strokeRect(38, 392, 180, 74);

  ctx.fillStyle = accentHex;
  ctx.font = '600 11px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('PORTAL // CONDUIT ONLINE', 128, 412);

  for (let i = 0; i < 14; i++) {
    const bh = 8 + ((i * 13) % 26);
    ctx.fillStyle = i % 2 === 0 ? accentHex : plasmaHex;
    ctx.fillRect(50 + i * 11, 454 - bh, 7, bh);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Soft 2D Radial + Vertical Falloff Alpha Texture for Oculus & Plasma Veils (§3.3 & TZ.md §4.4).
 * Ensures light beams dissolve smoothly without sharp cone edges.
 */
export function createLightShaftAlphaTexture(
  accentHex = '#e5c158'
): THREE.CanvasTexture {
  if (typeof document === 'undefined') {
    const tex = new THREE.DataTexture(new Uint8Array(8 * 8 * 4), 8, 8);
    tex.needsUpdate = true;
    return tex as unknown as THREE.CanvasTexture;
  }
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, `${accentHex}58`);
  grad.addColorStop(0.38, '#9d4edd28');
  grad.addColorStop(0.78, `${accentHex}0c`);
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.generateMipmaps = true;
  return tex;
}

/**
 * Reusable Builder: Tall Transparent Quartz Glass Plasma Column with Swirling Living Plasma,
 * Soft Pulsating Diffused Floor Pool, and Periodic Branching Electric Lightning Arcs!
 */
export function buildQuartzPlasmaColumn(opts: {
  x: number;
  z: number;
  height: number;
  radius?: number;
  primaryHex: string;
  secondaryHex: string;
  goldHex: string;
  basaltMat: THREE.Material;
  trimMat: THREE.Material;
  phaseSeed: number;
}): THREE.Group {
  const {
    x,
    z,
    height,
    radius = 0.42,
    primaryHex,
    secondaryHex,
    goldHex,
    basaltMat,
    trimMat,
    phaseSeed,
  } = opts;

  const colGroup = new THREE.Group();
  colGroup.position.set(x, 0, z);

  const glassHeight = Math.max(2.2, height - 1.1);
  const glassCenterY = 0.55 + glassHeight * 0.5;

  // 1. Gothic Basalt Octagonal Plinth Base
  const basePlinth = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 1.18, radius * 1.42, 0.55, 8),
    basaltMat
  );
  basePlinth.position.y = 0.275;
  colGroup.add(basePlinth);

  // 2. Gothic Ribbed Capital with Plasma Containment Rim
  const capPlinth = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 1.45, radius * 1.15, 0.55, 8),
    trimMat
  );
  capPlinth.position.y = height - 0.275;
  colGroup.add(capPlinth);

  // 3. Outer Transparent Quartz Glass Cylinder (`прозрачные колонны из кварцевого стекла`)
  const quartzShell = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius, glassHeight, 18, 1, true),
    new THREE.MeshStandardMaterial({
      color: '#d8eeff',
      roughness: 0.06,
      metalness: 0.92,
      transparent: true,
      opacity: 0.28,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  quartzShell.position.y = glassCenterY;
  colGroup.add(quartzShell);

  // 4. Inner Swirling Living Plasma Vortex Core (`внутри колонн вихрится живая плазма`)
  const plasmaTex = createPlasmaVortexTexture(primaryHex, secondaryHex, goldHex);
  const plasmaCore = new THREE.Mesh(
    new THREE.CylinderGeometry(
      radius * 0.64,
      radius * 0.64,
      glassHeight - 0.1,
      16,
      1,
      true
    ),
    new THREE.MeshBasicMaterial({
      map: plasmaTex,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  plasmaCore.name = 'plasma_vortex_core';
  plasmaCore.userData = { phaseSeed };
  plasmaCore.position.y = glassCenterY;
  colGroup.add(plasmaCore);

  // 5. Periodic Branching Electric Lightning Discharge (`Редкие молнии внутри плазмы`)
  // Built as a single LineSegments geometry containing the main jagged bolt + 3 branching forks
  const boltVerts: number[] = [];
  const segments = 10;
  const yStart = 0.65;
  const yEnd = height - 0.65;
  let prevX = 0;
  let prevY = yStart;
  let prevZ = 0;

  for (let i = 1; i <= segments; i++) {
    const t01 = i / segments;
    const ny = yStart + (yEnd - yStart) * t01;
    const jitterAngle = (i * 2.39996 + phaseSeed) % (Math.PI * 2);
    const amp = (i === segments ? 0 : 1) * radius * 0.56;
    const nx = Math.cos(jitterAngle) * amp;
    const nz = Math.sin(jitterAngle) * amp;

    boltVerts.push(prevX, prevY, prevZ, nx, ny, nz);

    // Add branching lightning fork at mid-segments
    if (i === 3 || i === 6 || i === 8) {
      const forkAngle = jitterAngle + 1.15;
      const fx = nx + Math.cos(forkAngle) * radius * 0.45;
      const fy = ny - (yEnd - yStart) * 0.09;
      const fz = nz + Math.sin(forkAngle) * radius * 0.45;
      boltVerts.push(nx, ny, nz, fx, fy, fz);
    }

    prevX = nx;
    prevY = ny;
    prevZ = nz;
  }

  const boltGeo = new THREE.BufferGeometry();
  boltGeo.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(boltVerts, 3)
  );
  const boltMat = new THREE.LineBasicMaterial({
    color: '#e8f7ff',
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const lightningArc = new THREE.LineSegments(boltGeo, boltMat);
  lightningArc.name = 'plasma_lightning_arc';
  lightningArc.userData = { phaseSeed };
  colGroup.add(lightningArc);

  // 6. Diffused Pulsating Floor Glow Pool (`мягкое, пульсирующее свечение на полу`)
  const pool = new THREE.Mesh(
    new THREE.CircleGeometry(radius * 5.2, 24),
    new THREE.MeshBasicMaterial({
      color: primaryHex,
      transparent: true,
      opacity: 0.24,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  pool.name = 'plasma_floor_pool';
  pool.userData = { phaseSeed };
  pool.rotation.x = -Math.PI * 0.5;
  pool.position.y = 0.018;
  colGroup.add(pool);

  return colGroup;
}

/**
 * Reusable Builder: High Gothic Cathedral Ribbed Vaults (`высокие нервюрные своды`),
 * Carved Keystone Bosses, and Perimeter Flying Buttresses converging up to the open Celestial Oculus (`небесное окно`).
 * Note: The central light cone / chandelier has been removed so real astronomical galaxies & nebulae
 * shine directly through the unobstructed Oculus!
 */
export function buildGothicRibbedVaultsAndOculus(opts: {
  root: THREE.Group;
  oculusRadius: number;
  spanRadiusX: number;
  spanRadiusZ: number;
  wallHeight: number;
  vaultApexY: number;
  ribAnglesDeg: number[];
  basaltMat: THREE.Material;
  trimMat: THREE.Material;
  innerGlowHex: string;
  veilHex?: string;
  centerZ?: number;
}): void {
  const {
    root,
    oculusRadius,
    spanRadiusX,
    spanRadiusZ,
    wallHeight,
    vaultApexY,
    ribAnglesDeg,
    basaltMat,
    trimMat,
    innerGlowHex,
    centerZ = 0,
  } = opts;

  const vaultGroup = new THREE.Group();
  vaultGroup.position.set(0, 0, centerZ);

  // 1. Perimeter Gothic Clerestory Gallery Ring along wall top (Merged into 1 basalt mesh)
  const basaltParts: THREE.BufferGeometry[] = [];
  const galleryRing = new THREE.TorusGeometry(
    Math.min(spanRadiusX, spanRadiusZ) * 0.96,
    0.26,
    10,
    48
  );
  galleryRing.rotateX(Math.PI * 0.5);
  galleryRing.translate(0, wallHeight - 0.18, 0);
  basaltParts.push(galleryRing);

  // 2. Perimeter Wall Springers & Cornice Accents (Framing wall perimeter, keeping zenith 100% open)
  const trimParts: THREE.BufferGeometry[] = [];

  ribAnglesDeg.forEach((deg) => {
    const rad = THREE.MathUtils.degToRad(deg);
    const startX = Math.sin(rad) * spanRadiusX;
    const startZ = -Math.cos(rad) * spanRadiusZ;

    // Wall perimeter springer bracket
    const spandrel = new THREE.BoxGeometry(0.36, 0.52, 0.44);
    spandrel.rotateY(-rad);
    spandrel.translate(startX * 0.97, wallHeight - 0.35, startZ * 0.97);
    basaltParts.push(spandrel);

    // Subtle metallic accent boss at the wall rim
    const accentBoss = new THREE.BoxGeometry(0.24, 0.24, 0.24);
    accentBoss.translate(startX * 0.95, wallHeight - 0.12, startZ * 0.95);
    trimParts.push(accentBoss);
  });

  vaultGroup.add(new THREE.Mesh(mergeBufferGeometries(basaltParts), basaltMat));
  vaultGroup.add(new THREE.Mesh(mergeBufferGeometries(trimParts), trimMat));

  root.add(vaultGroup);
}

/**
 * Power-of-Two (512x512) Thin-Film Interference Iridescent Soap Bubble Texture (`мыльные шары`):
 * Creates swirling rainbow interference fringes (cyan, magenta, gold, emerald, violet)
 * with a bright Fresnel rim and twin curved window specular highlights.
 */
export function createIridescentSoapBubbleTexture(): THREE.CanvasTexture {
  const cacheKey = 'IRIDESCENT_SOAP_BUBBLE_SKIN_V1';
  const cached = signageTextureCache.get(cacheKey);
  if (cached) {
    signageTextureCache.delete(cacheKey);
    signageTextureCache.set(cacheKey, cached);
    return cached;
  }

  if (typeof document === 'undefined') {
    const tex = new THREE.DataTexture(
      new Uint8Array(16 * 16 * 4),
      16,
      16
    ) as unknown as THREE.CanvasTexture;
    tex.needsUpdate = true;
    return storeCachedSignageTexture(cacheKey, tex);
  }

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 512);

  // Swirling thin-film interference rainbow bands across the spherical UV map
  const bands = [
    { y: 0.0, col: 'rgba(0, 245, 212, 0.36)' },
    { y: 0.16, col: 'rgba(255, 78, 205, 0.42)' },
    { y: 0.32, col: 'rgba(255, 209, 102, 0.38)' },
    { y: 0.48, col: 'rgba(0, 187, 249, 0.34)' },
    { y: 0.64, col: 'rgba(155, 93, 229, 0.44)' },
    { y: 0.82, col: 'rgba(102, 252, 241, 0.38)' },
    { y: 1.0, col: 'rgba(255, 112, 166, 0.36)' },
  ];
  const filmGrad = ctx.createLinearGradient(0, 0, 512, 512);
  bands.forEach((b) => filmGrad.addColorStop(b.y, b.col));
  ctx.fillStyle = filmGrad;
  ctx.fillRect(0, 0, 512, 512);

  // Wavy thin-film interference rings
  const ringColors = ['#00f5d4', '#ff4ecd', '#ffd166', '#9b5de5', '#00bbf9'];
  for (let i = 0; i < 14; i++) {
    ctx.strokeStyle = `${ringColors[i % ringColors.length]}66`;
    ctx.lineWidth = 6 + (i % 3) * 4;
    ctx.beginPath();
    for (let x = 0; x <= 512; x += 16) {
      const y =
        32 +
        i * 34 +
        Math.sin((x / 512) * Math.PI * 4 + i * 0.9) * 18 +
        Math.cos((x / 512) * Math.PI * 2 - i) * 10;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // Primary & secondary specular window highlights on the soap film
  const spec1 = ctx.createRadialGradient(168, 148, 4, 168, 148, 72);
  spec1.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
  spec1.addColorStop(0.35, 'rgba(210, 245, 255, 0.55)');
  spec1.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = spec1;
  ctx.fillRect(0, 0, 512, 512);

  const spec2 = ctx.createRadialGradient(362, 368, 2, 362, 368, 46);
  spec2.addColorStop(0, 'rgba(255, 230, 255, 0.78)');
  spec2.addColorStop(0.5, 'rgba(140, 220, 255, 0.32)');
  spec2.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = spec2;
  ctx.fillRect(0, 0, 512, 512);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  return storeCachedSignageTexture(cacheKey, tex);
}

/**
 * Reusable Builder: 16-Band Audio-Reactive Iridescent Soap Bubbles (`мыльные шары`)
 * and Multi-Scale, Multi-Archetype Soft Spherical Chromatic Particles (`разноцветные не кубические частички`).
 * Features:
 * - 3 distinct soap-bubble scale tiers (Micro Satellites 0.11–0.18m, Mesoscale Harmonic Spheres 0.24–0.36m,
 *   and Macro Cathedral Orbs 0.46–0.64m) with 3D Lissajous currents & bubble-to-bubble elastic dipole interactions.
 * - 4 particle behavioral archetypes (Giant Bokeh Orbs, Double-Helix Vortex Streamers, Bubble-Orbiting Satellites,
 *   and Flocking Stardust Constellations) spanning a 10x size range with smooth velocity-integrated physics.
 */
export function buildAudioReactiveBubblesAndParticles(opts: {
  root: THREE.Group;
  radiusX: number;
  radiusZ: number;
  minY?: number;
  maxY?: number;
  bubbleCount?: number;
  particleCount?: number;
  centerZ?: number;
}): void {
  const {
    root,
    radiusX,
    radiusZ,
    minY = 1.65,
    maxY = 7.4,
    bubbleCount = 16,
    particleCount = 120,
    centerZ = 0,
  } = opts;

  const group = new THREE.Group();
  group.name = 'audio_reactive_atmosphere_group';

  // Cosmic Stardust Field: Delicate, pinpoint, natural stellar particles with chaotic drift
  const pCount = Math.min(100, particleCount);
  const positions = new Float32Array(pCount * 3);
  const basePositions = new Float32Array(pCount * 3);
  const velocities = new Float32Array(pCount * 3);
  const colors = new Float32Array(pCount * 3);
  const phases = new Float32Array(pCount);
  const tempColor = new THREE.Color();

  // Natural star colors: diamond white, warm starlight, delicate icy cyan, subtle golden
  const starPalette = [
    new THREE.Color('#ffffff'),
    new THREE.Color('#e2f0fd'),
    new THREE.Color('#fff9ee'),
    new THREE.Color('#ffe8ba'),
    new THREE.Color('#d4e8fc'),
  ];

  for (let i = 0; i < pCount; i++) {
    const a = i * 2.3999632; // Golden angle spiral distribution
    const rNorm = 0.45 + ((i * 79) % 100) / 100;
    const px = Math.cos(a) * (radiusX * 2.4) * rNorm;
    const pz = centerZ + Math.sin(a) * (radiusZ * 2.4) * rNorm;
    const py = 1.4 + (((i * 47) % 100) / 100) * (maxY + 8.0);

    positions[i * 3] = px;
    positions[i * 3 + 1] = py;
    positions[i * 3 + 2] = pz;

    basePositions[i * 3] = px;
    basePositions[i * 3 + 1] = py;
    basePositions[i * 3 + 2] = pz;

    // Independent chaotic 3D drift velocities
    velocities[i * 3] = Math.sin(i * 1.618) * 0.18;
    velocities[i * 3 + 1] = Math.cos(i * 2.718) * 0.14;
    velocities[i * 3 + 2] = Math.sin(i * 3.141) * 0.18;

    phases[i] = i * 0.6180339 * Math.PI * 2;

    const baseCol = starPalette[i % starPalette.length];
    tempColor.copy(baseCol);
    colors[i * 3] = tempColor.r;
    colors[i * 3 + 1] = tempColor.g;
    colors[i * 3 + 2] = tempColor.b;
  }

  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  pGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const softCircleTex = nebulaSkySystem.getSharedSoftParticleTexture();
  const pMat = new THREE.PointsMaterial({
    size: 0.024,
    map: softCircleTex,
    alphaTest: 0.005,
    vertexColors: true,
    transparent: true,
    opacity: 0.24,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
  });

  const points = new THREE.Points(pGeo, pMat);
  points.name = 'audio_chromatic_particles';
  points.userData = {
    basePositions,
    velocities,
    phases,
    particleCount: pCount,
    radiusX: radiusX * 2.4,
    radiusZ: radiusZ * 2.4,
    minY: 1.0,
    maxY: maxY + 10.0,
    centerZ,
  };
  group.add(points);

  root.add(group);
}

/**
 * Reusable Builder: Travelling Electric Sparks (`перемещающиеся иногда сполохи электричества`)
 * across the Polished Dark Basalt Floor's Fractal & Circuit Schematics.
 */
export function buildFloorElectricCircuitSparks(opts: {
  root: THREE.Group;
  maxRadius: number;
  primaryHex: string;
  secondaryHex: string;
  goldHex: string;
}): void {
  const { root, maxRadius, primaryHex, secondaryHex, goldHex } = opts;
  const colors = [secondaryHex, goldHex, primaryHex];

  for (let i = 0; i < 6; i++) {
    const angle = (i * Math.PI) / 3 + Math.PI / 6;
    const sparkMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.02, 0.95),
      new THREE.MeshBasicMaterial({
        color: colors[i % colors.length],
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    sparkMesh.name = 'floor_electric_spark';
    sparkMesh.userData = {
      angle,
      maxRadius,
      speed: 2.8 + (i % 3) * 0.9,
      phase: i * 1.7,
    };
    sparkMesh.rotation.y = -angle;
    sparkMesh.position.set(
      Math.sin(angle) * (maxRadius * 0.4),
      0.024,
      -Math.cos(angle) * (maxRadius * 0.4)
    );
    root.add(sparkMesh);
  }
}

/**
 * Reusable Builder: Stylized 1.72m Human-Scale Figure of a Player in a VR Headset (`фигура игрока в VR-шлеме`)
 * to anchor the monumental architectural scale of the Gothic Cathedral, Plasma Columns, and Portals.
 */
export function buildVRExplorerScaleFigure(opts: {
  x: number;
  z: number;
  rotY: number;
  visorHex: string;
  trimHex: string;
}): THREE.Group {
  const { x, z, rotY, visorHex, trimHex } = opts;
  const fig = new THREE.Group();
  fig.position.set(x, 0, z);
  fig.rotation.y = rotY;

  const cloakMat = new THREE.MeshStandardMaterial({
    color: '#0d1322',
    roughness: 0.35,
    metalness: 0.65,
  });
  const visorMat = new THREE.MeshBasicMaterial({
    color: visorHex,
  });
  const trimBasicMat = new THREE.MeshBasicMaterial({
    color: trimHex,
    transparent: true,
    opacity: 0.65,
    side: THREE.DoubleSide,
  });

  // Grounding VR guardian boundary ring at feet
  const footRing = new THREE.Mesh(
    new THREE.RingGeometry(0.36, 0.42, 24),
    trimBasicMat
  );
  footRing.rotation.x = -Math.PI * 0.5;
  footRing.position.y = 0.018;
  fig.add(footRing);

  // Full cyber-gothic coat silhouette (0..1.44m)
  const coatBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.17, 0.28, 1.44, 12),
    cloakMat
  );
  coatBody.position.y = 0.72;
  fig.add(coatBody);

  // Human Head (y = 1.58m, slightly tilted upward in awe at the Oculus & Portals)
  const headGroup = new THREE.Group();
  headGroup.name = 'vr_explorer_visor';
  headGroup.position.set(0, 1.58, 0);
  headGroup.rotation.x = 0.16;

  const headSphere = new THREE.Mesh(
    new THREE.SphereGeometry(0.115, 14, 12),
    cloakMat
  );
  headGroup.add(headSphere);

  // Sleek VR Headset Visor (`игрок в VR-шлеме`) on the front (-Z) of the head
  const hmdNeonFront = new THREE.Mesh(
    new THREE.BoxGeometry(0.21, 0.085, 0.13),
    visorMat
  );
  hmdNeonFront.position.set(0, 0.01, -0.078);
  headGroup.add(hmdNeonFront);

  fig.add(headGroup);

  return fig;
}

/**
 * Reusable Builder: Central Portal Overhead Sign (`ARTMAZE // NEUROMICON PROJECT` + GitHub Link).
 */
export function buildArtmazeHeaderBanner(opts: {
  x: number;
  y: number;
  z: number;
  rotY?: number;
  width?: number;
  height?: number;
  accentHex: string;
  plasmaHex: string;
  repoUrl?: string;
  trimMat: THREE.Material;
}): THREE.Group {
  const {
    x,
    y,
    z,
    rotY = 0,
    width = 5.4,
    height = 1.35,
    accentHex,
    plasmaHex,
    repoUrl = 'github.com/AlexSheff/Neuromicon',
    trimMat,
  } = opts;

  const group = new THREE.Group();
  group.position.set(x, y, z);
  group.rotation.y = rotY;

  const backing = new THREE.Mesh(
    new THREE.BoxGeometry(width + 0.24, height + 0.2, 0.14),
    trimMat
  );
  backing.position.set(0, 0, -0.06);
  group.add(backing);

  const bannerTex = createArtmazeHeaderSignTexture(
    accentHex,
    plasmaHex,
    repoUrl
  );
  const face = new THREE.Mesh(
    new THREE.PlaneGeometry(width, height),
    new THREE.MeshBasicMaterial({ map: bannerTex })
  );
  face.position.set(0, 0, 0.02);
  group.add(face);

  return group;
}

/**
 * Merges an array of BufferGeometries into a single BufferGeometry and immediately disposes
 * the temporary input geometries so GPU memory remains 100% leak-free and draw calls stay minimal.
 */
function mergeBufferGeometries(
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

/**
 * Reusable Builder: Futuristic Sci-Fi / Gothic Portal with Connected 3D Power Wires & Glowing Plasma Conduits!
 * Replaces traditional doors everywhere (Threshold, Sector Halls I/II/III, all 1149 Rooms, and Void Fallback)
 * while using strictly 4 draw calls per portal:
 *  1) Merged Gothic-Sci-Fi Portal Archway + Side Induction Coils + 6 Curved 3D Power Cable Conduits
 *  2) Merged Neon Contour Strips + Status Luminaire + 4 Glowing Plasma Wire Energy Cores (`portal_wire_pulse`)
 *  3) Dimensional Portal Vortex Aperture (`portal_vortex_aperture`)
 *  4) Upper Telemetry Display Plaque (`createSignageTexture`)
 */
export function buildWiredSciFiGothicPortal(opts: {
  x: number;
  z: number;
  rotY?: number;
  width?: number;
  height?: number;
  frameMat: THREE.Material;
  vortexMat: THREE.Material;
  accentHex: string;
  plasmaHex?: string;
  statusColorHex?: string;
  plaqueTex: THREE.Texture;
  plaqueWidth?: number;
  plaqueHeight?: number;
  cableSpread?: number;
  phaseSeed?: number;
}): THREE.Group {
  const {
    x,
    z,
    rotY = 0,
    width = 2.6,
    height = 3.9,
    frameMat,
    vortexMat,
    statusColorHex,
    accentHex,
    plaqueTex,
    plaqueWidth = width * 0.88,
    plaqueHeight = 1.05,
    cableSpread = 1.0,
    phaseSeed = 0,
  } = opts;

  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.rotation.y = rotY;

  const halfW = width * 0.5;
  const partsFrameAndCables: THREE.BufferGeometry[] = [];
  const partsNeonAndWireCores: THREE.BufferGeometry[] = [];

  // 1. Stepped Sci-Fi/Gothic Threshold Plinth
  const plinth = new THREE.BoxGeometry(width * 1.16, 0.18, 0.62);
  plinth.translate(0, 0.09, 0.18);
  partsFrameAndCables.push(plinth);

  // 2. Left & Right Chamfered Portal Pillars + Side Induction Coils + Floor Cable Junction Boxes
  for (const side of [-1, 1]) {
    const px = side * (halfW - 0.16);
    const pillar = new THREE.BoxGeometry(0.32, height - 0.25, 0.42);
    pillar.translate(px, (height - 0.25) * 0.5 + 0.14, 0.16);
    partsFrameAndCables.push(pillar);

    // Floor Power Cable Junction Manifold Box outside each pillar base
    const jBox = new THREE.BoxGeometry(0.36, 0.34, 0.44);
    jBox.translate(side * (halfW + 0.22), 0.17, 0.28);
    partsFrameAndCables.push(jBox);

    // Mid-height Electromagnetic Induction Coil Ring on each pillar
    const coil = new THREE.CylinderGeometry(0.26, 0.26, 0.28, 8);
    coil.translate(px, height * 0.52, 0.2);
    partsFrameAndCables.push(coil);

    // Vertical Neon Portal Contour Strip along inner jamb
    const neonStrip = new THREE.BoxGeometry(0.055, height - 0.42, 0.08);
    neonStrip.translate(side * (halfW - 0.31), height * 0.48, 0.36);
    partsNeonAndWireCores.push(neonStrip);

    // 3D Connected Power Cable #1: Heavy Armored Floor Feeder Cable snaking from floor power grid into base junction box
    const floorCableCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(
        side * (halfW + 0.85 * cableSpread),
        0.04,
        1.45 * cableSpread
      ),
      new THREE.Vector3(
        side * (halfW + 0.52 * cableSpread),
        0.05,
        0.82 * cableSpread
      ),
      new THREE.Vector3(side * (halfW + 0.24), 0.18, 0.34),
    ]);
    partsFrameAndCables.push(
      new THREE.TubeGeometry(floorCableCurve, 8, 0.052, 6, false)
    );

    // Glowing Plasma Wire Core #1 running along the floor feeder cable into the portal
    const floorGlowCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(
        side * (halfW + 0.85 * cableSpread),
        0.095,
        1.45 * cableSpread
      ),
      new THREE.Vector3(
        side * (halfW + 0.52 * cableSpread),
        0.105,
        0.82 * cableSpread
      ),
      new THREE.Vector3(side * (halfW + 0.24), 0.24, 0.36),
    ]);
    partsNeonAndWireCores.push(
      new THREE.TubeGeometry(floorGlowCurve, 8, 0.024, 5, false)
    );

    // 3D Connected Power Cable #2: High-Voltage Catenary Loop from Base Junction Box up into Mid-Height Induction Coil
    const midLoopCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * (halfW + 0.24), 0.3, 0.28),
      new THREE.Vector3(
        side * (halfW + 0.58 * cableSpread),
        height * 0.27,
        0.42
      ),
      new THREE.Vector3(side * (halfW + 0.06), height * 0.52, 0.24),
    ]);
    partsFrameAndCables.push(
      new THREE.TubeGeometry(midLoopCurve, 8, 0.044, 6, false)
    );

    // Glowing Plasma Wire Core #2 along the side catenary loop
    const midGlowCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * (halfW + 0.24), 0.32, 0.33),
      new THREE.Vector3(
        side * (halfW + 0.62 * cableSpread),
        height * 0.27,
        0.46
      ),
      new THREE.Vector3(side * (halfW + 0.08), height * 0.52, 0.29),
    ]);
    partsNeonAndWireCores.push(
      new THREE.TubeGeometry(midGlowCurve, 8, 0.02, 5, false)
    );

    // 3D Connected Power Cable #3: Upper Umbilical Conduit from Mid Coil into the Gothic Arch Lintel Crown
    const upperCableCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * (halfW + 0.04), height * 0.58, 0.22),
      new THREE.Vector3(
        side * (halfW + 0.42 * cableSpread),
        height * 0.78,
        0.34
      ),
      new THREE.Vector3(side * (halfW - 0.15), height - 0.08, 0.24),
    ]);
    partsFrameAndCables.push(
      new THREE.TubeGeometry(upperCableCurve, 7, 0.038, 6, false)
    );
  }

  // 3. Upper Lintel Beam + Pointed Gothic Arch Crown
  const lintel = new THREE.BoxGeometry(width * 1.12, 0.38, 0.48);
  lintel.translate(0, height - 0.12, 0.18);
  partsFrameAndCables.push(lintel);

  const gothicCrown = new THREE.ConeGeometry(width * 0.36, 0.72, 4);
  gothicCrown.rotateY(Math.PI * 0.25);
  gothicCrown.translate(0, height + 0.38, 0.16);
  partsFrameAndCables.push(gothicCrown);

  // Upper Status Luminaire Bar under the portal lintel
  const statusLamp = new THREE.BoxGeometry(width * 0.68, 0.08, 0.16);
  statusLamp.translate(0, height - 0.32, 0.38);
  partsNeonAndWireCores.push(statusLamp);

  // Merge all frame & armored cable parts into Mesh #1 (1 draw call)
  const mergedFrameGeo = mergeBufferGeometries(partsFrameAndCables);
  const frameAndCablesMesh = new THREE.Mesh(mergedFrameGeo, frameMat);
  group.add(frameAndCablesMesh);

  // Merge all neon contours & glowing wire cores into Mesh #2 (1 draw call, animated pulse)
  const mergedNeonGeo = mergeBufferGeometries(partsNeonAndWireCores);
  const neonWireMat = new THREE.MeshBasicMaterial({
    color: statusColorHex ?? accentHex,
    transparent: true,
    opacity: 0.9,
  });
  const neonAndWiresMesh = new THREE.Mesh(mergedNeonGeo, neonWireMat);
  neonAndWiresMesh.name = 'portal_wire_pulse';
  neonAndWiresMesh.userData = { phaseSeed };
  group.add(neonAndWiresMesh);

  // Mesh #3: Deep Dimensional Recessed Void Chamber (depth = 0.45m)
  const tunnelDepth = 0.45;
  const innerW = width - 0.54;
  const innerH = height - 0.46;
  const centerY = 0.18 + innerH * 0.5;

  // Dark cosmic void backing plate
  const voidBacking = new THREE.Mesh(
    new THREE.PlaneGeometry(innerW, innerH),
    new THREE.MeshBasicMaterial({ color: '#03050c', side: THREE.DoubleSide })
  );
  voidBacking.position.set(0, centerY, -tunnelDepth);
  group.add(voidBacking);

  // Recessed tunnel lining walls (top, bottom, left, right)
  const tunnelJambs = new THREE.Mesh(
    new THREE.BoxGeometry(innerW, innerH, tunnelDepth),
    new THREE.MeshStandardMaterial({
      color: '#070a14',
      roughness: 0.35,
      metalness: 0.8,
    })
  );
  tunnelJambs.position.set(0, centerY, -tunnelDepth * 0.5);
  group.add(tunnelJambs);

  // Mesh #4: Glowing Event Horizon Plasma Vortex Aperture
  const vortexAperture = new THREE.Mesh(
    new THREE.PlaneGeometry(innerW * 0.98, innerH * 0.98),
    vortexMat
  );
  vortexAperture.name = 'portal_vortex_aperture';
  vortexAperture.userData = { phaseSeed };
  vortexAperture.position.set(0, centerY, -tunnelDepth * 0.5);
  group.add(vortexAperture);

  // Mesh #5A: Outer Rotating Stargate Dial Ring (kinetic celestial ring floating inside aperture)
  const ringRadius = Math.min(innerW, innerH) * 0.42;
  const stargateRing = new THREE.Mesh(
    new THREE.TorusGeometry(ringRadius, 0.036, 12, 36),
    new THREE.MeshStandardMaterial({
      color: statusColorHex ?? accentHex,
      emissive: statusColorHex ?? accentHex,
      emissiveIntensity: 0.95,
      roughness: 0.18,
      metalness: 0.92,
    })
  );
  stargateRing.name = 'portal_stargate_ring';
  stargateRing.userData = { phaseSeed, speed: (phaseSeed % 2 === 0 ? 1 : -1) * 0.38 };
  stargateRing.position.set(0, centerY, -tunnelDepth * 0.38);
  group.add(stargateRing);

  // Mesh #5B: Inner Counter-Rotating Stargate Ring with Radial Chevrons
  const innerRingRadius = ringRadius * 0.66;
  const innerStargateRing = new THREE.Mesh(
    new THREE.TorusGeometry(innerRingRadius, 0.024, 10, 28),
    new THREE.MeshStandardMaterial({
      color: accentHex,
      emissive: statusColorHex ?? accentHex,
      emissiveIntensity: 0.82,
      roughness: 0.22,
      metalness: 0.88,
    })
  );
  innerStargateRing.name = 'portal_inner_stargate_ring';
  innerStargateRing.userData = { phaseSeed, speed: (phaseSeed % 2 === 0 ? -1 : 1) * 0.55 };
  innerStargateRing.position.set(0, centerY, -tunnelDepth * 0.34);
  group.add(innerStargateRing);

  // Inner Concentric Event Horizon Glow Core
  const horizonCore = new THREE.Mesh(
    new THREE.RingGeometry(innerRingRadius * 0.25, innerRingRadius * 0.95, 32),
    new THREE.MeshBasicMaterial({
      color: statusColorHex ?? accentHex,
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    })
  );
  horizonCore.name = 'portal_horizon_core';
  horizonCore.userData = { phaseSeed };
  horizonCore.position.set(0, centerY, -tunnelDepth * 0.36);
  group.add(horizonCore);

  // Mesh #6: Built-in Sci-Fi/Gothic Telemetry Display Plaque above portal (1 draw call)
  const plaqueMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(plaqueWidth, plaqueHeight),
    new THREE.MeshBasicMaterial({ map: plaqueTex })
  );
  plaqueMesh.position.set(0, height + 0.22 + plaqueHeight * 0.5, 0.28);
  group.add(plaqueMesh);

  return group;
}

const SECTOR_HALL_META: Record<
  1 | 2 | 3,
  {
    title: string;
    subtitle: string;
    symbol: string;
    range: string;
    accentHex: string;
    plasmaHex: string;
    bgHex: string;
    branch: CorridorBranch;
    sceneSkyKey: string;
  }
> = {
  1: {
    title: 'SECTOR A · THE SOURCE CODE',
    subtitle: 'Rooms 01–11 (Purpose to Action · Pillars of Creation)',
    symbol: 'A·☉',
    range: 'SECTOR A (01–11)',
    accentHex: '#27e08a',
    plasmaHex: '#00d0ff',
    bgHex: '#060812',
    branch: 'ascend',
    sceneSkyKey: 'SECTOR_ROOM_1',
  },
  2: {
    title: 'SECTOR B · OPERATING SYSTEM',
    subtitle: 'Rooms 12–19 (Solitude to Algorithm · Cosmic Veil)',
    symbol: 'B·◯',
    range: 'SECTOR B (12–19)',
    accentHex: '#00d0ff',
    plasmaHex: '#7b2cbf',
    bgHex: '#050914',
    branch: 'descend',
    sceneSkyKey: 'SECTOR_ROOM_2',
  },
  3: {
    title: 'SECTOR C · THE UPGRADE',
    subtitle: 'Rooms 20–24 & 25 The Mirror (Deep Field)',
    symbol: 'C·✦',
    range: 'SECTOR C (20–25)',
    accentHex: '#b06bff',
    plasmaHex: '#00d0ff',
    bgHex: '#070614',
    branch: 'ascend',
    sceneSkyKey: 'SECTOR_ROOM_3',
  },
};

let sharedFloorGlowTex: THREE.Texture | null = null;
let sharedMoveHaloTex: THREE.Texture | null = null;

function getSharedFloorGlowTexture(): THREE.Texture {
  if (sharedFloorGlowTex) return sharedFloorGlowTex;
  if (typeof document === 'undefined') {
    const tex = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
    tex.needsUpdate = true;
    tex.userData = { cachedSignage: true };
    sharedFloorGlowTex = tex;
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
    size * 0.48
  );
  grad.addColorStop(0.0, 'rgba(255, 255, 255, 0.72)');
  grad.addColorStop(0.35, 'rgba(255, 255, 255, 0.34)');
  grad.addColorStop(0.7, 'rgba(255, 255, 255, 0.09)');
  grad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearFilter;
  tex.userData = { cachedSignage: true };
  sharedFloorGlowTex = tex;
  return tex;
}

function getSharedMoveHaloTexture(): THREE.Texture {
  if (sharedMoveHaloTex) return sharedMoveHaloTex;
  if (typeof document === 'undefined') {
    const tex = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
    tex.needsUpdate = true;
    tex.userData = { cachedSignage: true };
    sharedMoveHaloTex = tex;
    return tex;
  }
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(
    size * 0.5,
    size * 0.5,
    size * 0.18,
    size * 0.5,
    size * 0.5,
    size * 0.48
  );
  grad.addColorStop(0.0, 'rgba(255, 255, 255, 0.0)');
  grad.addColorStop(0.58, 'rgba(255, 255, 255, 0.14)');
  grad.addColorStop(0.78, 'rgba(255, 255, 255, 0.58)');
  grad.addColorStop(0.9, 'rgba(255, 255, 255, 0.18)');
  grad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearFilter;
  tex.userData = { cachedSignage: true };
  sharedMoveHaloTex = tex;
  return tex;
}

/**
 * Feathered translucent Star-Glass Observatory floor texture:
 * deep nocturnal mist pool with graceful curved starlight drifts guiding toward portals
 * and subtle suspended stardust motes — zero sharp CAD circles or tick marks.
 */
export function createStarGlassObservatoryTexture(
  accentHex: string,
  secondaryHex: string,
  portalAnglesRad: number[] = []
): THREE.CanvasTexture {
  if (typeof document === 'undefined') {
    const tex = new THREE.DataTexture(new Uint8Array(4 * 4 * 4), 4, 4);
    tex.needsUpdate = true;
    return tex as unknown as THREE.CanvasTexture;
  }

  const size = 1024;
  const cx = size * 0.5;
  const cy = size * 0.5;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, size, size);

  // Feathered deep nocturnal glass pool fading cleanly to zero at outer boundary
  const baseGrad = ctx.createRadialGradient(cx, cy, 18, cx, cy, size * 0.49);
  baseGrad.addColorStop(0.0, 'rgba(7, 12, 26, 0.52)');
  baseGrad.addColorStop(0.42, 'rgba(6, 10, 22, 0.30)');
  baseGrad.addColorStop(0.75, 'rgba(4, 7, 16, 0.10)');
  baseGrad.addColorStop(1.0, 'rgba(4, 6, 14, 0.0)');
  ctx.fillStyle = baseGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.49, 0, Math.PI * 2);
  ctx.fill();

  const accentColor = new THREE.Color(accentHex);
  const secondaryColor = new THREE.Color(secondaryHex);
  const acR = Math.round(accentColor.r * 255);
  const acG = Math.round(accentColor.g * 255);
  const acB = Math.round(accentColor.b * 255);
  const scR = Math.round(secondaryColor.r * 255);
  const scG = Math.round(secondaryColor.g * 255);
  const scB = Math.round(secondaryColor.b * 255);

  // Soft translucent nebula wisps echoing sky palette on the floor glass
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2 + 0.4;
    const dist = 120 + (i % 2) * 95;
    const wx = cx + Math.cos(ang) * dist;
    const wy = cy + Math.sin(ang) * dist;
    const wGrad = ctx.createRadialGradient(wx, wy, 6, wx, wy, 175);
    const col = i % 2 === 0 ? `${acR},${acG},${acB}` : `${scR},${scG},${scB}`;
    wGrad.addColorStop(0.0, `rgba(${col}, 0.085)`);
    wGrad.addColorStop(0.6, `rgba(${col}, 0.025)`);
    wGrad.addColorStop(1.0, `rgba(${col}, 0.0)`);
    ctx.fillStyle = wGrad;
    ctx.beginPath();
    ctx.arc(wx, wy, 175, 0, Math.PI * 2);
    ctx.fill();
  }

  // Graceful curved starlight drift paths toward each portal (zero harsh straight spokes)
  portalAnglesRad.forEach((worldAngle, idx) => {
    const ca = worldAngle - Math.PI * 0.5;
    const x0 = cx + Math.cos(ca) * 58;
    const y0 = cy + Math.sin(ca) * 58;
    const x1 = cx + Math.cos(ca) * 456;
    const y1 = cy + Math.sin(ca) * 456;
    const bendSign = idx % 2 === 0 ? 1 : -1;
    const perp = ca + Math.PI * 0.5;
    const cpx = cx + Math.cos(ca) * 250 + Math.cos(perp) * 34 * bendSign;
    const cpy = cy + Math.sin(ca) * 250 + Math.sin(perp) * 34 * bendSign;

    const rayGrad = ctx.createLinearGradient(x0, y0, x1, y1);
    rayGrad.addColorStop(0.0, `rgba(${acR}, ${acG}, ${acB}, 0.02)`);
    rayGrad.addColorStop(0.45, `rgba(${acR}, ${acG}, ${acB}, 0.24)`);
    rayGrad.addColorStop(0.85, `rgba(${scR}, ${scG}, ${scB}, 0.14)`);
    rayGrad.addColorStop(1.0, `rgba(${scR}, ${scG}, ${scB}, 0.0)`);
    ctx.strokeStyle = rayGrad;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(cpx, cpy, x1, y1);
    ctx.stroke();
  });

  // Subtle floor stardust pinpoints scattered across the translucent glass
  for (let s = 0; s < 54; s++) {
    const ang = s * 2.3999632;
    const rad = 40 + Math.sqrt((s + 1) / 54) * 410;
    const sx = cx + Math.cos(ang) * rad;
    const sy = cy + Math.sin(ang) * rad;
    const dotR = s % 6 === 0 ? 2.1 : 1.1;
    ctx.fillStyle =
      s % 3 === 0
        ? `rgba(${acR}, ${acG}, ${acB}, 0.42)`
        : `rgba(${scR}, ${scG}, ${scB}, 0.34)`;
    ctx.beginPath();
    ctx.arc(sx, sy, dotR, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Merges soft feathered radial floor light pools directly underneath floating portals into 1 single draw call,
 * grounding their spatial placement organically without clunky solid legs or hard CAD rings.
 */
export function buildPortalFloorTetherHalos(
  root: THREE.Object3D,
  positions: Array<{ x: number; z: number }>,
  accentHex: string,
  opacity = 0.28
): void {
  if (positions.length === 0) return;
  const parts: THREE.BufferGeometry[] = [];
  for (const pos of positions) {
    const pool = new THREE.CircleGeometry(1.75, 28);
    pool.rotateX(-Math.PI * 0.5);
    pool.translate(pos.x, 0.022, pos.z);
    parts.push(pool);
  }
  const merged = mergeBufferGeometries(parts);
  const mesh = new THREE.Mesh(
    merged,
    new THREE.MeshBasicMaterial({
      color: accentHex,
      map: getSharedFloorGlowTexture(),
      transparent: true,
      opacity,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    })
  );
  mesh.name = 'portal_floor_tether_halos';
  root.add(mesh);
}

/**
 * Builds the Grand Gothic-Plasma-Cosmic Cathedral Starting Hall (Threshold) and the 3 Sector Halls (I, II, III)
 * driven by the 4-Layer Real Astronomical Nebula Sky & OKLab Palette Lighting System (TZ.md §3 & §4).
 */
export class CorridorBuilder {
  public static buildThresholdHall(
    root: THREE.Group,
    scene: THREE.Scene,
    state: HubPlayerState,
    registerTarget: (
      mesh: THREE.Object3D,
      target: SpatialInteractiveTarget
    ) => void,
    walkableMeshes: THREE.Object3D[]
  ): { screenConfig: SpatialArtScreenConfig } {
    // 1. Mount 4-Layer Real Astronomical Nebula Sky (`NEB_0001` Carina Nebula Cosmic Cliffs) + Twilight Rig
    const skyRig = nebulaSkySystem.mountRoomSkyAndLighting(
      'THRESHOLD',
      root,
      scene,
      {
        qualityTier: state.comfort.qualityTier,
        reducedMotion: state.comfort.reducedMotion,
      }
    );

    const primaryHex = skyRig.palette[0] ?? '#e5c158';
    const secondaryHex = skyRig.palette[2] ?? '#68c8ff';

    // 1. Invisible Walkable Floor (Zero heavy stone platform blocking the open cosmic abyss!)
    const invisibleFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(60, 60),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    invisibleFloor.rotation.x = -Math.PI * 0.5;
    invisibleFloor.position.y = 0;
    root.add(invisibleFloor);
    walkableMeshes.push(invisibleFloor);

    // Feathered Star-Glass Observatory floor disk with clean radial starlight drifts pointing strictly to the panoramic stations
    const observatoryTex = createStarGlassObservatoryTexture(
      primaryHex,
      secondaryHex,
      [
        -Math.PI * 0.46,
        -Math.PI * 0.34,
        -Math.PI * 0.16,
        0,
        Math.PI * 0.16,
        Math.PI * 0.34,
        Math.PI * 0.46,
      ]
    );
    const observatoryFloor = new THREE.Mesh(
      new THREE.CircleGeometry(17.5, 64),
      new THREE.MeshBasicMaterial({
        map: observatoryTex,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    observatoryFloor.rotation.x = -Math.PI * 0.5;
    observatoryFloor.position.set(0, 0.012, -1.5);
    observatoryFloor.name = 'threshold_observatory_floor';
    root.add(observatoryFloor);

    // Subtle feathered stardust ring guiding first forward step
    const floorRing = new THREE.Mesh(
      new THREE.CircleGeometry(1.95, 48),
      new THREE.MeshBasicMaterial({
        color: primaryHex,
        map: getSharedMoveHaloTexture(),
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.32,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    floorRing.rotation.x = -Math.PI * 0.5;
    floorRing.position.set(0, 0.016, 1.8);
    floorRing.name = 'onboarding_move_ring';
    root.add(floorRing);

    // 2. Unobstructed Central 00 Intro Screen + Left Music Wing + Right 24+1 Wing
    buildThresholdSpatialArchitecture({
      root,
      primaryHex,
      secondaryHex,
      registerTarget: (mesh, target) => registerTarget(mesh, target),
    });

    // 3. High Celestial Ritual Constellations above the horizon (2 draw calls total)
    buildThresholdConstellations(root, 27.5);

    // 4. Serene Sparse Starfield Particles in Open Space (zero foreground visual noise)
    buildAudioReactiveBubblesAndParticles({
      root,
      radiusX: 14.0,
      radiusZ: 14.0,
      minY: 2.2,
      maxY: 9.0,
      bubbleCount: 0,
      particleCount: 90,
    });

    // 5. Floating Stargate Apertures in Wide Unobstructed Semicircle Around Center Intro Screen
    const atriumGroup = new THREE.Group();
    atriumGroup.name = 'threshold_atrium_reveal_group';
    root.add(atriumGroup);

    type ThresholdSectorDoorSpec =
      | {
          kind: 'segment-portal';
          segment: 1 | 2 | 3;
          x: number;
          z: number;
          rotY: number;
          branch: CorridorBranch;
          symbol: string;
          title: string;
          subtitle: string;
          accentHex: string;
          plasmaHex: string;
        }
      | {
          kind: 'corridor-door';
          roomId: string;
          x: number;
          z: number;
          rotY: number;
          branch: CorridorBranch;
          symbol: string;
          title: string;
          subtitle: string;
          accentHex: string;
          plasmaHex: string;
        };

    const cosmicDoorsSpec: ThresholdSectorDoorSpec[] = [
      {
        kind: 'segment-portal',
        segment: 1,
        x: -10.8,
        z: -3.2,
        rotY: 0.66,
        branch: 'ascend',
        symbol: 'A',
        title: 'SECTOR A · 01–11',
        subtitle: 'The Source Code',
        accentHex: SECTOR_HALL_META[1].accentHex,
        plasmaHex: SECTOR_HALL_META[1].plasmaHex,
      },
      {
        kind: 'segment-portal',
        segment: 2,
        x: -5.6,
        z: -8.2,
        rotY: 0.34,
        branch: 'descend',
        symbol: 'B',
        title: 'SECTOR B · 12–19',
        subtitle: 'Operating System',
        accentHex: SECTOR_HALL_META[2].accentHex,
        plasmaHex: SECTOR_HALL_META[2].plasmaHex,
      },
      {
        kind: 'segment-portal',
        segment: 3,
        x: 5.6,
        z: -8.2,
        rotY: -0.34,
        branch: 'ascend',
        symbol: 'C',
        title: 'SECTOR C · 20–24',
        subtitle: 'The Upgrade',
        accentHex: SECTOR_HALL_META[3].accentHex,
        plasmaHex: SECTOR_HALL_META[3].plasmaHex,
      },
      {
        kind: 'corridor-door',
        roomId: 'ROOM_025',
        x: 10.8,
        z: -3.2,
        rotY: -0.66,
        branch: 'ascend',
        symbol: 'D',
        title: '25 · THE MIRROR',
        subtitle: 'Carrier Element',
        accentHex: '#f5d98a',
        plasmaHex: '#9d4edd',
      },
    ];

    // 6. South Orbital Portal: Direct Walkable Entrance to the 3D Exhibition Gallery (25 Artworks)
    const galleryPortal = buildRoundPortalNode({
      x: 0,
      y: 2.2,
      z: 14.2,
      rotY: Math.PI,
      targetId: 'THRESHOLD_GALLERY_PORTAL',
      node: {
        id: 'EXHIBITION_GALLERY',
        symbol: '❖',
        title: '3D ART GALLERY',
        titleRu: '3D ГАЛЕРЕЯ',
        dimension: 'NEUROMICON 25',
        dimensionRu: '25 КАРТИН',
        branch: 'ascend',
        segment: 1,
        status: 'ready',
      } as unknown as WorldGraphNode,
      visited: false,
      accentHex: '#e5c158',
      plasmaHex: '#00d0ff',
      phaseSeed: 9.4,
    });
    atriumGroup.add(galleryPortal);
    registerTarget(galleryPortal, {
      id: 'THRESHOLD_GALLERY_PORTAL',
      kind: 'gallery-portal',
      title: '❖ 3D Exhibition Gallery',
      titleRu: '❖ 3D Выставочная галерея',
      subtitle: 'Neuromicon 25 · Uncropped Works',
      subtitleRu: 'Neuromicon 25 · Все картины',
    });

    // 7. Southern Amphitheater Arc: 6 Standalone Musical Worlds (unique YouTube tracks)
    STANDALONE_MUSIC_WORLDS.forEach((world, wIdx) => {
      const targetId = `THRESHOLD_MUSIC_WORLD_${world.id}`;
      const [px, pz] = world.portalPos;
      const worldPortal = buildRoundPortalNode({
        x: px,
        y: 2.2,
        z: pz,
        rotY: world.portalRotY,
        targetId,
        node: {
          id: `WORLD_${world.id.toUpperCase()}`,
          symbol: world.symbol,
          title: world.title.toUpperCase(),
          titleRu: world.titleRu.toUpperCase(),
          dimension: 'MUSICAL WORLD',
          dimensionRu: 'МУЗЫКАЛЬНЫЙ МИР',
          branch: 'ascend',
          segment: 1,
          status: 'ready',
        } as unknown as WorldGraphNode,
        visited: Boolean(state.visitedMusicWorlds?.includes(world.id)),
        accentHex: world.palette[0],
        plasmaHex: world.palette[1],
        phaseSeed: 3.1 + wIdx * 1.17,
      });
      atriumGroup.add(worldPortal);
      registerTarget(worldPortal, {
        id: targetId,
        kind: 'standalone-world-portal',
        musicWorldId: world.id,
        title: `${world.symbol} ${world.title}`,
        titleRu: `${world.symbol} ${world.titleRu}`,
        subtitle: world.subtitle,
        subtitleRu: world.subtitleRu,
      });
    });

    // 7B. West Channel Albums Nexus Portal (14 @Neuromicon Collections · 221 3D Track Rooms)
    const firstCol = CHANNEL_COLLECTIONS[0];
    const collectionsPortal = buildRoundPortalNode({
      x: -12.6,
      y: 2.2,
      z: 1.8,
      rotY: Math.PI * 0.44,
      targetId: 'THRESHOLD_COLLECTION_HUB',
      node: {
        id: 'CHANNEL_ALBUMS_NEXUS',
        symbol: '♫',
        title: `${CHANNEL_COLLECTIONS.length} ALBUMS`,
        titleRu: `${CHANNEL_COLLECTIONS.length} АЛЬБОМОВ`,
        dimension: `${ALL_CHANNEL_TRACK_WORLDS.length} TRACK ROOMS`,
        dimensionRu: `${ALL_CHANNEL_TRACK_WORLDS.length} КОМНАТ ТРЕКОВ`,
        branch: 'ascend',
        segment: 1,
        status: 'ready',
      } as unknown as WorldGraphNode,
      visited: (state.visitedCollections?.length ?? 0) > 0,
      accentHex: firstCol?.palette[0] ?? '#7ab8f5',
      plasmaHex: firstCol?.palette[1] ?? '#00d0ff',
      phaseSeed: 6.2,
    });
    atriumGroup.add(collectionsPortal);
    registerTarget(collectionsPortal, {
      id: 'THRESHOLD_COLLECTION_HUB',
      kind: 'collection-portal',
      collectionId: firstCol?.id ?? 'quantum-reunion',
      title: `♫ @Neuromicon · ${CHANNEL_COLLECTIONS.length} Albums`,
      titleRu: `♫ @Neuromicon · ${CHANNEL_COLLECTIONS.length} альбомов`,
      subtitle: `${ALL_CHANNEL_TRACK_WORLDS.length} Track Rooms & Video Player`,
      subtitleRu: `${ALL_CHANNEL_TRACK_WORLDS.length} комнат треков и видеоплеер`,
    });

    buildPortalFloorTetherHalos(
      atriumGroup,
      [
        ...cosmicDoorsSpec.map((s) => ({ x: s.x, z: s.z })),
        { x: 0, z: 14.2 },
        { x: -12.6, z: 1.8 },
        ...STANDALONE_MUSIC_WORLDS.map((w) => ({
          x: w.portalPos[0],
          z: w.portalPos[1],
        })),
      ],
      primaryHex,
      0.24
    );

    cosmicDoorsSpec.forEach((spec, idx) => {
      const targetId =
        spec.kind === 'corridor-door'
          ? `THRESHOLD_SECTOR_D_${spec.roomId}`
          : `THRESHOLD_SECTOR_${spec.segment}`;

      const portalGroup = buildRoundPortalNode({
        x: spec.x,
        y: 2.2,
        z: spec.z,
        rotY: spec.rotY,
        targetId,
        node: {
          id: spec.kind === 'corridor-door' ? spec.roomId : `SECTOR_${spec.segment}`,
          symbol: spec.symbol,
          title: spec.title,
          titleRu: spec.title,
          dimension: spec.subtitle,
          dimensionRu: spec.subtitle,
          branch: spec.branch,
          segment: spec.kind === 'corridor-door' ? 3 : spec.segment,
          status: 'ready',
        } as unknown as WorldGraphNode,
        visited: false,
        accentHex: spec.accentHex,
        plasmaHex: spec.plasmaHex,
        phaseSeed: idx * 1.618,
      });

      atriumGroup.add(portalGroup);
      if (spec.kind === 'corridor-door') {
        registerTarget(portalGroup, {
          id: targetId,
          kind: 'corridor-door',
          roomId: spec.roomId,
          status: 'ready',
          branch: spec.branch,
          segment: 3,
          title: spec.title,
          titleRu: spec.title,
          subtitle: spec.subtitle,
          subtitleRu: spec.subtitle,
        });
      } else {
        registerTarget(portalGroup, {
          id: targetId,
          kind: 'segment-portal',
          branch: spec.branch,
          segment: spec.segment,
          title: spec.title,
          titleRu: spec.title,
          subtitle: spec.subtitle,
          subtitleRu: spec.subtitle,
        });
      }
    });

    return {
      screenConfig: {
        id: 'SPATIAL_ART_THRESHOLD_INTRO',
        worldPosition: [0, 2.45, -10.19],
        rotationY: 0,
        widthMeters: 3.6,
        heightMeters: 2.025,
        youtubeId: YOUTUBE_INTRO_HERO_ID,
        title: '00 · Neuromicon Intro',
        titleRu: '00 · Neuromicon (Интро)',
        subtitle: 'Central Universe Cinema',
        subtitleRu: 'Центральный кинозал',
        symbol: '00',
        accentHex: '#00d0ff',
        mode: 'intro',
      },
    };
  }

  /**
   * Animates Swirling Quartz Plasma Columns, Serene Plasma Filaments,
   * Travelling Floor Circuit Electric Sparks, VR Explorer Scale Figures, and
   * Multi-Scale Interactive Iridescent Soap Bubbles & 4-Archetype Chromatic Particles across ALL rooms and halls!
   * Strictly frozen when game clock is paused (`dt <= 0`).
   * Uses stateful `dt` velocity integration (zero `timeSec * dynamicBand` phase jumps, zero epileptic strobing).
   */
  private static readonly _scratchBubbleColor = new THREE.Color();
  private static readonly _scratchBubbleEmissive = new THREE.Color();
  private static readonly _scratchBubbles: THREE.Mesh[] = [];

  public static updateDynamicAtmosphere(
    root: THREE.Object3D,
    timeSec: number,
    reducedMotion = false,
    hoveredTargetId: string | null = null
  ): void {
    const spectrum = spatialAudioSystem.getMultiBandSpectrum(timeSec);
    const bands = spectrum.bands;
    const beat = spectrum.beatPulse;
    const kick = spectrum.drumKick;
    const snare = spectrum.drumSnare;
    const tonePitch = spectrum.tonePitch;
    const toneHz = spectrum.toneHz;
    const centroid = spectrum.spectralCentroid;
    const energy = spectrum.overallEnergy;

    // Update Threshold ritual sky constellations & observatory wing monuments smoothly
    updateThresholdConstellations(root, timeSec, energy, reducedMotion);
    updateSpatialMonuments(
      root,
      timeSec,
      energy,
      reducedMotion,
      hoveredTargetId
    );

    // Compute smooth bounded frame delta `dt` from `timeSec` stored on `root.userData`
    const prevTime =
      typeof root.userData?.lastAtmosTimeSec === 'number'
        ? (root.userData.lastAtmosTimeSec as number)
        : timeSec - 0.016;
    const rawDt = timeSec - prevTime;
    const dt =
      rawDt > 0 && rawDt < 0.25 ? Math.min(0.033, Math.max(0.001, rawDt)) : 0.016;
    root.userData = root.userData || {};
    root.userData.lastAtmosTimeSec = timeSec;

    const bubbles = this._scratchBubbles;
    bubbles.length = 0;

    // Track current portal gaze intensity so child rings/apertures inside each portal respond smoothly
    let activePortalGaze = 0;

    // Pass 1: Collect soap bubbles and update non-bubble elements + orbital floating portals
    root.traverse((obj) => {
      if (obj.name.startsWith('round_portal_')) {
        const u = obj.userData as Partial<PortalNodeUserData>;
        if (typeof u.baseY !== 'number') {
          u.baseY = obj.position.y;
        }
        const isHovered = Boolean(
          hoveredTargetId &&
            (u.targetId === hoveredTargetId || u.id === hoveredTargetId)
        );
        u.hovered = isHovered;
        const curGaze = typeof u.gazeIntensity === 'number' ? u.gazeIntensity : 0;
        const nextGaze =
          curGaze + ((isHovered ? 1 : 0) - curGaze) * Math.min(1, dt * 6.5);
        u.gazeIntensity = nextGaze;
        activePortalGaze = nextGaze;

        const seed = typeof u.phaseSeed === 'number' ? u.phaseSeed : 0;
        if (!reducedMotion) {
          obj.position.y = u.baseY + Math.sin(timeSec * 0.72 + seed) * 0.085;
          obj.scale.setScalar(1.0 + nextGaze * 0.055);
        } else {
          obj.position.y = u.baseY;
          obj.scale.setScalar(1.0 + nextGaze * 0.025);
        }
      } else if (obj.name === 'audio_soap_bubble') {
        bubbles.push(obj as THREE.Mesh);
      } else if (obj.name === 'plasma_vortex_core') {
        const mesh = obj as THREE.Mesh;
        const mat = mesh.material as THREE.MeshBasicMaterial;
        const seed = (mesh.userData?.phaseSeed as number) ?? 0;
        const bandVal = bands[Math.floor(seed * 3) & 15] ?? 0;
        if (!reducedMotion) {
          // Slow serene rotation
          mesh.rotation.y += (0.08 + bandVal * 0.12) * dt;
          mat.opacity =
            0.62 + Math.sin(timeSec * 0.45 + seed) * 0.08 + bandVal * 0.1;
        } else {
          mat.opacity = 0.7;
        }
      } else if (obj.name === 'plasma_vortex_helix') {
        const mesh = obj as THREE.Mesh;
        const seed = (mesh.userData?.phaseSeed as number) ?? 0;
        const bandVal = bands[Math.floor(seed * 5) & 15] ?? 0;
        if (!reducedMotion) {
          mesh.rotation.y -= (0.1 + bandVal * 0.1) * dt;
        }
      } else if (obj.name === 'plasma_floor_pool') {
        const mesh = obj as THREE.Mesh;
        const mat = mesh.material as THREE.MeshBasicMaterial;
        const seed = (mesh.userData?.phaseSeed as number) ?? 0;
        if (!reducedMotion) {
          mat.opacity =
            0.15 + Math.sin(timeSec * 0.45 + seed) * 0.03 + beat * 0.06;
        }
      } else if (obj.name === 'plasma_lightning_arc') {
        const line = obj as THREE.LineSegments;
        const mat = line.material as THREE.LineBasicMaterial;
        const seed = (line.userData?.phaseSeed as number) ?? 0;
        if (reducedMotion) {
          mat.opacity = 0;
        } else {
          // Slow, peaceful celestial plasma filament wave
          line.rotation.y += 0.06 * dt;
          const slowWave =
            Math.sin(timeSec * 0.28 + seed * 2.1) *
            Math.cos(timeSec * 0.42 - seed * 1.3);
          const env = Math.max(0, (slowWave - 0.35) / 0.65);
          mat.opacity = Math.min(0.38, env * env * 0.32 + beat * 0.06);
        }
      } else if (obj.name === 'floor_electric_spark') {
        const spark = obj as THREE.Mesh;
        const mat = spark.material as THREE.MeshBasicMaterial;
        const {
          angle = 0,
          maxRadius = 8,
          speed = 2.8,
          phase = 0,
        } = (spark.userData as {
          angle?: number;
          maxRadius?: number;
          speed?: number;
          phase?: number;
        }) ?? {};
        if (reducedMotion) {
          mat.opacity = 0.3;
        } else {
          // Slow, graceful radial glide
          const span = Math.max(2.5, maxRadius - 1.6);
          const calmSpeed = speed * 0.1;
          const progress = ((timeSec * calmSpeed + phase) % span) / span;
          const dist = 1.4 + progress * span;
          spark.position.x = Math.sin(angle) * dist;
          spark.position.z = -Math.cos(angle) * dist;
          const edgeEnvelope = Math.sin(progress * Math.PI);
          mat.opacity = edgeEnvelope * (0.38 + beat * 0.12);
        }
      } else if (obj.name === 'vr_explorer_visor') {
        if (!reducedMotion) {
          obj.rotation.y = Math.sin(timeSec * 0.45) * 0.12;
        }
      } else if (obj.name === 'portal_wire_pulse') {
        const mesh = obj as THREE.Mesh;
        const mat = mesh.material as THREE.MeshBasicMaterial;
        const seed = (mesh.userData?.phaseSeed as number) ?? 0;
        if (reducedMotion) {
          mat.opacity = 0.85;
        } else {
          mat.opacity =
            0.66 + Math.sin(timeSec * 1.25 + seed) * 0.14 + beat * 0.12;
        }
      } else if (obj.name === 'portal_window_aperture') {
        const mesh = obj as THREE.Mesh;
        const mat = mesh.material as THREE.MeshBasicMaterial;
        const seed = (mesh.userData?.phaseSeed as number) ?? 0;
        const parentGaze =
          (mesh.parent?.userData as Partial<PortalNodeUserData> | undefined)
            ?.gazeIntensity ?? activePortalGaze;
        if (!reducedMotion) {
          mesh.rotation.z += (0.06 + parentGaze * 0.22) * dt;
          mat.opacity = Math.min(
            1.0,
            0.84 + Math.sin(timeSec * 0.8 + seed) * 0.05 + parentGaze * 0.12
          );
        } else {
          mat.opacity = 0.92;
        }
      } else if (obj.name === 'portal_vortex_aperture') {
        const mesh = obj as THREE.Mesh;
        const mat = mesh.material as THREE.MeshStandardMaterial;
        const seed = (mesh.userData?.phaseSeed as number) ?? 0;
        if (mat && 'emissiveIntensity' in mat && !reducedMotion) {
          mat.emissiveIntensity =
            0.32 + Math.sin(timeSec * 0.95 + seed) * 0.08 + beat * 0.15;
        }
      } else if (obj.name === 'portal_stargate_ring') {
        const mesh = obj as THREE.Mesh;
        const speed = (mesh.userData?.speed as number) ?? 0.34;
        const parentGaze =
          (mesh.parent?.userData as Partial<PortalNodeUserData> | undefined)
            ?.gazeIntensity ?? activePortalGaze;
        const mat = mesh.material as THREE.MeshStandardMaterial;
        if (mat && 'emissiveIntensity' in mat) {
          mat.emissiveIntensity = 0.88 + parentGaze * 0.52;
        }
        if (!reducedMotion) {
          mesh.rotation.z += speed * dt * (1 + beat * 0.2 + parentGaze * 1.35);
        }
      } else if (obj.name === 'portal_inner_stargate_ring') {
        const mesh = obj as THREE.Mesh;
        const speed = (mesh.userData?.speed as number) ?? -0.48;
        const parentGaze =
          (mesh.parent?.userData as Partial<PortalNodeUserData> | undefined)
            ?.gazeIntensity ?? activePortalGaze;
        const mat = mesh.material as THREE.MeshStandardMaterial;
        if (mat && 'emissiveIntensity' in mat) {
          mat.emissiveIntensity = 0.72 + parentGaze * 0.48;
        }
        if (!reducedMotion) {
          mesh.rotation.z += speed * dt * (1 + beat * 0.2 + parentGaze * 1.5);
        }
      } else if (obj.name === 'portal_horizon_core') {
        const mesh = obj as THREE.Mesh;
        const mat = mesh.material as THREE.MeshBasicMaterial;
        const seed = (mesh.userData?.phaseSeed as number) ?? 0;
        const parentGaze =
          (mesh.parent?.userData as Partial<PortalNodeUserData> | undefined)
            ?.gazeIntensity ?? activePortalGaze;
        if (!reducedMotion) {
          mesh.rotation.z -= (0.14 + parentGaze * 0.28) * dt;
          mat.opacity = Math.min(
            0.72,
            0.28 + Math.sin(timeSec * 0.95 + seed) * 0.06 + beat * 0.1 + parentGaze * 0.26
          );
        } else {
          mat.opacity = 0.3 + parentGaze * 0.22;
        }
      }
    });

    // Pass 2: Multi-Scale Soap Bubble 3D Lissajous Currents + Bubble-to-Bubble Elastic Dipole & Hue Resonance
    const bubbleCount = bubbles.length;
    for (let i = 0; i < bubbleCount; i++) {
      const bA = bubbles[i];
      const uA = bA.userData as {
        bandIndex: number;
        baseHue: number;
        baseX: number;
        baseY: number;
        baseZ: number;
        curX: number;
        curY: number;
        curZ: number;
        vx: number;
        vy: number;
        vz: number;
        baseRadius: number;
        sizeTier: 'macro' | 'meso' | 'micro';
        phaseSeed: number;
        freqX: number;
        freqY: number;
        freqZ: number;
        orbitRx: number;
        orbitRy: number;
        orbitRz: number;
        spinY: number;
        spinZ: number;
        smoothBand: number;
        sympatheticHueShift: number;
        interactionSquash: number;
      };

      const rawBand = bands[uA.bandIndex & 15] ?? 0;
      uA.smoothBand += (rawBand - uA.smoothBand) * Math.min(1, dt * 6.5);
      const bandVal = uA.smoothBand;

      if (typeof uA.curX !== 'number') {
        uA.curX = uA.baseX ?? bA.position.x;
        uA.curY = uA.baseY ?? bA.position.y;
        uA.curZ = uA.baseZ ?? bA.position.z;
        uA.vx = 0;
        uA.vy = 0;
        uA.vz = 0;
        uA.spinY = uA.phaseSeed ?? 0;
        uA.spinZ = 0;
        uA.sympatheticHueShift = 0;
        uA.interactionSquash = 0;
      }

      if (!reducedMotion) {
        // Deep, slow, tranquil drifting trajectory (ultra-calm cosmic drift)
        const fx = (uA.freqX ?? 0.32) * 0.05;
        const fy = (uA.freqY ?? 0.41) * 0.05;
        const fz = (uA.freqZ ?? 0.29) * 0.05;
        const rx = (uA.orbitRx ?? 0.65) * (0.4 + bandVal * 0.1);
        const ry = (uA.orbitRy ?? 0.45) * (0.4 + bandVal * 0.1);
        const rz = (uA.orbitRz ?? 0.65) * (0.4 + bandVal * 0.1);
        const seed = uA.phaseSeed ?? 0;

        const targetX =
          uA.baseX +
          Math.sin(timeSec * fx + seed) * rx +
          Math.cos(timeSec * (fx * 1.618) - seed) * (rx * 0.25);
        const targetY =
          uA.baseY +
          Math.cos(timeSec * fy + seed * 1.3) * ry +
          Math.sin(timeSec * (fy * 0.5) + seed) * 0.08 +
          bandVal * 0.12;
        const targetZ =
          uA.baseZ +
          Math.cos(timeSec * fz + seed * 0.7) * rz +
          Math.sin(timeSec * (fz * 1.414) + seed) * (rz * 0.25);

        // Soft, gentle spring force
        let ax = (targetX - uA.curX) * 0.15;
        let ay = (targetY - uA.curY) * 0.15;
        let az = (targetZ - uA.curZ) * 0.15;

        let huePull = 0;
        let squashTarget = 0;

        // Gentle bubble interactions
        for (let j = 0; j < bubbleCount; j++) {
          if (i === j) continue;
          const bB = bubbles[j];
          const uB = bB.userData;
          const bx = (uB.curX as number) ?? bB.position.x;
          const by = (uB.curY as number) ?? bB.position.y;
          const bz = (uB.curZ as number) ?? bB.position.z;
          const dx = uA.curX - bx;
          const dy = uA.curY - by;
          const dz = uA.curZ - bz;
          const distSq = dx * dx + dy * dy + dz * dz;
          const interactRadius = 3.2;

          if (distSq > 0.0001 && distSq < interactRadius * interactRadius) {
            const dist = Math.sqrt(distSq);
            const closeness = 1 - dist / interactRadius;
            const nx = dx / dist;
            const ny = dy / dist;
            const nz = dz / dist;

            const minSep = (uA.baseRadius + (uB.baseRadius ?? 0.28)) * 2.2;
            if (dist < minSep) {
              const repulse = ((minSep - dist) / minSep) * 0.25;
              ax += nx * repulse;
              ay += ny * repulse * 0.2;
              az += nz * repulse;
              squashTarget = Math.max(
                squashTarget,
                ((minSep - dist) / minSep) * 0.05
              );
            }

            const swirlStrength = closeness * closeness * 0.08;
            ax += -nz * swirlStrength;
            az += nx * swirlStrength;

            const otherHue = (uB.baseHue as number) ?? 0;
            huePull += (otherHue - uA.baseHue) * closeness * 0.15;
          }
        }

        const damping = Math.exp(-3.2 * dt);
        uA.vx = (uA.vx + ax * dt) * damping;
        uA.vy = (uA.vy + ay * dt) * damping;
        uA.vz = (uA.vz + az * dt) * damping;

        // Strictly clamp bubble speed to 0.05 m/s for tranquil, serene movement
        const maxBubbleV = 0.05;
        const bSpeedSq = uA.vx * uA.vx + uA.vy * uA.vy + uA.vz * uA.vz;
        if (bSpeedSq > maxBubbleV * maxBubbleV) {
          const bScale = maxBubbleV / Math.sqrt(bSpeedSq);
          uA.vx *= bScale;
          uA.vy *= bScale;
          uA.vz *= bScale;
        }

        uA.curX += uA.vx * dt;
        uA.curY += uA.vy * dt;
        uA.curZ += uA.vz * dt;

        bA.position.set(uA.curX, uA.curY, uA.curZ);

        uA.sympatheticHueShift +=
          (huePull - uA.sympatheticHueShift) * Math.min(1, dt * 1.5);
        uA.interactionSquash +=
          (squashTarget - uA.interactionSquash) * Math.min(1, dt * 3.0);

        // Serene slow thin-film spin
        const spinRate =
          (uA.sizeTier === 'macro'
            ? 0.02
            : uA.sizeTier === 'micro'
            ? 0.05
            : 0.03) +
          bandVal * 0.04;
        uA.spinY += spinRate * dt;
        uA.spinZ = Math.sin(timeSec * 0.2 + seed) * 0.08;
        bA.rotation.y = uA.spinY;
        bA.rotation.z = uA.spinZ;

        // Peaceful breathing + elastic drum kick bounce
        const s =
          uA.baseRadius *
          (1.0 + bandVal * 0.22 + kick * 0.28 + beat * 0.08);
        const wobble =
          1.0 +
          Math.sin(timeSec * 0.3 + seed) * 0.02 * (1 + bandVal * 0.2) +
          uA.interactionSquash;
        const kickSquash = 1.0 + kick * 0.24;
        bA.scale.set(
          s * wobble * kickSquash,
          (s / wobble) / (kickSquash * 0.8 + 0.2),
          s * wobble * kickSquash
        );
      } else {
        bA.scale.setScalar(
          uA.baseRadius * (1.0 + bandVal * 0.15 + kick * 0.15)
        );
      }

      const mat = bA.material as THREE.MeshStandardMaterial;
      const hue =
        (uA.baseHue +
          tonePitch * 0.35 +
          uA.sympatheticHueShift +
          bandVal * 0.22 +
          centroid * 0.12 +
          timeSec * 0.025 +
          1.0) %
        1.0;

      this._scratchBubbleColor.setHSL(
        hue,
        0.95,
        Math.min(0.9, 0.54 + bandVal * 0.24 + kick * 0.18)
      );
      this._scratchBubbleEmissive.setHSL(
        (hue + 0.16) % 1.0,
        0.98,
        Math.min(0.85, 0.3 + bandVal * 0.36 + kick * 0.35 + beat * 0.12)
      );

      mat.color.copy(this._scratchBubbleColor);
      mat.emissive.copy(this._scratchBubbleEmissive);
      // Soap bubbles disappear and appear according to the music!
      const bubbleEnergy = bandVal * 1.5 + kick * 1.3 + beat * 0.9;
      if (bubbleEnergy < 0.1 && energy < 0.12) {
        bA.visible = false;
        mat.opacity = 0;
      } else {
        bA.visible = true;
        mat.opacity = Math.min(0.85, Math.max(0.05, (bubbleEnergy - 0.08) * 1.6));
      }
    }

    // Pass 3: Multi-Scale, 4-Archetype Chromatic Particles + Bubble Orbital Capture + Neighbor Flocking
    root.traverse((obj) => {
      if (obj.name === 'audio_chromatic_particles') {
        const points = obj as THREE.Points;
        const geo = points.geometry;
        const posAttr = geo.getAttribute('position') as THREE.BufferAttribute | undefined;
        const colAttr = geo.getAttribute('color') as THREE.BufferAttribute | undefined;
        const {
          velocities,
          phases,
          particleCount = 0,
          radiusX = 35,
          radiusZ = 35,
          maxY = 25,
          centerZ = 0,
        } = (points.userData as {
          velocities?: Float32Array;
          phases?: Float32Array;
          particleCount?: number;
          radiusX?: number;
          radiusZ?: number;
          maxY?: number;
          centerZ?: number;
        }) ?? {};

        if (posAttr && velocities && particleCount > 0) {
          const posArr = posAttr.array as Float32Array;

          if (!reducedMotion) {
            for (let i = 0; i < particleCount; i++) {
              const idx3 = i * 3;
              const ph = phases ? phases[i] : i * 0.618;

              // True chaotic 3D wandering drift
              const cx = Math.sin(timeSec * 0.16 + ph * 1.4) * 0.12 + Math.cos(timeSec * 0.08 - ph) * 0.08;
              const cy = Math.cos(timeSec * 0.12 + ph * 0.9) * 0.08 + Math.sin(timeSec * 0.06 + ph * 2.2) * 0.06;
              const cz = Math.sin(timeSec * 0.15 - ph * 1.1) * 0.12 + Math.cos(timeSec * 0.09 + ph * 0.7) * 0.08;

              posArr[idx3] += (velocities[idx3] + cx) * dt;
              posArr[idx3 + 1] += (velocities[idx3 + 1] + cy) * dt;
              posArr[idx3 + 2] += (velocities[idx3 + 2] + cz) * dt;

              // Soft boundary bounce/wrap
              const rx = radiusX + 8;
              const rz = radiusZ + 8;
              if (posArr[idx3] > rx) posArr[idx3] = -rx;
              else if (posArr[idx3] < -rx) posArr[idx3] = rx;

              if (posArr[idx3 + 1] > maxY + 6) posArr[idx3 + 1] = 1.0;
              else if (posArr[idx3 + 1] < 0.6) posArr[idx3 + 1] = maxY + 4;

              if (posArr[idx3 + 2] > centerZ + rz) posArr[idx3 + 2] = centerZ - rz;
              else if (posArr[idx3 + 2] < centerZ - rz) posArr[idx3 + 2] = centerZ + rz;
            }
            posAttr.needsUpdate = true;
          }

          const pMat = points.material as THREE.PointsMaterial;
          if (pMat) {
            // Serene, steady starlight when quiet — zero independent flashing!
            // Gentle luminescence swell when music plays.
            const musicSwell = spectrum.overallEnergy * 0.35 + spectrum.beatPulse * 0.15 + spectrum.drumKick * 0.15;
            pMat.opacity = Math.min(0.85, 0.48 + musicSwell);
            pMat.size = Math.min(0.078, 0.052 + musicSwell * 0.02);
            points.visible = true;
          }
        }
      }
    });
  }

  /**
   * Animates the Grand Cosmic Starting Room's celestial astrolabe rings and onboarding beacons
   * only when game clock is NOT paused (`dt > 0`).
   */
  public static updateThresholdOnboardingVisuals(
    root: THREE.Group,
    visual: OnboardingVisualState,
    timeSec: number,
    reducedMotion = false
  ): void {
    const moveRing = root.getObjectByName('onboarding_move_ring');
    if (moveRing) {
      moveRing.visible = visual.showMoveRing;
      if (!reducedMotion) {
        const scale = 1 + Math.sin(timeSec * 1.4) * 0.04;
        moveRing.scale.set(scale, scale, 1);
      }
    }

    const pedCrystal = root.getObjectByName('onboarding_pedestal_crystal');
    if (pedCrystal && !reducedMotion) {
      pedCrystal.rotation.y = timeSec * 0.85;
      pedCrystal.position.y = 1.45 + Math.sin(timeSec * 2.2) * 0.07;
    }

    const astrolabe = root.getObjectByName('cosmic_astrolabe_rings');
    if (astrolabe && !reducedMotion) {
      astrolabe.rotation.y = timeSec * 0.14;
      astrolabe.rotation.z = Math.sin(timeSec * 0.25) * 0.12;
    }

    const postureMarks = root.getObjectByName('onboarding_posture_marks');
    if (postureMarks) {
      postureMarks.visible = visual.showComfortCalibrationMarks;
    }

    const atriumGroup = root.getObjectByName('threshold_atrium_reveal_group');
    if (atriumGroup) {
      atriumGroup.visible = true;
    }

    const rung3Plaque = root.getObjectByName('onboarding_rung3_plaque');
    if (rung3Plaque) {
      rung3Plaque.visible = visual.hintRung >= 3;
    }
  }

  /**
   * Builds one of the 3 Grand Gothic-Plasma-Cosmic Sector Halls (`segment = 1 | 2 | 3`):
   * - Sector I (Warm Ascent `NEB_0002` Pillars of Creation): 11 Portals to Rooms 01–11
   * - Sector II (Cool Descent `NEB_0012` Veil Nebula): 8 Portals to Rooms 12–19
   * - Sector III (Deep Field `NEB_0024` SMACS 0723): 6 Portals to Rooms 20–25
   */
  public static buildCorridorSegment(
    root: THREE.Group,
    scene: THREE.Scene,
    _branch: CorridorBranch,
    segment: 1 | 2 | 3,
    state: HubPlayerState,
    registerTarget: (
      mesh: THREE.Object3D,
      target: SpatialInteractiveTarget
    ) => void,
    walkableMeshes: THREE.Object3D[]
  ): void {
    const meta = SECTOR_HALL_META[segment] ?? SECTOR_HALL_META[1];
    const skyRig = nebulaSkySystem.mountRoomSkyAndLighting(
      meta.sceneSkyKey,
      root,
      scene,
      {
        qualityTier: state.comfort.qualityTier,
        reducedMotion: state.comfort.reducedMotion,
      }
    );

    const accentHex = skyRig.palette[0] ?? meta.accentHex;
    const rimHex = skyRig.palette[2] ?? meta.accentHex;

    // 1. Invisible Walkable Floor Plane in Pure Open Cosmic Space
    // Zero stone floor, zero walls, zero vaults blocking the glorious astronomical cosmos!
    const invisibleFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(60, 60),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    invisibleFloor.rotation.x = -Math.PI * 0.5;
    invisibleFloor.position.y = 0;
    root.add(invisibleFloor);
    walkableMeshes.push(invisibleFloor);

    // Feathered Star-Glass Observatory floor anchoring the player in the Sector Hall
    const segmentNodes = getWorldNodes().filter((n) => n.segment === segment);
    const nodeCount = segmentNodes.length;
    const radius = 17.0;
    const sectorPortalAngles: number[] = [
      -Math.PI * 0.44,
      Math.PI * 0.44,
      Math.PI,
    ];
    for (let i = 0; i < nodeCount; i++) {
      const a =
        nodeCount > 1
          ? -Math.PI * 0.36 + (i / (nodeCount - 1)) * (Math.PI * 0.72)
          : 0;
      sectorPortalAngles.push(a);
    }

    const sectorFloorTex = createStarGlassObservatoryTexture(
      accentHex,
      meta.plasmaHex,
      sectorPortalAngles
    );
    const sectorObservatoryFloor = new THREE.Mesh(
      new THREE.CircleGeometry(19.5, 64),
      new THREE.MeshBasicMaterial({
        map: sectorFloorTex,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    sectorObservatoryFloor.rotation.x = -Math.PI * 0.5;
    sectorObservatoryFloor.position.set(0, 0.012, -1.5);
    sectorObservatoryFloor.name = 'sector_observatory_floor';
    root.add(sectorObservatoryFloor);

    // Subtle floating cosmic stardust ring where player stands
    const floorRing = new THREE.Mesh(
      new THREE.RingGeometry(2.4, 2.48, 64),
      new THREE.MeshBasicMaterial({
        color: accentHex,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.36,
        depthWrite: false,
      })
    );
    floorRing.rotation.x = -Math.PI * 0.5;
    floorRing.position.set(0, 0.018, 0);
    root.add(floorRing);

    // 1.5 Distinct Sector Architecture (2–3 merged draw calls per Sector, zero clones!)
    const sectorPrimaryParts: THREE.BufferGeometry[] = [];
    const sectorAccentParts: THREE.BufferGeometry[] = [];
    const sectorShaftParts: THREE.BufferGeometry[] = [];

    if (segment === 1) {
      // SECTOR A · THE SOURCE CODE: Warm gold/travertine monumental stone ribs & ascending stepped terrace
      const terrace1 = new THREE.CylinderGeometry(7.2, 7.8, 0.08, 48);
      terrace1.translate(0, 0.04, 0);
      sectorPrimaryParts.push(terrace1);

      const terraceTrim = new THREE.TorusGeometry(7.22, 0.032, 8, 48);
      terraceTrim.rotateX(Math.PI * 0.5);
      terraceTrim.translate(0, 0.08, 0);
      sectorAccentParts.push(terraceTrim);

      for (let i = 0; i < 6; i++) {
        const ang = -Math.PI * 0.48 + (i / 5) * (Math.PI * 0.96);
        const rx = Math.sin(ang) * 19.6;
        const rz = -Math.cos(ang) * 19.6 - 1.5;

        const base = new THREE.BoxGeometry(1.4, 0.7, 1.4);
        base.rotateY(-ang);
        base.translate(rx, 0.35, rz);
        sectorPrimaryParts.push(base);

        const col = new THREE.BoxGeometry(0.75, 11.8, 0.92);
        col.rotateY(-ang);
        col.translate(rx, 6.2, rz);
        sectorPrimaryParts.push(col);

        const cap = new THREE.BoxGeometry(1.05, 0.24, 1.2);
        cap.rotateY(-ang);
        cap.translate(rx, 12.15, rz);
        sectorAccentParts.push(cap);
      }

      const crownArch = new THREE.TorusGeometry(19.6, 0.26, 10, 64);
      crownArch.rotateX(Math.PI * 0.5);
      crownArch.translate(0, 12.3, -1.5);
      sectorPrimaryParts.push(crownArch);

      // Warm ascending vertical light shafts
      for (const sx of [-5.5, 0, 5.5]) {
        const p1 = new THREE.PlaneGeometry(3.4, 13.5);
        p1.translate(sx, 6.75, -5.0);
        sectorShaftParts.push(p1);
      }
    } else if (segment === 2) {
      // SECTOR B · OPERATING SYSTEM: Dark reflective obsidian slabs, cyan conduits & submerged mirror ring
      const basinRing = new THREE.TorusGeometry(9.6, 0.055, 8, 64);
      basinRing.rotateX(Math.PI * 0.5);
      basinRing.translate(0, 0.03, -1.5);
      sectorAccentParts.push(basinRing);

      for (let i = 0; i < 8; i++) {
        const ang = -Math.PI * 0.48 + (i / 7) * (Math.PI * 0.96);
        const rx = Math.sin(ang) * 19.8;
        const rz = -Math.cos(ang) * 19.8 - 1.5;

        const slab = new THREE.BoxGeometry(1.05, 10.6, 0.34);
        slab.rotateY(-ang);
        slab.translate(rx, 5.3, rz);
        sectorPrimaryParts.push(slab);

        const conduit = new THREE.BoxGeometry(0.08, 9.6, 0.42);
        conduit.rotateY(-ang);
        conduit.translate(rx, 5.1, rz);
        sectorAccentParts.push(conduit);
      }

      // Cantilevered angular upper data ring
      const hexRing = new THREE.TorusGeometry(19.6, 0.16, 6, 8);
      hexRing.rotateX(Math.PI * 0.5);
      hexRing.translate(0, 10.8, -1.5);
      sectorAccentParts.push(hexRing);

      for (const sx of [-7.0, 0, 7.0]) {
        const p1 = new THREE.PlaneGeometry(2.6, 12.0);
        p1.translate(sx, 6.0, -3.5);
        sectorShaftParts.push(p1);
      }
    } else {
      // SECTOR C · THE UPGRADE & MIRROR: Violet-gold astronomical transit arches & reflective mirror axis
      const mirrorDais = new THREE.CylinderGeometry(5.6, 6.0, 0.09, 48);
      mirrorDais.translate(0, 0.045, -1.5);
      sectorPrimaryParts.push(mirrorDais);

      const mirrorTrim = new THREE.TorusGeometry(5.62, 0.035, 8, 48);
      mirrorTrim.rotateX(Math.PI * 0.5);
      mirrorTrim.translate(0, 0.09, -1.5);
      sectorAccentParts.push(mirrorTrim);

      // Sweeping overhead observatory transit meridian ribs crossing the zenith
      for (const tilt of [-0.42, 0, 0.42]) {
        const rib = new THREE.TorusGeometry(18.6, 0.18, 10, 64, Math.PI);
        rib.rotateY(tilt);
        rib.translate(0, 0.2, -1.5);
        sectorPrimaryParts.push(rib);

        const goldRib = new THREE.TorusGeometry(18.35, 0.042, 8, 64, Math.PI);
        goldRib.rotateY(tilt);
        goldRib.translate(0, 0.2, -1.5);
        sectorAccentParts.push(goldRib);
      }

      for (const sx of [-4.5, 4.5]) {
        const p1 = new THREE.PlaneGeometry(3.2, 13.8);
        p1.translate(sx, 6.9, -4.5);
        sectorShaftParts.push(p1);
      }
    }

    const sectorStoneColor =
      segment === 1 ? '#201912' : segment === 2 ? '#080e1a' : '#140f24';
    const sectorStoneMat = new THREE.MeshStandardMaterial({
      color: sectorStoneColor,
      roughness: segment === 2 ? 0.18 : 0.42,
      metalness: segment === 2 ? 0.86 : 0.62,
    });
    root.add(
      new THREE.Mesh(mergeBufferGeometries(sectorPrimaryParts), sectorStoneMat)
    );

    const sectorTrimColor =
      segment === 1 ? '#e5c158' : segment === 2 ? '#00d0ff' : '#b06bff';
    root.add(
      new THREE.Mesh(
        mergeBufferGeometries(sectorAccentParts),
        new THREE.MeshStandardMaterial({
          color: sectorTrimColor,
          emissive: sectorTrimColor,
          emissiveIntensity: 0.48,
          roughness: 0.2,
          metalness: 0.88,
        })
      )
    );

    if (sectorShaftParts.length > 0) {
      root.add(
        new THREE.Mesh(
          mergeBufferGeometries(sectorShaftParts),
          new THREE.MeshBasicMaterial({
            color: sectorTrimColor,
            map: getSharedLightShaftTexture(),
            transparent: true,
            opacity: 0.14,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            side: THREE.DoubleSide,
          })
        )
      );
    }

    // 2. Audio-Reactive Iridescent Soap Bubbles & Soft Spherical Multi-Colored Particles
    buildAudioReactiveBubblesAndParticles({
      root,
      radiusX: 12.0,
      radiusZ: 12.0,
      minY: 1.2,
      maxY: 7.8,
      bubbleCount: 16,
      particleCount: 200,
      centerZ: -2.0,
    });

    // 3. Floating Round Celestial Stargate Portals to every Artwork in this Sector
    // Pure floating weightless orbital stargates: ZERO pedestals, ZERO hanging legs!
    const tetherPositions: Array<{ x: number; z: number }> = [];

    segmentNodes.forEach((node, index) => {
      // Wide forward panoramic crescent arc spanning from -65 deg to +65 deg in front of player
      const angle =
        nodeCount > 1
          ? -Math.PI * 0.36 + (index / (nodeCount - 1)) * (Math.PI * 0.72)
          : 0;
      const px = Math.sin(angle) * radius;
      const pz = -Math.cos(angle) * radius - 1.5;
      const rotY = -angle;
      tetherPositions.push({ x: px, z: pz });

      const isCompleted = state.completedRooms.includes(node.id);
      const isVisited = state.visitedRooms.includes(node.id);
      const targetId = `CORRIDOR_DOOR_${node.id}`;

      const portalGroup = buildRoundPortalNode({
        x: px,
        y: 2.2,
        z: pz,
        rotY,
        targetId,
        node,
        visited: isVisited || isCompleted,
        accentHex,
        plasmaHex: meta.plasmaHex,
        phaseSeed: index * 1.37,
      });

      root.add(portalGroup);
      registerTarget(portalGroup, {
        id: targetId,
        kind: 'corridor-door',
        roomId: node.id,
        status: node.status,
        title: `${node.symbol} · ${node.title}`,
        titleRu: `${node.symbol} · ${node.title}`,
        subtitle: `${node.dimension} · Floating Stargate Portal`,
        subtitleRu: `${node.dimension} · Floating Stargate Portal`,
      });
    });

    // 4. Sector-to-Sector Floating Stargates (Dedicated Lateral Wings — Zero Overlap with Room Arc)
    const otherSegments = ([1, 2, 3] as const).filter((s) => s !== segment);
    otherSegments.forEach((targetSeg, idx) => {
      const targetMeta = SECTOR_HALL_META[targetSeg];
      const px = idx === 0 ? -14.2 : 14.2;
      const pz = 3.5;
      const rotY = idx === 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
      tetherPositions.push({ x: px, z: pz });
      const targetId = `PORTAL_SEG_${targetSeg}`;

      const northPortal = buildRoundPortalNode({
        x: px,
        y: 2.4,
        z: pz,
        rotY,
        targetId,
        node: {
          id: `SECTOR_${targetSeg}`,
          symbol: targetMeta.symbol,
          title: targetMeta.title,
          titleRu: targetMeta.title,
          dimension: targetMeta.subtitle,
          dimensionRu: targetMeta.subtitle,
          branch: targetMeta.branch,
          segment: targetSeg,
          status: 'ready',
        } as unknown as WorldGraphNode,
        visited: false,
        accentHex: targetMeta.accentHex,
        plasmaHex: targetMeta.plasmaHex,
        phaseSeed: (idx + 1) * 3.1,
      });

      root.add(northPortal);
      registerTarget(northPortal, {
        id: targetId,
        kind: 'segment-portal',
        branch: targetMeta.branch,
        segment: targetSeg,
        title: targetMeta.title,
        titleRu: targetMeta.title,
        subtitle: targetMeta.subtitle,
        subtitleRu: targetMeta.subtitle,
      });
    });

    // 5. South Floating Stargate: Return to Cosmic Nexus Threshold
    tetherPositions.push({ x: 0, z: 15.2 });
    const southPortal = buildRoundPortalNode({
      x: 0,
      y: 2.2,
      z: 15.2,
      rotY: Math.PI,
      targetId: 'PORTAL_THRESHOLD',
      node: {
        id: 'PORTAL_THRESHOLD',
        symbol: '↺',
        title: 'COSMIC NEXUS',
        titleRu: 'COSMIC NEXUS',
        dimension: 'THRESHOLD HUB',
        dimensionRu: 'THRESHOLD HUB',
        branch: 'ascend',
        segment: 1,
        status: 'ready',
      } as unknown as WorldGraphNode,
      visited: false,
      accentHex: '#e5c158',
      plasmaHex: meta.plasmaHex,
      phaseSeed: 7.7,
    });

    root.add(southPortal);
    registerTarget(southPortal, {
      id: 'PORTAL_THRESHOLD',
      kind: 'corridor-return',
      title: '↺ COSMIC STARTING ROOM',
      titleRu: '↺ COSMIC STARTING ROOM',
      subtitle: 'Return to the Grand Cosmic Nexus',
      subtitleRu: 'Return to the Grand Cosmic Nexus',
    });

    // Single merged draw call for all floor tether halos under every Sector portal
    buildPortalFloorTetherHalos(root, tetherPositions, accentHex, 0.24);
  }
}

