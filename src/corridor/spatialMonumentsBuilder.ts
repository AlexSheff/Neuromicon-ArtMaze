import * as THREE from 'three';
import {
  getSharedLightShaftTexture,
  getSharedSoftGlowTexture,
} from '../world/artInstallationBuilder';

export type MonumentKind =
  | 'website-intro-cinema'
  | 'website-music-sanctuary'
  | 'website-philosophy-pillar'
  | 'website-network-beacon'
  | 'onboarding-pedestal'
  | 'comfort-posture';

export interface MonumentInteractiveDescriptor {
  id: string;
  kind: MonumentKind;
  title: string;
  titleRu: string;
  subtitle: string;
  subtitleRu: string;
  seatedChoice?: boolean;
}

function mergeStaticGeometries(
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

function createWingCrestTexture(
  kicker: string,
  title: string,
  subtitle: string,
  accentHex: string
): THREE.Texture {
  if (typeof document === 'undefined') {
    const tex = new THREE.DataTexture(new Uint8Array([8, 12, 22, 255]), 1, 1);
    tex.needsUpdate = true;
    return tex;
  }

  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 384;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, 384);
  grad.addColorStop(0, '#070b15');
  grad.addColorStop(1, '#03050b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 768, 384);

  const glow = ctx.createRadialGradient(384, 70, 14, 384, 96, 360);
  glow.addColorStop(0, `${accentHex}2a`);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 768, 384);

  ctx.strokeStyle = `${accentHex}b0`;
  ctx.lineWidth = 3;
  ctx.strokeRect(14, 14, 740, 356);

  ctx.textAlign = 'center';
  ctx.fillStyle = accentHex;
  ctx.font = '600 20px sans-serif';
  ctx.fillText(kicker.toUpperCase(), 384, 96);

  ctx.fillStyle = '#f8f5ec';
  ctx.font = '700 44px Georgia, serif';
  ctx.fillText(title, 384, 192, 680);

  ctx.fillStyle = '#b9c6d8';
  ctx.font = '400 23px sans-serif';
  ctx.fillText(subtitle, 384, 268, 680);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.anisotropy = 4;
  return tex;
}

