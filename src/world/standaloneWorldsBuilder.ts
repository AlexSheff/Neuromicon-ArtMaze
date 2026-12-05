import * as THREE from 'three';
import {
  createSignageTexture,
  SpatialInteractiveTarget,
  WorldGraphNode,
} from '../corridor/corridorBuilder';
import {
  ALL_CHANNEL_TRACK_WORLDS,
  CHANNEL_COLLECTION_BY_ID,
  CHANNEL_COLLECTIONS,
  getCollectionTracks,
  getTrackNeighborWorlds,
  StandaloneMusicWorldConfig,
} from '../data/neuromiconCatalog';
import { HubPlayerState } from '../state/playerState';
import { spatialAudioSystem } from '../systems/audio/spatialAudioSystem';
import { nebulaSkySystem } from '../systems/sky/nebulaSkySystem';
import {
  getSharedLightShaftTexture,
  getSharedSoftGlowTexture,
  mergeArtGeometries,
} from './artInstallationBuilder';
import { buildRoundPortalNode } from './hubRotundaBuilder';
import { SpatialArtScreenConfig } from '../engine/spatialArtPlayer';

export interface StandaloneWorldHandle {
  update: (
    dt: number,
    timeSec: number,
    playerPose: { x: number; y: number; z: number }
  ) => void;
  screenConfig: SpatialArtScreenConfig;
}

