import * as THREE from 'three';
import {
  createSignageTexture,
  SpatialInteractiveTarget,
  WorldGraphNode,
} from '../corridor/corridorBuilder';
import {
  STANDALONE_MUSIC_WORLDS,
  STANDALONE_WORLD_BY_ID,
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

export interface StandaloneWorldHandle {
  update: (
    dt: number,
    timeSec: number,
    playerPose: { x: number; y: number; z: number }
  ) => void;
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
  const ringCount = archetype === 'spiral_mandala' ? 6 : 4;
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
      : archetype === 'solar_forge'
      ? 8
      : archetype === 'tidal_ribbon'
      ? 12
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

function buildVideoResonanceSculpture(
  world: StandaloneMusicWorldConfig,
  registerTarget: (mesh: THREE.Object3D, target: SpatialInteractiveTarget) => void
): {
  group: THREE.Group;
  coreCrystal: THREE.Mesh;
  haloRing: THREE.Mesh;
} {
  const [primaryHex, secondaryHex] = world.palette;
  const group = new THREE.Group();
  group.name = `standalone_video_beacon_${world.id}`;
  group.position.set(0, 0, -5.2);

  const stoneGeos: THREE.BufferGeometry[] = [];
  const basePlinth = new THREE.CylinderGeometry(1.15, 1.38, 0.24, 24);
  basePlinth.translate(0, 0.12, 0);
  stoneGeos.push(basePlinth);

  const altarPedestal = new THREE.CylinderGeometry(0.42, 0.62, 1.05, 8);
  altarPedestal.translate(0, 0.72, 0);
  stoneGeos.push(altarPedestal);

  const altarMesh = new THREE.Mesh(
    mergeArtGeometries(stoneGeos),
    new THREE.MeshStandardMaterial({
      color: '#0d1322',
      roughness: 0.42,
      metalness: 0.72,
    })
  );
  group.add(altarMesh);

  const plaqueTex = createSignageTexture(
    world.symbol,
    world.title.toUpperCase(),
    world.subtitle,
    '▶ VIDEO PLAYER',
    primaryHex,
    '#eef4ff'
  );
  const plaque = new THREE.Mesh(
    new THREE.PlaneGeometry(1.56, 0.78),
    new THREE.MeshBasicMaterial({ map: plaqueTex })
  );
  plaque.position.set(0, 1.56, 0.34);
  group.add(plaque);

  const haloRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.76, 0.032, 10, 48),
    new THREE.MeshStandardMaterial({
      color: primaryHex,
      emissive: primaryHex,
      emissiveIntensity: 0.75,
      roughness: 0.18,
      metalness: 0.88,
    })
  );
  haloRing.position.set(0, 2.48, 0);
  group.add(haloRing);

  const coreCrystal = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.32, 0),
    new THREE.MeshStandardMaterial({
      color: secondaryHex,
      emissive: primaryHex,
      emissiveIntensity: 0.9,
      roughness: 0.14,
      metalness: 0.85,
    })
  );
  coreCrystal.position.set(0, 2.48, 0);
  group.add(coreCrystal);

  const shaftPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(2.6, 8.5),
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
  shaftPlane.position.set(0, 4.25, 0);
  group.add(shaftPlane);

  registerTarget(group, {
    id: `STANDALONE_VIDEO_${world.id}`,
    kind: 'standalone-video',
    musicWorldId: world.id,
    title: `▶ ${world.title}`,
    titleRu: `▶ ${world.titleRu}`,
    subtitle: 'Play Video & Track In-Game',
    subtitleRu: 'Смотреть видео в плеере',
  });

  return { group, coreCrystal, haloRing };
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
    // Twin luminous span rails extending forward/backward + high catenary meridian ribs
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
    // 8 tilted bronze flame-pylons surrounding the amphitheater + overhead solar crown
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
    // Triad of tall tapering basalt obelisks + tuning spire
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
    // Sweeping progressive parabolic tidal ribs + horizontal horizon circles
    for (let i = 0; i < 6; i++) {
      const z = -9.5 + i * 3.4;
      const scaleR = 7.4 + Math.sin(i * 0.7) * 1.4;
      const waveArch = new THREE.TorusGeometry(scaleR, 0.14, 8, 48, Math.PI * 0.88);
      waveArch.rotateZ(Math.PI * 0.06);
      waveArch.translate(0, 0.8 + i * 0.25, z);
      stoneParts.push(waveArch);

      const waveGlow = new THREE.TorusGeometry(scaleR - 0.24, 0.04, 8, 48, Math.PI * 0.88);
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
    // Suspended square/diamond architectural conservatory beams & perimeter prism spires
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
  } else {
    // 'spiral_mandala': 6 slender emerald meridian blades + 3 nested rotating mandala gyroscopes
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
  const world =
    STANDALONE_WORLD_BY_ID[worldId] ?? STANDALONE_MUSIC_WORLDS[0];
  const [primaryHex, secondaryHex] = world.palette;

  // 1. Mount distinct verified NASA/ESA/Webb sky + OKLab lighting rig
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

  // Subtle floor beacon halo beneath spawn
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

  // 3. Bespoke Archetype Architecture & Audio-Reactive Sculptural Centerpiece
  const { kineticMeshes } = buildArchetypeArchitecture(world, root);
  const { group: videoAltar, coreCrystal, haloRing } =
    buildVideoResonanceSculpture(world, registerTarget);
  root.add(videoAltar);

  // 4. Neighboring Standalone World Portals (Previous & Next musical universes)
  const worldIdx = STANDALONE_MUSIC_WORLDS.findIndex((w) => w.id === world.id);
  const prevWorld =
    STANDALONE_MUSIC_WORLDS[
      (worldIdx - 1 + STANDALONE_MUSIC_WORLDS.length) %
        STANDALONE_MUSIC_WORLDS.length
    ];
  const nextWorld =
    STANDALONE_MUSIC_WORLDS[(worldIdx + 1) % STANDALONE_MUSIC_WORLDS.length];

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
        dimension: 'MUSICAL WORLD',
        dimensionRu: 'МУЗЫКАЛЬНЫЙ МИР',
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

  // 5. South Return Portal back to Central Threshold Universe Hub
  const returnPortal = buildRoundPortalNode({
    x: 0,
    y: 2.2,
    z: 10.6,
    rotY: Math.PI,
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
    update: (_dt, timeSec) => {
      if (state.comfort.reducedMotion) return;
      const spectrum = spatialAudioSystem.getMultiBandSpectrum(timeSec);
      const energy = spectrum.overallEnergy;

      coreCrystal.position.y =
        2.48 + Math.sin(timeSec * 1.45) * 0.08 + energy * 0.06;
      coreCrystal.rotation.y = timeSec * 0.65;
      haloRing.rotation.y = -timeSec * 0.35;
      haloRing.rotation.x = Math.sin(timeSec * 0.5) * 0.22;

      kineticMeshes.forEach((m, idx) => {
        if (world.archetype === 'spiral_mandala') {
          m.rotation.x = timeSec * (0.18 + idx * 0.09);
          m.rotation.y = timeSec * (0.24 - idx * 0.11);
        } else if (world.archetype === 'lucid_prism') {
          m.rotation.z = timeSec * (idx === 0 ? 0.28 : -0.2);
          m.rotation.y = Math.sin(timeSec * 0.4 + idx) * 0.25;
        } else if (world.archetype === 'tidal_ribbon') {
          const pulse = 1 + Math.sin(timeSec * 1.8 - idx * 1.2) * (0.04 + energy * 0.05);
          m.scale.set(pulse, pulse, 1);
        } else {
          m.rotation.z = timeSec * (0.22 + idx * 0.08);
        }
      });
    },
  };
}