function createIntroCinemaTexture(
  accentHex: string,
  _secondaryHex: string
): THREE.Texture {
  if (typeof document === 'undefined') {
    const tex = new THREE.DataTexture(new Uint8Array([8, 12, 22, 255]), 1, 1);
    tex.needsUpdate = true;
    return tex;
  }

  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 576;
  const ctx = canvas.getContext('2d')!;

  const bg = ctx.createLinearGradient(0, 0, 1024, 576);
  bg.addColorStop(0, '#040812');
  bg.addColorStop(0.5, '#071122');
  bg.addColorStop(1, '#03050b');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 576);

  const radial = ctx.createRadialGradient(512, 240, 16, 512, 240, 380);
  radial.addColorStop(0, 'rgba(0, 208, 255, 0.22)');
  radial.addColorStop(0.55, `${accentHex}18`);
  radial.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = radial;
  ctx.fillRect(0, 0, 1024, 576);

  ctx.strokeStyle = 'rgba(0, 208, 255, 0.72)';
  ctx.lineWidth = 3;
  ctx.strokeRect(14, 14, 996, 548);

  ctx.strokeStyle = '#00d0ff';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(512, 214, 62, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#00d0ff';
  ctx.beginPath();
  ctx.moveTo(494, 184);
  ctx.lineTo(494, 244);
  ctx.lineTo(546, 214);
  ctx.closePath();
  ctx.fill();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#f8f6ef';
  ctx.font = '700 44px Georgia, serif';
  ctx.fillText('00 · INTRO FILM', 512, 352);

  ctx.fillStyle = '#9adfff';
  ctx.font = '500 22px sans-serif';
  ctx.fillText('NEUROMICON OBSERVATORY CINEMA', 512, 412);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Clean, lightweight floating Wing Beacon:
 * Sleek circular orbital halo + glowing harmonic crystal + crisp minimal plaque.
 */
function buildMonumentWing(opts: {
  x: number;
  z: number;
  rotY: number;
  name: string;
  accentHex: string;
  secondaryHex: string;
  kicker: string;
  title: string;
  subtitle: string;
  descriptor: MonumentInteractiveDescriptor;
  registerTarget: (mesh: THREE.Object3D, target: MonumentInteractiveDescriptor) => void;
}): THREE.Group {
  const {
    x,
    z,
    rotY,
    name,
    accentHex,
    secondaryHex,
    kicker,
    title,
    subtitle,
    descriptor,
    registerTarget,
  } = opts;

  const group = new THREE.Group();
  group.name = name;
  group.position.set(x, 0, z);
  group.rotation.y = rotY;
  group.userData = { targetId: descriptor.id, hoverStrength: 0 };

  const floorHalo = new THREE.Mesh(
    new THREE.CircleGeometry(1.45, 36),
    new THREE.MeshBasicMaterial({
      color: accentHex,
      map: getSharedSoftGlowTexture(),
      transparent: true,
      opacity: 0.28,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  floorHalo.rotation.x = -Math.PI * 0.5;
  floorHalo.position.y = 0.022;
  group.add(floorHalo);

  const gyroRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.92, 0.026, 12, 48),
    new THREE.MeshStandardMaterial({
      color: secondaryHex,
      emissive: accentHex,
      emissiveIntensity: 0.62,
      roughness: 0.2,
      metalness: 0.9,
    })
  );
  gyroRing.name = 'monument_gyro_ring';
  gyroRing.position.set(0, 2.75, 0);
  gyroRing.userData = { baseY: 2.75 };
  group.add(gyroRing);

  const coreCrystal = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.28, 0),
    new THREE.MeshStandardMaterial({
      color: accentHex,
      emissive: accentHex,
      emissiveIntensity: 0.88,
      roughness: 0.14,
      metalness: 0.85,
    })
  );
  coreCrystal.name = 'monument_core_crystal';
  coreCrystal.position.set(0, 2.75, 0);
  coreCrystal.userData = { baseY: 2.75 };
  group.add(coreCrystal);

  const plaqueTex = createWingCrestTexture(kicker, title, subtitle, accentHex);
  const plaque = new THREE.Mesh(
    new THREE.PlaneGeometry(2.35, 1.175),
    new THREE.MeshBasicMaterial({ map: plaqueTex })
  );
  plaque.position.set(0, 1.48, 0.04);
  group.add(plaque);

  registerTarget(group, descriptor);
  return group;
}