function buildWorldFloorDiskTexture(
  primaryHex: string,
  secondaryHex: string,
  archetype: StandaloneMusicWorldConfig['archetype']
): THREE.Texture {
  if (typeof document === 'undefined') {
    const tex = new THREE.DataTexture(new Uint8Array([8, 12, 22, 255]), 1, 1);
    tex.needsUpdate = true;
    return tex;
  }

  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const cx = size * 0.5;
  const cy = size * 0.5;

  ctx.clearRect(0, 0, size, size);
  const bg = ctx.createRadialGradient(cx, cy, 12, cx, cy, 248);
  bg.addColorStop(0, 'rgba(14, 20, 36, 0.94)');
  bg.addColorStop(0.55, 'rgba(8, 12, 24, 0.82)');
  bg.addColorStop(0.86, 'rgba(5, 8, 16, 0.42)');
  bg.addColorStop(1, 'rgba(3, 5, 11, 0)');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.arc(cx, cy, 248, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = `${primaryHex}88`;
  ctx.lineWidth = 2;
  const ringCount =
    archetype === 'spiral_mandala' || archetype === 'orbital_astrolabe' ? 6 : 4;
  for (let i = 1; i <= ringCount; i++) {
    ctx.beginPath();
    ctx.arc(cx, cy, (220 / ringCount) * i, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.strokeStyle = `${secondaryHex}66`;
  ctx.lineWidth = 1.5;
  const spokes =
    archetype === 'harmonic_obelisk'
      ? 3
      : archetype === 'solar_forge' || archetype === 'cathedral_vault'
      ? 8
      : archetype === 'tidal_ribbon' || archetype === 'crystalline_organ'
      ? 12
      : archetype === 'lotus_sanctum'
      ? 10
      : 6;
  for (let i = 0; i < spokes; i++) {
    const a = (i / spokes) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 32, cy + Math.sin(a) * 32);
    ctx.lineTo(cx + Math.cos(a) * 224, cy + Math.sin(a) * 224);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  return tex;
}

function buildArtPlayerFallbackTexture(
  world: StandaloneMusicWorldConfig,
  subtitleLabel: string
): THREE.Texture {
  if (typeof document === 'undefined') {
    const tex = new THREE.DataTexture(new Uint8Array([8, 12, 22, 255]), 1, 1);
    tex.needsUpdate = true;
    return tex;
  }

  const w = 1024;
  const h = 576;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const [primaryHex, secondaryHex] = world.palette;

  const bg = ctx.createRadialGradient(w * 0.5, h * 0.45, 24, w * 0.5, h * 0.5, 580);
  bg.addColorStop(0, `${primaryHex}33`);
  bg.addColorStop(0.55, '#070c18');
  bg.addColorStop(1, '#03050b');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle geometric acoustic grid rings
  ctx.strokeStyle = `${primaryHex}44`;
  ctx.lineWidth = 2;
  for (let r = 80; r <= 320; r += 80) {
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.48, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.strokeStyle = `${secondaryHex}88`;
  ctx.lineWidth = 3;
  ctx.strokeRect(18, 18, w - 36, h - 36);

  ctx.textAlign = 'center';
  ctx.fillStyle = primaryHex;
  ctx.font = 'bold 42px monospace';
  ctx.fillText(world.symbol, w * 0.5, 170);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 48px sans-serif';
  ctx.fillText(world.title.toUpperCase().slice(0, 32), w * 0.5, 252);

  ctx.fillStyle = '#9bb2cc';
  ctx.font = '600 22px monospace';
  ctx.fillText(subtitleLabel.toUpperCase().slice(0, 44), w * 0.5, 304);

  // Play badge
  ctx.fillStyle = '#00d0ff';
  ctx.beginPath();
  ctx.roundRect(w * 0.5 - 150, 368, 300, 62, 31);
  ctx.fill();

  ctx.fillStyle = '#03070e';
  ctx.font = 'bold 22px monospace';
  ctx.fillText('▶ PLAY IN 3D STAGE', w * 0.5, 407);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  return tex;
}

function buildVideoResonanceSculpture(
  world: StandaloneMusicWorldConfig,
  registerTarget: (mesh: THREE.Object3D, target: SpatialInteractiveTarget) => void,
  opts: {
    zPos?: number;
    mode: 'track' | 'collection';
    prevWorldId?: string;
    nextWorldId?: string;
  }
): {
  group: THREE.Group;
  coreCrystal: THREE.Mesh;
  haloRing: THREE.Mesh;
  screenConfig: SpatialArtScreenConfig;
} {
  const zPos = opts.zPos ?? -5.4;
  const [primaryHex, secondaryHex] = world.palette;
  const group = new THREE.Group();
  group.name = `standalone_video_beacon_${world.id}`;
  group.position.set(0, 0, zPos);

  const screenY = 2.28;
  const screenW = 3.84;
  const screenH = 2.16;

  // 1. Sculpted Obsidian Stage & Frame Backing (Merged into 1 draw call)
  const stoneGeos: THREE.BufferGeometry[] = [];
  const basePlinth = new THREE.BoxGeometry(4.9, 0.36, 1.35);
  basePlinth.translate(0, 0.18, 0.05);
  stoneGeos.push(basePlinth);

  const upperStep = new THREE.BoxGeometry(4.36, 0.24, 0.96);
  upperStep.translate(0, 0.48, 0.02);
  stoneGeos.push(upperStep);

  const leftPillar = new THREE.BoxGeometry(0.28, 3.35, 0.42);
  leftPillar.translate(-2.14, 2.22, -0.04);
  stoneGeos.push(leftPillar);

  const rightPillar = new THREE.BoxGeometry(0.28, 3.35, 0.42);
  rightPillar.translate(2.14, 2.22, -0.04);
  stoneGeos.push(rightPillar);

  const backingWall = new THREE.BoxGeometry(4.06, 2.34, 0.12);
  backingWall.translate(0, screenY, -0.06);
  stoneGeos.push(backingWall);

  const crownArch = new THREE.BoxGeometry(4.56, 0.24, 0.46);
  crownArch.translate(0, 3.62, -0.04);
  stoneGeos.push(crownArch);

  const altarMesh = new THREE.Mesh(
    mergeArtGeometries(stoneGeos),
    new THREE.MeshStandardMaterial({
      color: '#0c111e',
      roughness: 0.38,
      metalness: 0.72,
    })
  );
  group.add(altarMesh);

  // 2. Luminous Bezel Rails & Flanking Acoustic Wings (Merged into 1 draw call)
  const trimGeos: THREE.BufferGeometry[] = [];
  const railTop = new THREE.BoxGeometry(4.0, 0.06, 0.08);
  railTop.translate(0, screenY + screenH * 0.5 + 0.04, 0.01);
  trimGeos.push(railTop);

  const railBot = new THREE.BoxGeometry(4.0, 0.06, 0.08);
  railBot.translate(0, screenY - screenH * 0.5 - 0.04, 0.01);
  trimGeos.push(railBot);

  const railL = new THREE.BoxGeometry(0.06, screenH + 0.14, 0.08);
  railL.translate(-screenW * 0.5 - 0.04, screenY, 0.01);
  trimGeos.push(railL);

  const railR = new THREE.BoxGeometry(0.06, screenH + 0.14, 0.08);
  railR.translate(screenW * 0.5 + 0.04, screenY, 0.01);
  trimGeos.push(railR);

  for (const side of [-1, 1]) {
    const wing = new THREE.BoxGeometry(0.08, 2.75, 0.18);
    wing.rotateZ(side * 0.12);
    wing.translate(side * 2.52, 2.35, -0.14);
    trimGeos.push(wing);
  }

  const trimMesh = new THREE.Mesh(
    mergeArtGeometries(trimGeos),
    new THREE.MeshStandardMaterial({
      color: primaryHex,
      emissive: primaryHex,
      emissiveIntensity: 0.58,
      roughness: 0.18,
      metalness: 0.9,
    })
  );
  group.add(trimMesh);

  // 3. Recessed WebGL Fallback 16:9 Screen (Rendered when in VR or CSS3D hidden)
  const colBadge = world.collectionTitle
    ? world.collectionTitle
    : world.subtitle;
  const colBadgeRu = world.collectionTitleRu
    ? world.collectionTitleRu
    : world.subtitleRu;

  const fallbackTex = buildArtPlayerFallbackTexture(world, colBadge);
  const screenMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(screenW, screenH),
    new THREE.MeshBasicMaterial({ map: fallbackTex })
  );
  screenMesh.position.set(0, screenY, 0.01);
  group.add(screenMesh);

  // 4. Floating Acoustic Crown above the Frame
  const haloRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.58, 0.028, 10, 48),
    new THREE.MeshStandardMaterial({
      color: primaryHex,
      emissive: primaryHex,
      emissiveIntensity: 0.78,
      roughness: 0.18,
      metalness: 0.88,
    })
  );
  haloRing.position.set(0, 4.35, 0);
  group.add(haloRing);

  const coreCrystal = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.24, 0),
    new THREE.MeshStandardMaterial({
      color: secondaryHex,
      emissive: primaryHex,
      emissiveIntensity: 0.92,
      roughness: 0.14,
      metalness: 0.85,
    })
  );
  coreCrystal.position.set(0, 4.35, 0);
  group.add(coreCrystal);

  const shaftPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(3.2, 8.8),
    new THREE.MeshBasicMaterial({
      color: primaryHex,
      map: getSharedLightShaftTexture(),
      transparent: true,
      opacity: 0.12,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  shaftPlane.position.set(0, 4.4, -0.15);
  group.add(shaftPlane);

  registerTarget(group, {
    id: `STANDALONE_VIDEO_${world.id}`,
    kind: 'standalone-video',
    musicWorldId: world.id,
    title: `▶ ${world.title}`,
    titleRu: `▶ ${world.titleRu}`,
    subtitle: 'Play Video in 3D Stage',
    subtitleRu: 'Воспроизвести на 3D-сцене',
  });

  const screenConfig: SpatialArtScreenConfig = {
    id: `SPATIAL_ART_${world.id}`,
    worldPosition: [0, screenY, zPos + 0.02],
    rotationY: 0,
    widthMeters: screenW,
    heightMeters: screenH,
    youtubeId: world.youtubeId,
    title: world.title,
    titleRu: world.titleRu,
    subtitle: colBadge,
    subtitleRu: colBadgeRu,
    symbol: world.symbol,
    accentHex: primaryHex,
    mode: opts.mode,
    musicWorldId: world.id,
    collectionId: world.collectionId,
    prevWorldId: opts.prevWorldId,
    nextWorldId: opts.nextWorldId,
    trackLabel: world.trackNumber
      ? `#${String(world.trackNumber).padStart(2, '0')}`
      : undefined,
  };

  return { group, coreCrystal, haloRing, screenConfig };
}

function buildArchetypeArchitecture(
  world: StandaloneMusicWorldConfig,
  root: THREE.Group
): {
  kineticMeshes: THREE.Object3D[];
} {
  const [primaryHex, secondaryHex, tertiaryHex] = world.palette;
  const stoneParts: THREE.BufferGeometry[] = [];
  const trimParts: THREE.BufferGeometry[] = [];
  const kineticMeshes: THREE.Object3D[] = [];

  if (world.archetype === 'suspended_bridge') {
    for (const side of [-1, 1]) {
      const catwalk = new THREE.BoxGeometry(0.65, 0.14, 24);
      catwalk.translate(side * 2.8, 0.08, -1.5);
      stoneParts.push(catwalk);

      const railTrim = new THREE.BoxGeometry(0.08, 0.06, 24);
      railTrim.translate(side * 2.5, 0.92, -1.5);
      trimParts.push(railTrim);
    }

    for (let i = -3; i <= 3; i++) {
      const z = i * 3.4 - 1.5;
      const arch = new THREE.TorusGeometry(6.2, 0.14, 8, 36, Math.PI);
      arch.translate(0, 0.2, z);
      stoneParts.push(arch);

      const innerRim = new THREE.TorusGeometry(5.9, 0.04, 8, 36, Math.PI);
      innerRim.translate(0, 0.2, z);
      trimParts.push(innerRim);
    }

    const kineticSpan = new THREE.Mesh(
      new THREE.TorusGeometry(3.4, 0.045, 8, 64),
      new THREE.MeshBasicMaterial({
        color: secondaryHex,
        transparent: true,
        opacity: 0.55,
      })
    );
    kineticSpan.position.set(0, 4.4, -5.2);
    kineticSpan.rotation.x = Math.PI * 0.35;
    root.add(kineticSpan);
    kineticMeshes.push(kineticSpan);
  } else if (world.archetype === 'solar_forge') {
    const radius = 11.4;
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      const px = Math.sin(ang) * radius;
      const pz = Math.cos(ang) * radius - 1.0;

      const pylon = new THREE.BoxGeometry(0.9, 9.6, 0.9);
      pylon.rotateX(0.14);
      pylon.rotateY(ang);
      pylon.translate(px, 4.6, pz);
      stoneParts.push(pylon);

      const collar = new THREE.BoxGeometry(1.12, 0.18, 1.12);
      collar.rotateX(0.14);
      collar.rotateY(ang);
      collar.translate(px, 3.8, pz);
      trimParts.push(collar);
    }

    const crown = new THREE.TorusGeometry(9.8, 0.22, 10, 56);
    crown.rotateX(Math.PI * 0.5);
    crown.translate(0, 9.6, -1.0);
    stoneParts.push(crown);

    const flameRing = new THREE.Mesh(
      new THREE.TorusGeometry(5.2, 0.06, 8, 56),
      new THREE.MeshBasicMaterial({
        color: primaryHex,
        transparent: true,
        opacity: 0.65,
      })
    );
    flameRing.rotation.x = Math.PI * 0.5;
    flameRing.position.set(0, 5.2, -5.2);
    root.add(flameRing);
    kineticMeshes.push(flameRing);
  } else if (world.archetype === 'harmonic_obelisk') {
    const triAngles = [0, (Math.PI * 2) / 3, (Math.PI * 4) / 3];
    for (const ang of triAngles) {
      const ox = Math.sin(ang) * 9.8;
      const oz = Math.cos(ang) * 9.8 - 2.2;
      const obelisk = new THREE.CylinderGeometry(0.45, 1.15, 11.4, 3);
      obelisk.rotateY(ang);
      obelisk.translate(ox, 5.7, oz);
      stoneParts.push(obelisk);

      const band = new THREE.CylinderGeometry(0.76, 0.82, 0.2, 3);
      band.rotateY(ang);
      band.translate(ox, 4.2, oz);
      trimParts.push(band);
    }

    const chordRing = new THREE.Mesh(
      new THREE.TorusGeometry(4.4, 0.05, 8, 3),
      new THREE.MeshBasicMaterial({
        color: primaryHex,
        transparent: true,
        opacity: 0.62,
      })
    );
    chordRing.rotation.x = Math.PI * 0.5;
    chordRing.position.set(0, 6.4, -5.2);
    root.add(chordRing);
    kineticMeshes.push(chordRing);
  } else if (world.archetype === 'tidal_ribbon') {
    for (let i = 0; i < 6; i++) {
      const z = -9.5 + i * 3.4;
      const scaleR = 7.4 + Math.sin(i * 0.7) * 1.4;
      const waveArch = new THREE.TorusGeometry(
        scaleR,
        0.14,
        8,
        48,
        Math.PI * 0.88
      );
      waveArch.rotateZ(Math.PI * 0.06);
      waveArch.translate(0, 0.8 + i * 0.25, z);
      stoneParts.push(waveArch);

      const waveGlow = new THREE.TorusGeometry(
        scaleR - 0.24,
        0.04,
        8,
        48,
        Math.PI * 0.88
      );
      waveGlow.rotateZ(Math.PI * 0.06);
      waveGlow.translate(0, 0.8 + i * 0.25, z);
      trimParts.push(waveGlow);
    }

    for (let r = 0; r < 2; r++) {
      const ripple = new THREE.Mesh(
        new THREE.TorusGeometry(2.6 + r * 1.5, 0.04, 8, 64),
        new THREE.MeshBasicMaterial({
          color: r === 0 ? primaryHex : secondaryHex,
          transparent: true,
          opacity: 0.52,
        })
      );
      ripple.rotation.x = Math.PI * 0.5;
      ripple.position.set(0, 0.12 + r * 0.3, -5.2);
      root.add(ripple);
      kineticMeshes.push(ripple);
    }
  } else if (world.archetype === 'lucid_prism') {
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2 + Math.PI / 6;
      const px = Math.sin(ang) * 10.6;
      const pz = Math.cos(ang) * 10.6 - 1.5;

      const spire = new THREE.ConeGeometry(0.7, 9.2, 4);
      spire.rotateY(ang);
      spire.translate(px, 4.6, pz);
      stoneParts.push(spire);

      const cap = new THREE.BoxGeometry(0.95, 0.14, 0.95);
      cap.rotateY(ang);
      cap.translate(px, 2.8, pz);
      trimParts.push(cap);
    }

    for (let d = 0; d < 2; d++) {
      const diamond = new THREE.Mesh(
        new THREE.TorusGeometry(3.2 + d * 1.3, 0.055, 4, 4),
        new THREE.MeshStandardMaterial({
          color: d === 0 ? primaryHex : tertiaryHex,
          emissive: d === 0 ? primaryHex : tertiaryHex,
          emissiveIntensity: 0.65,
          roughness: 0.2,
          metalness: 0.9,
        })
      );
      diamond.position.set(0, 4.6, -5.2);
      diamond.rotation.z = d * 0.6;
      root.add(diamond);
      kineticMeshes.push(diamond);
    }
  } else if (world.archetype === 'cathedral_vault') {
    // 8 radial cosmic nave arches converging at a suspended crown
    for (let i = 0; i < 4; i++) {
      const ang = (i / 4) * Math.PI;
      const arch = new THREE.TorusGeometry(11.6, 0.18, 8, 48, Math.PI);
      arch.rotateY(ang);
      arch.translate(0, 0.2, -1.6);
      stoneParts.push(arch);

      const trim = new THREE.TorusGeometry(11.35, 0.04, 8, 48, Math.PI);
      trim.rotateY(ang);
      trim.translate(0, 0.2, -1.6);
      trimParts.push(trim);
    }

    const zenithRing = new THREE.Mesh(
      new THREE.TorusGeometry(3.6, 0.05, 8, 56),
      new THREE.MeshBasicMaterial({
        color: secondaryHex,
        transparent: true,
        opacity: 0.62,
      })
    );
    zenithRing.rotation.x = Math.PI * 0.5;
    zenithRing.position.set(0, 8.6, -1.6);
    root.add(zenithRing);
    kineticMeshes.push(zenithRing);
  } else if (world.archetype === 'orbital_astrolabe') {
    // Equator piers + 2 nested counter-rotating brass astrolabe armillary rings
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      const pier = new THREE.CylinderGeometry(0.28, 0.44, 8.4, 8);
      pier.translate(Math.sin(ang) * 11.4, 4.2, Math.cos(ang) * 11.4 - 1.4);
      stoneParts.push(pier);

      const ringCap = new THREE.TorusGeometry(0.46, 0.05, 8, 16);
      ringCap.rotateX(Math.PI * 0.5);
      ringCap.translate(Math.sin(ang) * 11.4, 6.2, Math.cos(ang) * 11.4 - 1.4);
      trimParts.push(ringCap);
    }

    for (let a = 0; a < 2; a++) {
      const armillary = new THREE.Mesh(
        new THREE.TorusGeometry(5.6 + a * 1.4, 0.055, 8, 64),
        new THREE.MeshStandardMaterial({
          color: a === 0 ? primaryHex : secondaryHex,
          emissive: a === 0 ? primaryHex : secondaryHex,
          emissiveIntensity: 0.5,
          roughness: 0.22,
          metalness: 0.9,
        })
      );
      armillary.position.set(0, 5.4, -4.6);
      armillary.rotation.x = a === 0 ? 0.52 : -0.42;
      root.add(armillary);
      kineticMeshes.push(armillary);
    }
  } else if (world.archetype === 'crystalline_organ') {
    // 10 graduated crystalline resonance pipes behind the focal altar
    for (let i = 0; i < 10; i++) {
      const t = (i - 4.5) / 4.5;
      const px = t * 8.6;
      const pz = -9.6 + Math.abs(t) * 2.2;
      const h = 10.6 - Math.abs(t) * 4.8;
      const pipe = new THREE.CylinderGeometry(0.28, 0.34, h, 6);
      pipe.translate(px, h * 0.5, pz);
      stoneParts.push(pipe);

      const collar = new THREE.CylinderGeometry(0.37, 0.37, 0.14, 6);
      collar.translate(px, h * 0.72, pz);
      trimParts.push(collar);
    }

    const chordWave = new THREE.Mesh(
      new THREE.TorusGeometry(4.2, 0.04, 8, 64),
      new THREE.MeshBasicMaterial({
        color: secondaryHex,
        transparent: true,
        opacity: 0.58,
      })
    );
    chordWave.position.set(0, 5.4, -5.2);
    chordWave.rotation.x = Math.PI * 0.28;
    root.add(chordWave);
    kineticMeshes.push(chordWave);
  } else if (world.archetype === 'monolith_cloister') {
    // 8 slanted monolith slabs in an inward cloister + floating harmonic keystone
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const px = Math.sin(ang) * 11.2;
      const pz = Math.cos(ang) * 11.2 - 1.2;
      const slab = new THREE.BoxGeometry(1.6, 8.8, 0.42);
      slab.rotateX(-0.08);
      slab.rotateY(ang);
      slab.translate(px, 4.4, pz);
      stoneParts.push(slab);

      const bar = new THREE.BoxGeometry(1.64, 0.12, 0.48);
      bar.rotateX(-0.08);
      bar.rotateY(ang);
      bar.translate(px, 6.2, pz);
      trimParts.push(bar);
    }

    const keystone = new THREE.Mesh(
      new THREE.TorusGeometry(4.0, 0.05, 6, 8),
      new THREE.MeshBasicMaterial({
        color: primaryHex,
        transparent: true,
        opacity: 0.6,
      })
    );
    keystone.position.set(0, 6.2, -5.2);
    keystone.rotation.x = Math.PI * 0.5;
    root.add(keystone);
    kineticMeshes.push(keystone);
  } else if (world.archetype === 'helix_observatory') {
    // 10 helical spiraling cantilevers ascending around the observatory bowl
    for (let i = 0; i < 10; i++) {
      const ang = (i / 10) * Math.PI * 2;
      const px = Math.sin(ang) * 10.8;
      const pz = Math.cos(ang) * 10.8 - 1.4;
      const py = 2.6 + (i % 5) * 1.45;
      const vane = new THREE.BoxGeometry(0.42, 4.4, 1.35);
      vane.rotateZ(0.22);
      vane.rotateY(ang);
      vane.translate(px, py, pz);
      stoneParts.push(vane);

      const edge = new THREE.BoxGeometry(0.46, 4.3, 0.1);
      edge.rotateZ(0.22);
      edge.rotateY(ang);
      edge.translate(px, py, pz);
      trimParts.push(edge);
    }

    const vernier = new THREE.Mesh(
      new THREE.TorusGeometry(3.8, 0.048, 8, 48),
      new THREE.MeshBasicMaterial({
        color: primaryHex,
        transparent: true,
        opacity: 0.64,
      })
    );
    vernier.position.set(0, 4.8, -5.2);
    root.add(vernier);
    kineticMeshes.push(vernier);
  } else if (world.archetype === 'lotus_sanctum') {
    // 10 arched inward lotus-petal ribs surrounding the sanctuary
    for (let i = 0; i < 10; i++) {
      const ang = (i / 10) * Math.PI * 2;
      const px = Math.sin(ang) * 10.8;
      const pz = Math.cos(ang) * 10.8 - 1.2;
      const petal = new THREE.BoxGeometry(1.1, 8.6, 0.34);
      petal.rotateX(0.32);
      petal.rotateY(ang);
      petal.translate(px, 4.1, pz);
      stoneParts.push(petal);

      const vein = new THREE.BoxGeometry(0.14, 8.2, 0.38);
      vein.rotateX(0.32);
      vein.rotateY(ang);
      vein.translate(px, 4.1, pz);
      trimParts.push(vein);
    }

    const bloomRing = new THREE.Mesh(
      new THREE.TorusGeometry(4.6, 0.045, 8, 40),
      new THREE.MeshBasicMaterial({
        color: secondaryHex,
        transparent: true,
        opacity: 0.62,
      })
    );
    bloomRing.rotation.x = Math.PI * 0.5;
    bloomRing.position.set(0, 5.6, -5.2);
    root.add(bloomRing);
    kineticMeshes.push(bloomRing);
  } else {
    // 'spiral_mandala'
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      const px = Math.sin(ang) * 11.0;
      const pz = Math.cos(ang) * 11.0 - 1.2;

      const blade = new THREE.BoxGeometry(0.32, 10.5, 1.35);
      blade.rotateY(ang);
      blade.translate(px, 5.25, pz);
      stoneParts.push(blade);

      const trim = new THREE.BoxGeometry(0.38, 10.2, 0.12);
      trim.rotateY(ang);
      trim.translate(px, 5.1, pz);
      trimParts.push(trim);
    }

    for (let k = 0; k < 3; k++) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(2.2 + k * 0.95, 0.045, 8, 64),
        new THREE.MeshBasicMaterial({
          color: k === 0 ? primaryHex : k === 1 ? secondaryHex : tertiaryHex,
          transparent: true,
          opacity: 0.65,
        })
      );
      ring.position.set(0, 4.8, -5.2);
      root.add(ring);
      kineticMeshes.push(ring);
    }
  }

  if (stoneParts.length > 0) {
    const stoneMesh = new THREE.Mesh(
      mergeArtGeometries(stoneParts),
      new THREE.MeshStandardMaterial({
        color: '#0e1422',
        roughness: 0.48,
        metalness: 0.64,
      })
    );
    stoneMesh.name = `standalone_architecture_${world.id}`;
    root.add(stoneMesh);
  }

  if (trimParts.length > 0) {
    const trimMesh = new THREE.Mesh(
      mergeArtGeometries(trimParts),
      new THREE.MeshStandardMaterial({
        color: primaryHex,
        emissive: primaryHex,
        emissiveIntensity: 0.35,
        roughness: 0.22,
        metalness: 0.88,
      })
    );
    trimMesh.name = `standalone_trim_${world.id}`;
    root.add(trimMesh);
  }

  return { kineticMeshes };
}

