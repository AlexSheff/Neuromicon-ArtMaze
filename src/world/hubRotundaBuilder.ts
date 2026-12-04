/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { HubPlayerState } from '../state/playerState';
import {
  SpatialInteractiveTarget,
  WorldGraphNode,
  getWorldNodes,
} from '../corridor/corridorBuilder';
import { nebulaSkySystem } from '../systems/sky/nebulaSkySystem';
import { resolveRoomNebulaMapping } from '../systems/sky/nebulaRegistry';
import { GpuParticleSystem } from '../systems/particles/gpuParticleSystem';

export interface PortalNodeUserData {
  id: string;
  targetId?: string;
  roomId: string;
  symbol: string;
  title: string;
  dimension: string;
  accentHex: string;
  plasmaHex: string;
  visited: boolean;
  phaseSeed: number;
  baseRadius: number;
  baseY: number;
  irisScale: number;
  targetIrisScale: number;
  gazeIntensity: number;
  hovered: boolean;
}

let sharedPortalCoronaTex: THREE.Texture | null = null;

/**
 * Shared radial feathered gravitational corona texture (cached) so portal inner aura
 * has smooth organic glow without hard RingGeometry band edges.
 */
function getSharedPortalCoronaTexture(): THREE.Texture {
  if (sharedPortalCoronaTex) return sharedPortalCoronaTex;
  if (typeof document === 'undefined') {
    const tex = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
    tex.needsUpdate = true;
    tex.userData = { cachedSignage: true };
    sharedPortalCoronaTex = tex;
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
    size * 0.12,
    size * 0.5,
    size * 0.5,
    size * 0.49
  );
  grad.addColorStop(0.0, 'rgba(255, 255, 255, 0.0)');
  grad.addColorStop(0.45, 'rgba(255, 255, 255, 0.25)');
  grad.addColorStop(0.75, 'rgba(255, 255, 255, 0.78)');
  grad.addColorStop(0.9, 'rgba(255, 255, 255, 0.28)');
  grad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearFilter;
  tex.userData = { cachedSignage: true };
  sharedPortalCoronaTex = tex;
  return tex;
}

export function clearPortalCoronaTextureCache(): void {
  if (sharedPortalCoronaTex) {
    if (sharedPortalCoronaTex.userData) {
      sharedPortalCoronaTex.userData.cachedSignage = false;
    }
    sharedPortalCoronaTex.dispose();
    sharedPortalCoronaTex = null;
  }
}

/**
 * Procedural circular floor texture with concentric glowing circuit rings and radial rays.
 */
function createRotundaCosmicFloorTexture(
  accentHex: string,
  rimHex: string
): THREE.CanvasTexture {
  if (typeof document === 'undefined') {
    const tex = new THREE.DataTexture(new Uint8Array(4 * 4 * 4), 4, 4);
    tex.needsUpdate = true;
    return tex as unknown as THREE.CanvasTexture;
  }
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#05070c';
  ctx.fillRect(0, 0, 1024, 1024);

  const cx = 512;
  const cy = 512;

  const rings = [96, 180, 280, 360, 440, 490];
  ctx.lineWidth = 2.5;
  rings.forEach((r, idx) => {
    ctx.strokeStyle = idx % 2 === 0 ? accentHex : rimHex;
    ctx.globalAlpha = 0.22 + (idx / rings.length) * 0.15;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  });

  const totalRays = 25;
  ctx.lineWidth = 1.8;
  ctx.strokeStyle = accentHex;
  ctx.globalAlpha = 0.18;
  for (let i = 0; i < totalRays; i++) {
    const angle = (i / totalRays) * Math.PI * 2 - Math.PI * 0.5;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(angle) * 110, cy + Math.sin(angle) * 110);
    ctx.lineTo(cx + Math.cos(angle) * 495, cy + Math.sin(angle) * 495);
    ctx.stroke();
  }

  ctx.globalAlpha = 0.65;
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, cy, 96, 0, Math.PI * 2);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.generateMipmaps = true;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Creates a deep, organic nebula event-horizon aperture texture (512x512):
 * Velvety deep-space center, soft translucent nebula cloud wisps (zero thick spiral lines),
 * suspended starlight specks, and smooth radial alpha fade to the rim.
 */