export function buildThresholdSpatialArchitecture(opts: {
  root: THREE.Group;
  primaryHex: string;
  secondaryHex: string;
  registerTarget: (
    mesh: THREE.Object3D,
    target: MonumentInteractiveDescriptor
  ) => void;
}): void {
  const { root, primaryHex, secondaryHex, registerTarget } = opts;

  // 0. Monumental Cosmic Observatory Colonade & Sanctuary Dais (2 merged static draw calls!)
  // Frames the open Carina Nebula vista with sweeping meridian piers & overhead celestial arches.
  const stoneParts: THREE.BufferGeometry[] = [];
  const trimParts: THREE.BufferGeometry[] = [];

  // Stepped low basalt dais beneath spawn and astrolabe (never blocks walking)
  const daisBase = new THREE.CylinderGeometry(3.4, 3.85, 0.08, 48);
  daisBase.translate(0, 0.04, 2.4);
  stoneParts.push(daisBase);

  const daisRim = new THREE.TorusGeometry(3.42, 0.028, 8, 48);
  daisRim.rotateX(Math.PI * 0.5);
  daisRim.translate(0, 0.08, 2.4);
  trimParts.push(daisRim);

  // Monumental perimeter meridian piers & ribs framing the forward cosmic semicircle
  const pierAngles = [
    -Math.PI * 0.62,
    -Math.PI * 0.4,
    -Math.PI * 0.2,
    Math.PI * 0.2,
    Math.PI * 0.4,
    Math.PI * 0.62,
  ];
  const colonnadeR = 16.4;
  for (const ang of pierAngles) {
    const px = Math.sin(ang) * colonnadeR;
    const pz = -Math.cos(ang) * colonnadeR - 1.5;

    const plinth = new THREE.BoxGeometry(1.35, 0.65, 1.35);
    plinth.rotateY(-ang);
    plinth.translate(px, 0.325, pz);
    stoneParts.push(plinth);

    const shaft = new THREE.BoxGeometry(0.68, 12.2, 0.86);
    shaft.rotateY(-ang);
    shaft.translate(px, 6.4, pz);
    stoneParts.push(shaft);

    // Sculptural bronze/gold astragal collar & crown capital
    const collar = new THREE.BoxGeometry(0.84, 0.14, 1.02);
    collar.rotateY(-ang);
    collar.translate(px, 3.6, pz);
    trimParts.push(collar);

    const crown = new THREE.BoxGeometry(0.95, 0.22, 1.15);
    crown.rotateY(-ang);
    crown.translate(px, 12.45, pz);
    trimParts.push(crown);
  }

  // Soaring high celestial oculus ring linking the colonnade piers at y = 12.6m (frames the JWST sky!)
  const skyCrownRing = new THREE.TorusGeometry(colonnadeR, 0.24, 10, 64);
  skyCrownRing.rotateX(Math.PI * 0.5);
  skyCrownRing.translate(0, 12.6, -1.5);
  stoneParts.push(skyCrownRing);

  const skyCrownTrim = new THREE.TorusGeometry(colonnadeR - 0.26, 0.045, 8, 64);
  skyCrownTrim.rotateX(Math.PI * 0.5);
  skyCrownTrim.translate(0, 12.56, -1.5);
  trimParts.push(skyCrownTrim);

  const monumentStoneMesh = new THREE.Mesh(
    mergeStaticGeometries(stoneParts),
    new THREE.MeshStandardMaterial({
      color: '#0e131e',
      roughness: 0.48,
      metalness: 0.64,
    })
  );
  monumentStoneMesh.name = 'threshold_monumental_colonnade';
  root.add(monumentStoneMesh);

  const monumentTrimMesh = new THREE.Mesh(
    mergeStaticGeometries(trimParts),
    new THREE.MeshStandardMaterial({
      color: primaryHex,
      emissive: primaryHex,
      emissiveIntensity: 0.28,
      roughness: 0.22,
      metalness: 0.88,
    })
  );
  monumentTrimMesh.name = 'threshold_monumental_trim';
  root.add(monumentTrimMesh);

  // Soft volumetric-style vertical light shafts descending from the sky oculus (1 merged draw call)
  const shaftParts: THREE.BufferGeometry[] = [];
  const shaftSpecs = [
    { x: 0, z: -10.2, w: 4.8, h: 14.5 },
    { x: -12.5, z: 4.5, w: 3.2, h: 12.5 },
    { x: 12.5, z: 4.5, w: 3.2, h: 12.5 },
    { x: 0, z: 2.4, w: 5.6, h: 14.0 },
  ];
  for (const s of shaftSpecs) {
    const p1 = new THREE.PlaneGeometry(s.w, s.h);
    p1.translate(s.x, s.h * 0.5, s.z);
    shaftParts.push(p1);
    const p2 = new THREE.PlaneGeometry(s.w, s.h);
    p2.rotateY(Math.PI * 0.5);
    p2.translate(s.x, s.h * 0.5, s.z);
    shaftParts.push(p2);
  }
  const lightShaftsMesh = new THREE.Mesh(
    mergeStaticGeometries(shaftParts),
    new THREE.MeshBasicMaterial({
      color: primaryHex,
      map: getSharedLightShaftTexture(),
      transparent: true,
      opacity: 0.16,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  lightShaftsMesh.name = 'threshold_light_shafts';
  root.add(lightShaftsMesh);

  // 1. Flush Low-Profile Astrolabe Mandala on Floor at (0, 0.09, 2.4)
  const astrolabeGroup = new THREE.Group();
  astrolabeGroup.name = 'nexus_central_astrolabe';
  astrolabeGroup.position.set(0, 0.092, 2.4);

  const astrolabeRings = new THREE.Group();
  astrolabeRings.name = 'cosmic_astrolabe_rings';
  astrolabeRings.rotation.x = -Math.PI * 0.5;
  const ringOuter = new THREE.Mesh(
    new THREE.RingGeometry(1.15, 1.24, 48),
    new THREE.MeshBasicMaterial({
      color: primaryHex,
      transparent: true,
      opacity: 0.48,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  const ringInner = new THREE.Mesh(
    new THREE.RingGeometry(0.62, 0.68, 36),
    new THREE.MeshBasicMaterial({
      color: secondaryHex,
      transparent: true,
      opacity: 0.38,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  astrolabeRings.add(ringOuter, ringInner);
  astrolabeGroup.add(astrolabeRings);
  root.add(astrolabeGroup);

  // 2. Dead-Center Floating 16:9 Cosmic Intro Cinema Screen (00 · INTRO FILM)
  const cinemaGroup = new THREE.Group();
  cinemaGroup.name = 'monument_intro_cinema';
  cinemaGroup.position.set(0, 0, -10.2);
  cinemaGroup.userData = { targetId: 'MONUMENT_INTRO_CINEMA', hoverStrength: 0 };

  const frameParts: THREE.BufferGeometry[] = [];
  const topRail = new THREE.BoxGeometry(3.84, 0.06, 0.1);
  topRail.translate(0, 3.52, 0);
  frameParts.push(topRail);

  const bottomRail = new THREE.BoxGeometry(3.84, 0.06, 0.1);
  bottomRail.translate(0, 1.38, 0);
  frameParts.push(bottomRail);

  const leftRail = new THREE.BoxGeometry(0.06, 2.18, 0.1);
  leftRail.translate(-1.89, 2.45, 0);
  frameParts.push(leftRail);

  const rightRail = new THREE.BoxGeometry(0.06, 2.18, 0.1);
  rightRail.translate(1.89, 2.45, 0);
  frameParts.push(rightRail);

  const trimMesh = new THREE.Mesh(
    mergeStaticGeometries(frameParts),
    new THREE.MeshStandardMaterial({
      color: '#00d0ff',
      emissive: '#00d0ff',
      emissiveIntensity: 0.55,
      roughness: 0.2,
      metalness: 0.9,
    })
  );
  trimMesh.name = 'cinema_trim_glow';
  cinemaGroup.add(trimMesh);

  const cinemaTex = createIntroCinemaTexture(primaryHex, secondaryHex);
  const cinemaScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(3.6, 2.025),
    new THREE.MeshBasicMaterial({ map: cinemaTex })
  );
  cinemaScreen.position.set(0, 2.45, 0.01);
  cinemaGroup.add(cinemaScreen);

  root.add(cinemaGroup);
  registerTarget(cinemaGroup, {
    id: 'MONUMENT_INTRO_CINEMA',
    kind: 'website-intro-cinema',
    title: '00 · Intro Film',
    titleRu: '00 · Вводный фильм',
    subtitle: 'Open Channel Cinema',
    subtitleRu: 'Открыть кинозал',
  });

  // 3. West Flank Wing: Music & 22-Track Album
  root.add(
    buildMonumentWing({
      x: -12.5,
      z: 4.5,
      rotY: Math.PI * 0.46,
      name: 'monument_music_sanctuary',
      accentHex: '#27e08a',
      secondaryHex: '#00d0ff',
      kicker: 'WEST WING · MUSIC',
      title: '26 STUDIO TRACKS',
      subtitle: 'Album · Spotify · Apple Music',
      descriptor: {
        id: 'MONUMENT_MUSIC_SANCTUARY',
        kind: 'website-music-sanctuary',
        title: 'Music & 22-Track Album',
        titleRu: 'Музыка и альбом (22 трека)',
        subtitle: 'Open Audio Library',
        subtitleRu: 'Открыть фонотеку',
      },
      registerTarget,
    })
  );

  // 4. East Flank Wing: Protocol 24+1 & Dispatch
  root.add(
    buildMonumentWing({
      x: 12.5,
      z: 4.5,
      rotY: -Math.PI * 0.46,
      name: 'monument_philosophy_pillar',
      accentHex: '#00d0ff',
      secondaryHex: '#b06bff',
      kicker: 'EAST WING · 24+1',
      title: 'PROTOCOL & LINKS',
      subtitle: 'E = M × C² · The Choice · Radio',
      descriptor: {
        id: 'MONUMENT_PHILOSOPHY_PILLAR',
        kind: 'website-philosophy-pillar',
        title: 'Protocol 24+1 & Dispatch',
        titleRu: 'Протокол 24+1 и каналы',
        subtitle: 'Open Identity & Links',
        subtitleRu: 'Открыть профиль и ссылки',
      },
      registerTarget,
    })
  );
}

export function updateSpatialMonuments(
  root: THREE.Object3D,
  timeSec: number,
  musicEnergy: number,
  reducedMotion: boolean,
  hoveredTargetId: string | null
): void {
  const cinemaMon = root.getObjectByName('monument_intro_cinema');
  if (cinemaMon) {
    const hoveredCinema = hoveredTargetId === 'MONUMENT_INTRO_CINEMA';
    const curHover =
      typeof cinemaMon.userData?.hoverStrength === 'number'
        ? (cinemaMon.userData.hoverStrength as number)
        : 0;
    const nextHover = curHover + ((hoveredCinema ? 1 : 0) - curHover) * 0.14;
    cinemaMon.userData.hoverStrength = nextHover;
    const trim = cinemaMon.getObjectByName('cinema_trim_glow') as THREE.Mesh | undefined;
    if (trim && trim.material instanceof THREE.MeshStandardMaterial) {
      trim.material.emissiveIntensity =
        0.55 + nextHover * 0.65 + Math.min(0.2, musicEnergy * 0.15);
    }
  }

  const monumentNames = [
    'monument_music_sanctuary',
    'monument_philosophy_pillar',
  ];

  for (let i = 0; i < monumentNames.length; i++) {
    const mon = root.getObjectByName(monumentNames[i]);
    if (!mon) continue;

    const isHovered = Boolean(
      hoveredTargetId && mon.userData?.targetId === hoveredTargetId
    );
    const curHover =
      typeof mon.userData?.hoverStrength === 'number'
        ? (mon.userData.hoverStrength as number)
        : 0;
    const nextHover = curHover + ((isHovered ? 1 : 0) - curHover) * 0.14;
    if (mon.userData) {
      mon.userData.hoverStrength = nextHover;
    }

    const gyro = mon.getObjectByName('monument_gyro_ring');
    if (gyro && !reducedMotion) {
      gyro.rotation.y = timeSec * (0.3 + i * 0.08) + nextHover * 0.45;
      gyro.rotation.x = Math.sin(timeSec * 0.45 + i) * 0.25;
    }

    const crystal = mon.getObjectByName('monument_core_crystal');
    if (crystal && !reducedMotion) {
      const baseY =
        typeof crystal.userData?.baseY === 'number'
          ? (crystal.userData.baseY as number)
          : crystal.position.y;
      crystal.position.y = baseY + Math.sin(timeSec * 1.2 + i * 1.4) * 0.06;
      crystal.rotation.y = -timeSec * 0.5;
      crystal.scale.setScalar(1 + nextHover * 0.14);
    }
  }
}