export function buildStandaloneMusicWorld(opts: {
  worldId: string;
  root: THREE.Group;
  scene: THREE.Scene;
  state: HubPlayerState;
  registerTarget: (mesh: THREE.Object3D, target: SpatialInteractiveTarget) => void;
  walkableMeshes: THREE.Object3D[];
}): StandaloneWorldHandle {
  const { worldId, root, scene, state, registerTarget, walkableMeshes } = opts;
  const { prev: prevWorld, next: nextWorld, collection } =
    getTrackNeighborWorlds(worldId);
  const world =
    ALL_CHANNEL_TRACK_WORLDS.find((w) => w.id === worldId) ??
    ALL_CHANNEL_TRACK_WORLDS[0];
  const [primaryHex, secondaryHex] = world.palette;

  // 1. Mount verified NASA/ESA/Webb sky + OKLab lighting rig
  nebulaSkySystem.mountRoomSkyAndLighting(`WORLD_${world.id}`, root, scene, {
    nebulaId: world.nebulaId,
    qualityTier: state.comfort.qualityTier,
    reducedMotion: state.comfort.reducedMotion,
  });

  // 2. Invisible walkable raycast plane + bespoke floor mandala
  const floorPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(38, 38),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  floorPlane.rotation.x = -Math.PI * 0.5;
  floorPlane.position.y = 0;
  root.add(floorPlane);
  walkableMeshes.push(floorPlane);

  const floorTex = buildWorldFloorDiskTexture(
    primaryHex,
    secondaryHex,
    world.archetype
  );
  const floorMandala = new THREE.Mesh(
    new THREE.CircleGeometry(13.8, 64),
    new THREE.MeshBasicMaterial({
      map: floorTex,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  floorMandala.rotation.x = -Math.PI * 0.5;
  floorMandala.position.set(0, 0.015, -1.2);
  root.add(floorMandala);

  const spawnGlow = new THREE.Mesh(
    new THREE.CircleGeometry(2.1, 40),
    new THREE.MeshBasicMaterial({
      color: primaryHex,
      map: getSharedSoftGlowTexture(),
      transparent: true,
      opacity: 0.28,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  spawnGlow.rotation.x = -Math.PI * 0.5;
  spawnGlow.position.set(0, 0.02, 5.2);
  root.add(spawnGlow);

  // 3. Bespoke Archetype Architecture & Audio-Reactive 3D Art-Player Stage
  const { kineticMeshes } = buildArchetypeArchitecture(world, root);
  const { group: videoAltar, coreCrystal, haloRing, screenConfig } =
    buildVideoResonanceSculpture(world, registerTarget, {
      zPos: -5.4,
      mode: 'track',
      prevWorldId: prevWorld.id,
      nextWorldId: nextWorld.id,
    });
  root.add(videoAltar);

  // 4. Neighboring Track Portals within this @Neuromicon Collection
  const neighborSpecs = [
    { targetWorld: prevWorld, x: -9.2, z: 0.8, rotY: Math.PI * 0.44 },
    { targetWorld: nextWorld, x: 9.2, z: 0.8, rotY: -Math.PI * 0.44 },
  ];

  neighborSpecs.forEach(({ targetWorld, x, z, rotY }, idx) => {
    const portalId = `STANDALONE_PORTAL_${targetWorld.id}`;
    const portal = buildRoundPortalNode({
      x,
      y: 2.2,
      z,
      rotY,
      targetId: portalId,
      node: {
        id: `WORLD_${targetWorld.id.toUpperCase()}`,
        symbol: targetWorld.symbol,
        title: targetWorld.title.toUpperCase(),
        titleRu: targetWorld.titleRu.toUpperCase(),
        dimension: `TRACK ${targetWorld.trackNumber ?? idx + 1}`,
        dimensionRu: `ТРЕК ${targetWorld.trackNumber ?? idx + 1}`,
        branch: 'ascend',
        segment: 1,
        status: 'ready',
      } as unknown as WorldGraphNode,
      visited: Boolean(state.visitedMusicWorlds?.includes(targetWorld.id)),
      accentHex: targetWorld.palette[0],
      plasmaHex: targetWorld.palette[1],
      phaseSeed: idx * 2.1 + 0.7,
    });
    root.add(portal);
    registerTarget(portal, {
      id: portalId,
      kind: 'standalone-world-portal',
      musicWorldId: targetWorld.id,
      title: `${targetWorld.symbol} ${targetWorld.title}`,
      titleRu: `${targetWorld.symbol} ${targetWorld.titleRu}`,
      subtitle: targetWorld.subtitle,
      subtitleRu: targetWorld.subtitleRu,
    });
  });

  // 5. South-West Return to Album Hall Portal
  const albumPortal = buildRoundPortalNode({
    x: -4.2,
    y: 2.2,
    z: 10.8,
    rotY: Math.PI * 0.88,
    targetId: `STANDALONE_RETURN_ALBUM_${collection.id}`,
    node: {
      id: `COLLECTION_${collection.id.toUpperCase()}`,
      symbol: collection.symbol,
      title: collection.title.toUpperCase(),
      titleRu: collection.titleRu.toUpperCase(),
      dimension: `${collection.trackCount} TRACKS`,
      dimensionRu: `${collection.trackCount} ТРЕКОВ`,
      branch: 'ascend',
      segment: 1,
      status: 'ready',
    } as unknown as WorldGraphNode,
    visited: false,
    accentHex: collection.palette[0],
    plasmaHex: collection.palette[1],
    phaseSeed: 3.7,
  });
  root.add(albumPortal);
  registerTarget(albumPortal, {
    id: `STANDALONE_RETURN_ALBUM_${collection.id}`,
    kind: 'collection-portal',
    collectionId: collection.id,
    title: `${collection.symbol} ${collection.title}`,
    titleRu: `${collection.symbol} ${collection.titleRu}`,
    subtitle: 'Return to Album Hall',
    subtitleRu: 'Назад в зал альбома',
  });

  // 6. South-East Return Portal back to Central Threshold Universe Hub
  const returnPortal = buildRoundPortalNode({
    x: 4.2,
    y: 2.2,
    z: 10.8,
    rotY: -Math.PI * 0.88,
    targetId: 'STANDALONE_RETURN_THRESHOLD',
    node: {
      id: 'THRESHOLD',
      symbol: '◈',
      title: 'CENTRAL UNIVERSE',
      titleRu: 'ЦЕНТР ВСЕЛЕННОЙ',
      dimension: 'THRESHOLD HUB',
      dimensionRu: 'ПОРОГ ГАЛЕРЕИ',
      branch: 'ascend',
      segment: 1,
      status: 'ready',
    } as unknown as WorldGraphNode,
    visited: false,
    accentHex: '#00d0ff',
    plasmaHex: primaryHex,
    phaseSeed: 4.5,
  });
  root.add(returnPortal);
  registerTarget(returnPortal, {
    id: 'STANDALONE_RETURN_THRESHOLD',
    kind: 'corridor-return',
    title: '◈ Central Universe Hub',
    titleRu: '◈ Центральное пространство',
    subtitle: 'Return to Threshold',
    subtitleRu: 'Вернуться на Порог',
  });

  return {
    screenConfig,
    update: (_dt, timeSec) => {
      if (state.comfort.reducedMotion) return;
      const spectrum = spatialAudioSystem.getMultiBandSpectrum(timeSec);
      const energy = spectrum.overallEnergy;

      coreCrystal.position.y =
        4.35 + Math.sin(timeSec * 1.45) * 0.08 + energy * 0.06;
      coreCrystal.rotation.y = timeSec * 0.65;
      haloRing.rotation.y = -timeSec * 0.35;
      haloRing.rotation.x = Math.sin(timeSec * 0.5) * 0.22;

      kineticMeshes.forEach((m, idx) => {
        if (
          world.archetype === 'spiral_mandala' ||
          world.archetype === 'orbital_astrolabe'
        ) {
          m.rotation.x = timeSec * (0.18 + idx * 0.09);
          m.rotation.y = timeSec * (0.24 - idx * 0.11);
        } else if (world.archetype === 'lucid_prism') {
          m.rotation.z = timeSec * (idx === 0 ? 0.28 : -0.2);
          m.rotation.y = Math.sin(timeSec * 0.4 + idx) * 0.25;
        } else if (world.archetype === 'tidal_ribbon') {
          const pulse =
            1 + Math.sin(timeSec * 1.8 - idx * 1.2) * (0.04 + energy * 0.05);
          m.scale.set(pulse, pulse, 1);
        } else {
          m.rotation.z = timeSec * (0.22 + idx * 0.08);
        }
      });
    },
  };
}

/**
 * Walkable 3D Album Collection Hall: displays ALL tracks (10..26 rooms) of a
 * @Neuromicon channel collection along a curved crescent with merged doorway geometry
 * so draw calls stay <= 55 even for the largest 26-track collection.
 */
export function buildCollectionHallWorld(opts: {
  collectionId: string;
  root: THREE.Group;
  scene: THREE.Scene;
  state: HubPlayerState;
  registerTarget: (mesh: THREE.Object3D, target: SpatialInteractiveTarget) => void;
  walkableMeshes: THREE.Object3D[];
}): StandaloneWorldHandle {
  const {
    collectionId,
    root,
    scene,
    state,
    registerTarget,
    walkableMeshes,
  } = opts;
  const col =
    CHANNEL_COLLECTION_BY_ID[collectionId] ?? CHANNEL_COLLECTIONS[0];
  const colIdx = Math.max(
    0,
    CHANNEL_COLLECTIONS.findIndex((c) => c.id === col.id)
  );
  const prevCol =
    CHANNEL_COLLECTIONS[
      (colIdx - 1 + CHANNEL_COLLECTIONS.length) % CHANNEL_COLLECTIONS.length
    ];
  const nextCol =
    CHANNEL_COLLECTIONS[(colIdx + 1) % CHANNEL_COLLECTIONS.length];

  const tracks = getCollectionTracks(col.id);
  const featuredWorld =
    ALL_CHANNEL_TRACK_WORLDS.find((w) => w.id === col.featuredWorldId) ??
    tracks[0];
  const [primaryHex, secondaryHex] = col.palette;

  // 1. Mount Album's astronomical nebula sky & OKLab lighting rig
  nebulaSkySystem.mountRoomSkyAndLighting(`COLLECTION_${col.id}`, root, scene, {
    nebulaId: col.nebulaId,
    qualityTier: state.comfort.qualityTier,
    reducedMotion: state.comfort.reducedMotion,
  });

  // 2. Invisible walkable raycast plane + orbital hall mandala
  const floorPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(42, 42),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  floorPlane.rotation.x = -Math.PI * 0.5;
  root.add(floorPlane);
  walkableMeshes.push(floorPlane);

  const floorTex = buildWorldFloorDiskTexture(
    primaryHex,
    secondaryHex,
    col.archetype
  );
  const floorMandala = new THREE.Mesh(
    new THREE.CircleGeometry(15.2, 64),
    new THREE.MeshBasicMaterial({
      map: floorTex,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  floorMandala.rotation.x = -Math.PI * 0.5;
  floorMandala.position.set(0, 0.015, -1.0);
  root.add(floorMandala);

  // 3. Center Featured Track 3D Art-Player Stage
  const resonance = buildVideoResonanceSculpture(
    featuredWorld,
    registerTarget,
    {
      zPos: -2.4,
      mode: 'collection',
      prevWorldId: tracks[tracks.length - 1]?.id,
      nextWorldId: tracks[1]?.id ?? tracks[0]?.id,
    }
  );
  root.add(resonance.group);

  // 4. Merged Curved Crescent of Track Portals (2 draw calls total for ALL doorway frames!)
  const frameStoneGeos: THREE.BufferGeometry[] = [];
  const frameTrimGeos: THREE.BufferGeometry[] = [];
  const arcRadius = 12.6;
  const maxSpan = Math.PI * 1.48; // -133 deg to +133 deg
  const n = Math.max(1, tracks.length);

  const mat = new THREE.Matrix4();
  const quat = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const pos = new THREE.Vector3();
  const scl = new THREE.Vector3(1, 1, 1);

  tracks.forEach((track, idx) => {
    const t01 = n === 1 ? 0.5 : idx / (n - 1);
    const ang = -maxSpan * 0.5 + t01 * maxSpan;
    const px = Math.sin(ang) * arcRadius;
    const pz = -Math.cos(ang) * arcRadius - 0.6;
    const rotY = -ang;
    const isVisited = Boolean(state.visitedMusicWorlds?.includes(track.id));

    euler.set(0, rotY, 0);
    quat.setFromEuler(euler);
    pos.set(px, 0, pz);
    mat.compose(pos, quat, scl);

    // Merged slim doorway arch (left pillar, right pillar, crown header)
    for (const side of [-0.72, 0.72]) {
      const pillar = new THREE.BoxGeometry(0.14, 2.75, 0.16);
      pillar.translate(side, 1.375, 0);
      pillar.applyMatrix4(mat);
      frameStoneGeos.push(pillar);
    }
    const lintel = new THREE.BoxGeometry(1.72, 0.16, 0.22);
    lintel.translate(0, 2.78, 0);
    lintel.applyMatrix4(mat);
    frameStoneGeos.push(lintel);

    const trimArch = new THREE.TorusGeometry(0.68, 0.032, 6, 20, Math.PI);
    trimArch.translate(0, 2.02, 0);
    trimArch.applyMatrix4(mat);
    frameTrimGeos.push(trimArch);

    // Crisp signage plaque + invisible click proxy inside this doorway
    const doorProxy = new THREE.Group();
    doorProxy.position.set(px, 1.45, pz);
    doorProxy.rotation.set(0, rotY, 0);

    const plaqueTex = createSignageTexture(
      track.symbol,
      `${String(idx + 1).padStart(2, '0')} · ${track.title}`,
      col.title,
      isVisited ? '✓ VISITED' : 'ENTER 3D ROOM',
      isVisited ? '#27e08a' : primaryHex,
      '#eef4ff'
    );
    const plaque = new THREE.Mesh(
      new THREE.PlaneGeometry(1.28, 0.64),
      new THREE.MeshBasicMaterial({ map: plaqueTex })
    );
    plaque.position.set(0, 0.32, 0.02);
    doorProxy.add(plaque);

    const hitPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(1.42, 2.55),
      new THREE.MeshBasicMaterial({
        color: primaryHex,
        transparent: true,
        opacity: 0.08,
        side: THREE.DoubleSide,
      })
    );
    hitPlane.position.set(0, -0.1, 0);
    doorProxy.add(hitPlane);

    root.add(doorProxy);
    registerTarget(doorProxy, {
      id: `COLLECTION_DOOR_${track.id}`,
      kind: 'standalone-world-portal',
      musicWorldId: track.id,
      title: `${String(idx + 1).padStart(2, '0')} · ${track.title}`,
      titleRu: `${String(idx + 1).padStart(2, '0')} · ${track.titleRu}`,
      subtitle: `${col.title} · Enter 3D Room`,
      subtitleRu: `${col.titleRu} · Войти в 3D-комнату`,
    });
  });

  if (frameStoneGeos.length > 0) {
    root.add(
      new THREE.Mesh(
        mergeArtGeometries(frameStoneGeos),
        new THREE.MeshStandardMaterial({
          color: '#0d1322',
          roughness: 0.45,
          metalness: 0.7,
        })
      )
    );
  }
  if (frameTrimGeos.length > 0) {
    root.add(
      new THREE.Mesh(
        mergeArtGeometries(frameTrimGeos),
        new THREE.MeshStandardMaterial({
          color: primaryHex,
          emissive: primaryHex,
          emissiveIntensity: 0.55,
          roughness: 0.2,
          metalness: 0.88,
        })
      )
    );
  }

  // 5. Prev / Next Album Portals + Return to Threshold Portal along Southern Opening
  const colPortals = [
    { c: prevCol, x: -9.8, z: 9.2, rotY: Math.PI * 0.74 },
    { c: nextCol, x: 9.8, z: 9.2, rotY: -Math.PI * 0.74 },
  ];
  colPortals.forEach(({ c, x, z, rotY }, idx) => {
    const pid = `COLLECTION_HALL_PORTAL_${c.id}`;
    const portal = buildRoundPortalNode({
      x,
      y: 2.2,
      z,
      rotY,
      targetId: pid,
      node: {
        id: `COLLECTION_${c.id.toUpperCase()}`,
        symbol: c.symbol,
        title: c.title.toUpperCase(),
        titleRu: c.titleRu.toUpperCase(),
        dimension: `${c.trackCount} TRACKS`,
        dimensionRu: `${c.trackCount} ТРЕКОВ`,
        branch: 'ascend',
        segment: 1,
        status: 'ready',
      } as unknown as WorldGraphNode,
      visited: Boolean(state.visitedCollections?.includes(c.id)),
      accentHex: c.palette[0],
      plasmaHex: c.palette[1],
      phaseSeed: idx * 2.4,
    });
    root.add(portal);
    registerTarget(portal, {
      id: pid,
      kind: 'collection-portal',
      collectionId: c.id,
      title: `${c.symbol} ${c.title}`,
      titleRu: `${c.symbol} ${c.titleRu}`,
      subtitle: `${c.trackCount} Track Rooms`,
      subtitleRu: `${c.trackCount} комнат треков`,
    });
  });

  const returnPortal = buildRoundPortalNode({
    x: 0,
    y: 2.2,
    z: 13.0,
    rotY: Math.PI,
    targetId: 'COLLECTION_RETURN_THRESHOLD',
    node: {
      id: 'THRESHOLD',
      symbol: '◈',
      title: 'CENTRAL UNIVERSE',
      titleRu: 'ЦЕНТР ВСЕЛЕННОЙ',
      dimension: 'THRESHOLD HUB',
      dimensionRu: 'ПОРОГ ГАЛЕРЕИ',
      branch: 'ascend',
      segment: 1,
      status: 'ready',
    } as unknown as WorldGraphNode,
    visited: false,
    accentHex: '#00d0ff',
    plasmaHex: primaryHex,
    phaseSeed: 5.1,
  });
  root.add(returnPortal);
  registerTarget(returnPortal, {
    id: 'COLLECTION_RETURN_THRESHOLD',
    kind: 'corridor-return',
    title: '◈ Central Universe Hub',
    titleRu: '◈ Центральное пространство',
    subtitle: 'Return to Threshold',
    subtitleRu: 'Вернуться на Порог',
  });

  return {
    screenConfig: resonance.screenConfig,
    update: (_dt, timeSec) => {
      if (state.comfort.reducedMotion) return;
      const spectrum = spatialAudioSystem.getMultiBandSpectrum(timeSec);
      const energy = spectrum.overallEnergy;
      resonance.coreCrystal.position.y =
        4.35 + Math.sin(timeSec * 1.45) * 0.08 + energy * 0.06;
      resonance.coreCrystal.rotation.y = timeSec * 0.65;
      resonance.haloRing.rotation.y = -timeSec * 0.35;
      resonance.haloRing.rotation.x = Math.sin(timeSec * 0.5) * 0.22;
    },
  };
}