function createPortalEventHorizonTexture(
  accentHex: string,
  plasmaHex: string,
  visited: boolean,
  isPlanned = false
): THREE.CanvasTexture {
  if (typeof document === 'undefined') {
    const tex = new THREE.DataTexture(new Uint8Array(4 * 4 * 4), 4, 4);
    tex.needsUpdate = true;
    return tex as unknown as THREE.CanvasTexture;
  }
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 512);

  const cx = 256;
  const cy = 256;
  const coreColor = isPlanned ? '#5d6b8a' : visited ? '#5cd4a6' : accentHex;
  const outerColor = isPlanned ? '#2f384d' : visited ? '#1c6d58' : plasmaHex;

  // Velvety radial void + atmospheric cosmic rim glow
  const depthGrad = ctx.createRadialGradient(cx, cy, 10, cx, cy, 246);
  depthGrad.addColorStop(0.0, 'rgba(3, 5, 14, 0.96)');
  depthGrad.addColorStop(0.28, 'rgba(6, 11, 28, 0.9)');
  depthGrad.addColorStop(0.55, `${outerColor}aa`);
  depthGrad.addColorStop(0.76, `${coreColor}88`);
  depthGrad.addColorStop(0.9, `${outerColor}2e`);
  depthGrad.addColorStop(1.0, 'rgba(2, 4, 10, 0.0)');
  ctx.fillStyle = depthGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, 246, 0, Math.PI * 2);
  ctx.fill();

  // Organic soft translucent nebula gas puffs swirling softly around the aperture
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let p = 0; p < 14; p++) {
    const ang = p * 0.4488 + (p % 2) * 0.2;
    const dist = 62 + ((p * 29) % 108);
    const px = cx + Math.cos(ang) * dist;
    const py = cy + Math.sin(ang) * dist;
    const puffR = 46 + (p % 4) * 16;
    const col = p % 2 === 0 ? coreColor : outerColor;
    const puffGrad = ctx.createRadialGradient(px, py, 2, px, py, puffR);
    puffGrad.addColorStop(0.0, `${col}2c`);
    puffGrad.addColorStop(0.55, `${col}12`);
    puffGrad.addColorStop(1.0, 'rgba(0,0,0,0)');
    ctx.fillStyle = puffGrad;
    ctx.beginPath();
    ctx.arc(px, py, puffR, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Delicate suspended starlight motes inside the portal vista
  for (let s = 0; s < 64; s++) {
    const angle = s * 2.3999632;
    const normR = Math.sqrt((s + 1) / 64);
    const r = 24 + normR * 188;
    const sx = cx + Math.cos(angle) * r;
    const sy = cy + Math.sin(angle) * r;
    const rad = s % 7 === 0 ? 2.0 : 1.1;
    ctx.fillStyle =
      s % 4 === 0
        ? 'rgba(255, 255, 255, 0.85)'
        : `${coreColor}${s % 2 === 0 ? 'b0' : '66'}`;
    ctx.beginPath();
    ctx.arc(sx, sy, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  // Smooth destination-in feather so no pixel exceeds the circular horizon edge
  ctx.save();
  ctx.globalCompositeOperation = 'destination-in';
  const mask = ctx.createRadialGradient(cx, cy, 130, cx, cy, 246);
  mask.addColorStop(0.0, 'rgba(0,0,0,1)');
  mask.addColorStop(0.75, 'rgba(0,0,0,0.7)');
  mask.addColorStop(1.0, 'rgba(0,0,0,0)');
  ctx.fillStyle = mask;
  ctx.fillRect(0, 0, 512, 512);
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Creates a weightless, unboxed astral title crest (512x160) with soft dark radial mist
 * fading smoothly to alpha = 0 — zero rectangular borders, zero box corners, zero technical jargon.
 */
function createAstralPortalCrestTexture(
  title: string,
  dimension: string,
  symbol: string,
  accentHex: string,
  visited: boolean,
  isPlanned = false
): THREE.CanvasTexture {
  if (typeof document === 'undefined') {
    const tex = new THREE.DataTexture(new Uint8Array(4 * 4 * 4), 4, 4);
    tex.needsUpdate = true;
    return tex as unknown as THREE.CanvasTexture;
  }
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 160);

  const glowColor = isPlanned ? '#7c8aa6' : visited ? '#7be3b5' : accentHex;

  // Soft feathered radial dark mist for effortless VR readability without any rectangular frame
  ctx.save();
  ctx.translate(256, 84);
  ctx.scale(1.0, 0.36);
  const mist = ctx.createRadialGradient(0, 0, 28, 0, 0, 236);
  mist.addColorStop(0.0, 'rgba(4, 7, 16, 0.88)');
  mist.addColorStop(0.58, 'rgba(4, 7, 16, 0.56)');
  mist.addColorStop(0.86, 'rgba(4, 7, 16, 0.14)');
  mist.addColorStop(1.0, 'rgba(4, 7, 16, 0.0)');
  ctx.fillStyle = mist;
  ctx.beginPath();
  ctx.arc(0, 0, 236, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Subtle curved celestial hairline arc crowning the title
  ctx.strokeStyle = `${glowColor}88`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(256, 178, 172, Math.PI * 1.24, Math.PI * 1.76);
  ctx.stroke();

  const drawHaloText = (
    text: string,
    x: number,
    y: number,
    font: string,
    fill: string,
    maxWidth: number
  ) => {
    ctx.save();
    ctx.font = font;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(2, 4, 10, 0.92)';
    ctx.lineWidth = 6;
    ctx.strokeText(text, x, y, maxWidth);
    ctx.fillStyle = fill;
    ctx.fillText(text, x, y, maxWidth);
    ctx.restore();
  };

  // Poetic title
  const cleanTitle = title.trim().slice(0, 34);
  const titleFontSize = cleanTitle.length > 22 ? 27 : 31;
  drawHaloText(
    cleanTitle,
    256,
    66,
    `700 ${titleFontSize}px "Cinzel", Georgia, serif`,
    '#f8f5ee',
    456
  );

  // Quiet astral sub-line: glyph + dimension or visited star marker (zero tech telemetry!)
  const cleanSym = (symbol || '◈').trim().slice(0, 8);
  const cleanDim = (dimension || '').trim().slice(0, 32);
  const statusMark = visited ? ' ✦' : '';
  const subLabel = cleanDim
    ? `${cleanSym} · ${cleanDim}${statusMark}`
    : `${cleanSym}${statusMark}`;

  drawHaloText(
    subLabel,
    256,
    108,
    '600 18px system-ui, -apple-system, sans-serif',
    glowColor,
    430
  );

  const tex = new THREE.CanvasTexture(canvas);
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Builds a Weightless Orbital Portal (5 draw calls total, zero hanging legs or spiky cusps):
 * 1) Sculpted dark obsidian-gold primary aperture ring (`portal_torus_frame`)
 * 2) Slender tilted gyroscopic orbital filament (`portal_stargate_ring`) explaining suspension
 * 3) Recessed organic nebula event-horizon aperture (`portal_window_aperture`)
 * 4) Feathered additive corona halo (`portal_horizon_core`, reacts to gaze & music)
 * 5) Unboxed feathered astral title crest (`portal_glyph_badge`)
 */
export function buildRoundPortalNode(opts: {
  x: number;
  y: number;
  z: number;
  rotY: number;
  node: WorldGraphNode;
  visited: boolean;
  accentHex: string;
  plasmaHex: string;
  phaseSeed: number;
  targetId?: string;
}): THREE.Group {
  const {
    x,
    y,
    z,
    rotY,
    node,
    visited,
    accentHex,
    plasmaHex,
    phaseSeed,
    targetId,
  } = opts;

  const group = new THREE.Group();
  group.name = `round_portal_${node.id}`;
  group.position.set(x, y, z);
  group.rotation.y = rotY;

  const outerRadius = 1.18;
  const tubeRadius = 0.052;
  const isPlanned = node.status === 'planned';
  const statusColor = isPlanned ? '#6d7a94' : visited ? '#66d4a3' : accentHex;

  // 1. Sculpted Dark-Gold Aperture Ring (1 draw call, smooth silhouette without spiky protrusions)
  const mainTorusGeo = new THREE.TorusGeometry(outerRadius, tubeRadius, 20, 64);
  const frameMat = new THREE.MeshStandardMaterial({
    color: visited ? '#132822' : '#0d1322',
    roughness: 0.22,
    metalness: 0.9,
    emissive: statusColor,
    emissiveIntensity: isPlanned ? 0.1 : 0.24,
  });
  const frameMesh = new THREE.Mesh(mainTorusGeo, frameMat);
  frameMesh.name = 'portal_torus_frame';
  group.add(frameMesh);

  // 2. Outer Tilted Gyroscopic Orbital Filament (grounds weightless spatial suspension)
  const gimbalGeo = new THREE.TorusGeometry(outerRadius * 1.13, 0.016, 12, 64);
  const gimbalMat = new THREE.MeshStandardMaterial({
    color: statusColor,
    roughness: 0.18,
    metalness: 0.92,
    emissive: statusColor,
    emissiveIntensity: isPlanned ? 0.18 : 0.54,
  });
  const gimbalRing = new THREE.Mesh(gimbalGeo, gimbalMat);
  gimbalRing.name = 'portal_stargate_ring';
  gimbalRing.rotation.set(0.22, 0.16, phaseSeed * 0.5);
  gimbalRing.userData = {
    phaseSeed,
    speed: (phaseSeed % 2 === 0 ? 1 : -1) * 0.26,
  };
  group.add(gimbalRing);

  // 3. Recessed Organic Nebula Event-Horizon Window (feathered aperture, zero hard rim)
  const windowRadius = outerRadius - 0.015;
  const windowGeo = new THREE.CircleGeometry(windowRadius, 56);
  const windowTex = createPortalEventHorizonTexture(
    accentHex,
    plasmaHex,
    visited,
    isPlanned
  );
  const windowMat = new THREE.MeshBasicMaterial({
    map: windowTex,
    transparent: true,
    opacity: isPlanned ? 0.58 : 0.94,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const windowMesh = new THREE.Mesh(windowGeo, windowMat);
  windowMesh.name = 'portal_window_aperture';
  windowMesh.position.z = -0.03;
  windowMesh.userData = { phaseSeed };
  group.add(windowMesh);

  // 4. Feathered Gravitational Lensing Corona Halo (soft radial gradient texture, zero RingGeometry band edges)
  const horizonCoreGeo = new THREE.CircleGeometry(windowRadius * 0.98, 48);
  const horizonCoreMat = new THREE.MeshBasicMaterial({
    color: statusColor,
    map: getSharedPortalCoronaTexture(),
    transparent: true,
    opacity: isPlanned ? 0.1 : 0.22,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const horizonCore = new THREE.Mesh(horizonCoreGeo, horizonCoreMat);
  horizonCore.name = 'portal_horizon_core';
  horizonCore.position.z = 0.015;
  horizonCore.userData = { phaseSeed, baseOpacity: isPlanned ? 0.1 : 0.22 };
  group.add(horizonCore);

  // 6. Weightless Feathered Astral Title Crest (NO rectangular card or tech pill!)
  const crestTex = createAstralPortalCrestTexture(
    node.title || node.id,
    node.dimension || '',
    node.symbol || '◈',
    accentHex,
    visited,
    isPlanned
  );
  const plateGeo = new THREE.PlaneGeometry(2.05, 0.64);
  const plateMat = new THREE.MeshBasicMaterial({
    map: crestTex,
    transparent: true,
    opacity: 0.96,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const plateMesh = new THREE.Mesh(plateGeo, plateMat);
  plateMesh.name = 'portal_glyph_badge';
  plateMesh.position.set(0, outerRadius + 0.48, 0.04);
  group.add(plateMesh);

  group.userData = {
    id: `HUB_PORTAL_${node.id}`,
    targetId: targetId ?? `CORRIDOR_DOOR_${node.id}`,
    roomId: node.id,
    symbol: node.symbol,
    title: node.title,
    dimension: node.dimension,
    accentHex,
    plasmaHex,
    visited,
    phaseSeed,
    baseRadius: outerRadius,
    baseY: y,
    irisScale: 1.0,
    targetIrisScale: 1.0,
    gazeIntensity: 0.0,
    hovered: false,
  } as PortalNodeUserData;

  return group;
}

function createMuseumPlacardTexture(
  num: string,
  title: string,
  sectorLabel: string,
  accentHex: string,
  visited: boolean
): THREE.CanvasTexture {
  if (typeof document === 'undefined') {
    const tex = new THREE.DataTexture(new Uint8Array(4 * 4 * 4), 4, 4);
    tex.needsUpdate = true;
    return tex as unknown as THREE.CanvasTexture;
  }

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 176;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#070b14';
  ctx.fillRect(0, 0, 512, 176);

  ctx.strokeStyle = visited ? '#66d4a3' : accentHex;
  ctx.lineWidth = 3;
  ctx.strokeRect(8, 8, 496, 160);

  ctx.fillStyle = visited ? '#66d4a3' : accentHex;
  ctx.font = '700 20px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`${num}  ·  ${sectorLabel}${visited ? '  ✦' : ''}`, 28, 48);

  ctx.fillStyle = '#f5f0e6';
  const cleanTitle = title.slice(0, 26);
  ctx.font = '700 34px Georgia, serif';
  ctx.fillText(cleanTitle, 28, 102, 456);

  ctx.fillStyle = '#9aa8bd';
  ctx.font = '500 18px system-ui, -apple-system, sans-serif';
  ctx.fillText('Click / Trigger: Artwork, Sound & Essay', 28, 144, 456);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  return tex;
}

function mergeGalleryGeometries(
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

  let offset = 0;
  for (const g of nonIndexed) {
    const pos = g.getAttribute('position');
    const norm = g.getAttribute('normal');
    const uv = g.getAttribute('uv');
    if (pos) {
      positions.set(pos.array as ArrayLike<number>, offset * 3);
      if (norm && norm.count === pos.count) {
        normals.set(norm.array as ArrayLike<number>, offset * 3);
      }
      if (uv && uv.count === pos.count) {
        uvs.set(uv.array as ArrayLike<number>, offset * 2);
      }
      offset += pos.count;
    }
    g.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  return merged;
}

function buildGalleryFallbackTexture(
  num: string,
  title: string,
  accentHex: string
): THREE.Texture {
  if (typeof document === 'undefined') {
    const tex = new THREE.DataTexture(new Uint8Array([14, 18, 28, 255]), 1, 1);
    tex.needsUpdate = true;
    return tex;
  }
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#090d18';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 3;
  ctx.strokeRect(12, 12, 232, 232);
  ctx.fillStyle = accentHex;
  ctx.textAlign = 'center';
  ctx.font = '700 38px Georgia, serif';
  ctx.fillText(num, 128, 114);
  ctx.fillStyle = '#f2ece1';
  ctx.font = '600 20px Georgia, serif';
  ctx.fillText(title.slice(0, 18), 128, 152, 210);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Builds the Walkable 3D Exhibition Gallery Rotunda displaying all 25 aspect-preserved paintings
 * around a circular celestial observatory hall (strictly budgeted <= 95 draw calls for Quest 2).
 */
export function buildHubRotunda(opts: {
  root: THREE.Group;
  scene: THREE.Scene;
  state: HubPlayerState;
  registerTarget: (mesh: THREE.Object3D, target: SpatialInteractiveTarget) => void;
  walkableMeshes: THREE.Object3D[];
}): {
  update: (
    dt: number,
    timeSec: number,
    playerPose: { x: number; y: number; z: number }
  ) => void;
} {
  const { root, scene, state, registerTarget, walkableMeshes } = opts;

  const skyRig = nebulaSkySystem.mountRoomSkyAndLighting('HUB_ROTUNDA', root, scene, {
    nebulaId: 'NEB_0001',
    intensity: 1.12,
    ambientScale: 0.65,
    fogScale: 0.72,
    qualityTier: state.comfort.qualityTier,
    reducedMotion: state.comfort.reducedMotion,
  });

  const accentHex = skyRig.palette[0] ?? '#e5c158';
  const plasmaHex = skyRig.palette[1] ?? '#4ea8de';
  const rimHex = skyRig.palette[2] ?? '#b06bff';

  const rotundaRadius = 18.2;
  const rotundaHeight = 9.4;

  // 1. Walkable dark marble observatory floor (1 draw call)
  const floorTex = createRotundaCosmicFloorTexture(accentHex, rimHex);
  const floorGeo = new THREE.CylinderGeometry(
    rotundaRadius,
    rotundaRadius * 1.02,
    0.4,
    72
  );
  const floorMat = new THREE.MeshStandardMaterial({
    map: floorTex,
    color: '#0a0f1c',
    roughness: 0.18,
    metalness: 0.62,
  });
  const floorMesh = new THREE.Mesh(floorGeo, floorMat);
  floorMesh.position.y = -0.2;
  root.add(floorMesh);
  walkableMeshes.push(floorMesh);

  // 2. Merged perimeter gallery stone plinths, columns & sky oculus (1 draw call)
  const stoneParts: THREE.BufferGeometry[] = [];
  const trimParts: THREE.BufferGeometry[] = [];

  const oculusGeo = new THREE.TorusGeometry(rotundaRadius * 0.86, 0.22, 10, 72);
  oculusGeo.rotateX(Math.PI * 0.5);
  oculusGeo.translate(0, rotundaHeight, 0);
  stoneParts.push(oculusGeo);

  const innerRingGeo = new THREE.RingGeometry(4.2, 4.35, 64);
  innerRingGeo.rotateX(-Math.PI * 0.5);
  innerRingGeo.translate(0, 0.015, 0);
  trimParts.push(innerRingGeo);

  const midWalkRingGeo = new THREE.RingGeometry(11.4, 11.54, 64);
  midWalkRingGeo.rotateX(-Math.PI * 0.5);
  midWalkRingGeo.translate(0, 0.015, 0);
  trimParts.push(midWalkRingGeo);

  const allNodes = getWorldNodes();
  const roomNodes = allNodes
    .filter((n) => /^ROOM_\d+$/i.test(n.id))
    .slice(0, 25);
  const totalWorks = roomNodes.length;
  const galleryRadius = 15.6;

  const isRu = state.locale === 'ru';
  const alcoveGroups: Array<{
    group: THREE.Group;
    frameMat: THREE.MeshStandardMaterial;
    baseEmissive: number;
  }> = [];

  const sectorColors: Record<1 | 2 | 3, string> = {
    1: '#e5c158',
    2: '#4ea8de',
    3: '#b06bff',
  };

  roomNodes.forEach((node, index) => {
    // Arrange clockwise starting straight ahead (-Z) -> Sector A, Sector B, Sector C -> 25 Mirror
    const angle = (index / totalWorks) * Math.PI * 2 - Math.PI * 0.5;
    const ax = Math.cos(angle) * galleryRadius;
    const az = Math.sin(angle) * galleryRadius;
    const rotY = Math.atan2(-ax, -az);

    const sectorColor = node.id === 'ROOM_025' ? '#f5d98a' : sectorColors[node.segment];
    const isVisited = state.visitedRooms.includes(node.id);
    const isViewed = state.inspectedArtworks?.includes(node.id);
    const numStr = String(index + 1).padStart(2, '0');
    const titleOnly = (isRu && node.titleRu ? node.titleRu : node.title).replace(
      /^\d+\s*·\s*/,
      ''
    );

    // Merged stone plinth + vertical pier behind each artwork
    const plinth = new THREE.BoxGeometry(2.35, 0.44, 0.72);
    plinth.rotateY(rotY);
    plinth.translate(ax, 0.22, az);
    stoneParts.push(plinth);

    const pier = new THREE.BoxGeometry(0.32, rotundaHeight, 0.36);
    const pierX = Math.cos(angle) * (galleryRadius + 1.05);
    const pierZ = Math.sin(angle) * (galleryRadius + 1.05);
    pier.rotateY(rotY);
    pier.translate(pierX, rotundaHeight * 0.5, pierZ);
    stoneParts.push(pier);

    const plinthRim = new THREE.BoxGeometry(2.38, 0.04, 0.74);
    plinthRim.rotateY(rotY);
    plinthRim.translate(ax, 0.45, az);
    trimParts.push(plinthRim);

    // Alcove interactive group (3 draw calls per painting = 75 total)
    const alcoveGroup = new THREE.Group();
    alcoveGroup.name = `gallery_alcove_${node.id}`;
    alcoveGroup.position.set(ax, 0, az);
    alcoveGroup.rotation.y = rotY;
    root.add(alcoveGroup);

    const frameMat = new THREE.MeshStandardMaterial({
      color: '#111827',
      emissive: sectorColor,
      emissiveIntensity: isViewed ? 0.34 : 0.16,
      roughness: 0.26,
      metalness: 0.85,
    });

    const backingFrame = new THREE.Mesh(
      new THREE.BoxGeometry(1, 1, 0.07),
      frameMat
    );
    backingFrame.position.set(0, 2.35, 0);
    alcoveGroup.add(backingFrame);

    const fallbackTex = buildGalleryFallbackTexture(numStr, titleOnly, sectorColor);
    const canvasMat = new THREE.MeshStandardMaterial({
      map: fallbackTex,
      emissive: '#ffffff',
      emissiveMap: fallbackTex,
      emissiveIntensity: 0.3,
      roughness: 0.42,
      metalness: 0.04,
    });
    const canvasMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), canvasMat);
    canvasMesh.position.set(0, 2.35, 0.042);
    alcoveGroup.add(canvasMesh);

    const applySize = (w: number, h: number) => {
      canvasMesh.scale.set(w, h, 1);
      backingFrame.scale.set(w + 0.14, h + 0.14, 1);
    };
    applySize(1.85, 1.45);

    // Museum didactic placard on tilted front ledge of plinth
    const sectorLabel =
      node.id === 'ROOM_025'
        ? '24+1 MIRROR'
        : `SECTOR ${node.segment === 1 ? 'A' : node.segment === 2 ? 'B' : 'C'}`;
    const placardTex = createMuseumPlacardTexture(
      numStr,
      titleOnly,
      sectorLabel,
      sectorColor,
      isVisited || isViewed
    );
    const placardMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1.52, 0.52),
      new THREE.MeshBasicMaterial({ map: placardTex })
    );
    placardMesh.position.set(0, 0.72, 0.44);
    placardMesh.rotation.x = -0.36;
    alcoveGroup.add(placardMesh);

    alcoveGroups.push({
      group: alcoveGroup,
      frameMat,
      baseEmissive: isViewed ? 0.34 : 0.16,
    });

    registerTarget(alcoveGroup, {
      id: `GALLERY_ART_${node.id}`,
      kind: 'artwork',
      roomId: node.id,
      title: `${numStr} · ${titleOnly}`,
      titleRu: `${numStr} · ${node.titleRu ? node.titleRu.replace(/^\d+\s*·\s*/, '') : titleOnly}`,
      subtitle: 'Inspect Artwork, Soundtrack & Essay',
      subtitleRu: 'Открыть картину, музыку и эссе',
    });

    // Load genuine painting preserving true natural aspect ratio
    if (typeof document !== 'undefined') {
      const folderName = `${numStr}_${node.title.replace(/^\d+\s*·\s*/, '').replace(/\s+/g, '_')}`;
      const rawFileName =
        node.id === 'ROOM_025'
          ? '25_The_Mirror.png'
          : node.id === 'ROOM_021'
          ? '21_Upgrade.jpg'
          : `${folderName}.jpg`;
      const base = (import.meta.env.BASE_URL || '/').replace(/\/$/, '');
      const candidates = [
        `/assets/art/${rawFileName}`,
        ...(base ? [`${base}/assets/art/${rawFileName}`] : []),
        `assets/art/${rawFileName}`,
      ];
      const loader = new THREE.TextureLoader();
      loader.setCrossOrigin('anonymous');
      let cIdx = 0;

      const tryNext = () => {
        if (cIdx >= candidates.length) return;
        const url = candidates[cIdx++];
        loader.load(
          url,
          (tex) => {
            if (!root.parent) {
              tex.dispose();
              return;
            }
            fallbackTex.dispose();
            tex.colorSpace = THREE.SRGBColorSpace;
            tex.generateMipmaps = true;
            tex.minFilter = THREE.LinearMipmapLinearFilter;
            tex.magFilter = THREE.LinearFilter;
            tex.anisotropy = 4;
            canvasMat.map = tex;
            canvasMat.emissiveMap = tex;
            canvasMat.needsUpdate = true;

            const img = tex.image as
              | { naturalWidth?: number; naturalHeight?: number; width?: number; height?: number }
              | undefined;
            const nw = img?.naturalWidth || img?.width || 0;
            const nh = img?.naturalHeight || img?.height || 0;
            if (nw > 0 && nh > 0) {
              const aspect = nw / nh;
              const maxW = 2.05;
              const maxH = 1.82;
              let w = maxW;
              let h = w / aspect;
              if (h > maxH) {
                h = maxH;
                w = h * aspect;
              }
              applySize(w, h);
            }
          },
          undefined,
          () => {
            tryNext();
          }
        );
      };
      tryNext();
    }
  });

  const stoneMat = new THREE.MeshStandardMaterial({
    color: '#0e1422',
    roughness: 0.42,
    metalness: 0.62,
  });
  root.add(new THREE.Mesh(mergeGalleryGeometries(stoneParts), stoneMat));

  const trimMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    emissive: accentHex,
    emissiveIntensity: 0.35,
    roughness: 0.22,
    metalness: 0.88,
  });
  root.add(new THREE.Mesh(mergeGalleryGeometries(trimParts), trimMat));

  // 3. Center Nexus Return Beacon (teleports back to Threshold)
  const beaconGroup = new THREE.Group();
  beaconGroup.name = 'gallery_return_nexus_beacon';
  beaconGroup.position.set(0, 1.85, 0);

  const beaconSphere = new THREE.Mesh(
    new THREE.SphereGeometry(0.42, 24, 18),
    new THREE.MeshStandardMaterial({
      color: '#ffffff',
      emissive: accentHex,
      emissiveIntensity: 0.9,
      roughness: 0.12,
      metalness: 0.25,
    })
  );
  beaconGroup.add(beaconSphere);

  const bRing1 = new THREE.Mesh(
    new THREE.TorusGeometry(0.74, 0.032, 10, 36),
    trimMat
  );
  beaconGroup.add(bRing1);

  const bRing2 = new THREE.Mesh(
    new THREE.TorusGeometry(0.96, 0.026, 10, 40),
    trimMat
  );
  bRing2.rotation.x = Math.PI * 0.38;
  beaconGroup.add(bRing2);

  const returnCrestTex = createAstralPortalCrestTexture(
    isRu ? 'Вернуться к Порогу' : 'Return to Threshold',
    'THRESHOLD NEXUS',
    '◈',
    accentHex,
    false
  );
  const returnCrest = new THREE.Mesh(
    new THREE.PlaneGeometry(2.1, 0.65),
    new THREE.MeshBasicMaterial({
      map: returnCrestTex,
      transparent: true,
      opacity: 0.94,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  returnCrest.position.set(0, 1.48, 0);
  beaconGroup.add(returnCrest);

  root.add(beaconGroup);

  registerTarget(beaconGroup, {
    id: 'GALLERY_RETURN_THRESHOLD',
    kind: 'corridor-return',
    title: 'Threshold Nexus',
    titleRu: 'Космический Порог',
    subtitle: 'Return to the Starting Atrium',
    subtitleRu: 'Вернуться в главный атриум Порога',
  });

  // 4. Suspended cosmic motes
  const gpuParticles = new GpuParticleSystem({
    particleCount: 160,
    radiusX: rotundaRadius - 2.0,
    radiusZ: rotundaRadius - 2.0,
    minY: 0.9,
    maxY: rotundaHeight - 1.2,
    baseColor: new THREE.Color(accentHex),
    accentColor: new THREE.Color(plasmaHex),
  });
  root.add(gpuParticles.points);

  return {
    update: (
      dt: number,
      timeSec: number,
      playerPose: { x: number; y: number; z: number }
    ) => {
      const breathe = Math.sin(timeSec * 0.85) * 0.14;
      beaconSphere.scale.setScalar(1.0 + breathe * 0.1);
      bRing1.rotation.y += 0.28 * dt;
      bRing2.rotation.z -= 0.32 * dt;
      bRing2.rotation.x += 0.14 * dt;

      returnCrest.lookAt(playerPose.x, 3.3, playerPose.z);
      gpuParticles.update(timeSec, { energy: 0.42 + breathe * 0.16 });

      for (const item of alcoveGroups) {
        const dx = item.group.position.x - playerPose.x;
        const dz = item.group.position.z - playerPose.z;
        const dist = Math.hypot(dx, dz);
        const prox = dist < 4.5 ? 1 - dist / 4.5 : 0;
        item.frameMat.emissiveIntensity = item.baseEmissive + prox * 0.45;
      }
    },
  };
}

