import * as THREE from 'three';
import { RoomV1Manifest } from '../room-sdk';
import { hubPlayerState, HubPlayerState } from '../state/playerState';
import {
  buildFloorElectricCircuitSparks,
  buildAudioReactiveBubblesAndParticles,
  buildPortalFloorTetherHalos,
  buildQuartzPlasmaColumn,
  buildVRExplorerScaleFigure,
  createSignageTexture,
  createStarGlassObservatoryTexture,
  getWorldNodes,
  SpatialInteractiveTarget,
  WorldGraphNode,
} from '../corridor/corridorBuilder';
import {
  createRoomPaintingFallbackTexture,
  getRoomV1Manifest,
} from './roomStreamer';
import { buildRoundPortalNode } from './hubRotundaBuilder';
import {
  buildPhysicalArtInstallation,
  getSharedLightShaftTexture,
  mergeArtGeometries,
} from './artInstallationBuilder';
import { resolveRoomVisualTheme, RoomVisualTheme } from './roomThemes';

export type RoomShapeArchetype =
  | 'octagonal_sanctuary'
  | 'rotunda_colonnade'
  | 'hexagonal_crystal_vault'
  | 'dodecagonal_astrolabe'
  | 'cruciform_cathedral'
  | 'apsidal_sanctum'
  | 'monolithic_gallery'
  | 'floating_nexus_island'
  | 'hypostyle_atrium'
  | 'celestial_observatory';

export type CentralMachineryArchetype =
  | 'armillary_gyroscope'
  | 'tesseract_hypercube'
  | 'crystal_resonance_spire'
  | 'tokamak_quantum_reactor'
  | 'astronomical_tellurion'
  | 'prismatic_light_altar'
  | 'gravitational_anomaly_cradle'
  | 'chrono_harmonic_matrix'
  | 'vortex_quantum_dynamo'
  | 'astral_meridian_astrolabe'
  | 'quantum_lattice_weaver'
  | 'solenoid_flux_accelerator';

export type ColonnadeStyle =
  | 'radial_peristyle'
  | 'flanking_avenue'
  | 'corner_pylons'
  | 'portal_sentinels'
  | 'floating_obelisks'
  | 'monolithic_pilasters'
  | 'starlit_braziers'
  | 'perimeter_arcades';

export type FloorMotif =
  | 'concentric_fractal_rings'
  | 'sacred_circuitry'
  | 'celestial_astrolabe'
  | 'sunken_reflection_pool'
  | 'stepped_ritual_podium'
  | 'hexagonal_energy_matrix'
  | 'sacred_flower_of_life'
  | 'labyrinthine_spiral';

export type WallFinishStyle =
  | 'basalt_slate_grooves'
  | 'obsidian_gold_filigree'
  | 'titanium_plasma_circuit'
  | 'celestial_runic_frieze'
  | 'faceted_quartz_mosaic'
  | 'deep_void_monolith'
  | 'brass_clockwork_relief'
  | 'stellar_nebula_inlay';

export type CorniceStyle =
  | 'torus_astrolabe_ring'
  | 'stepped_octagonal_frieze'
  | 'hexagonal_crystal_crown'
  | 'dodecagonal_zodiac_cornice'
  | 'fluted_basalt_molding'
  | 'dentil_gilded_cornice'
  | 'sculpted_arcade_rim'
  | 'floating_energy_halo';

export type PlinthStyle =
  | 'octagonal_stepped_dais'
  | 'circular_sunken_basin'
  | 'hexagonal_runic_pedestal'
  | 'floating_magnetic_slab'
  | 'tiered_quad_platform'
  | 'pillar_supported_altar'
  | 'star_shaped_plinth'
  | 'bronze_bracketed_dais';

export interface ProceduralRoomConfig {
  roomId: string;
  roomIndex: number;
  permutedIndex: number;
  shape: RoomShapeArchetype;
  machinery: CentralMachineryArchetype;
  colonnade: ColonnadeStyle;
  floorMotif: FloorMotif;
  wallFinish: WallFinishStyle;
  cornice: CorniceStyle;
  plinth: PlinthStyle;
  width: number;
  depth: number;
  height: number;
  accentHex: string;
  plasmaHex: string;
  rimHex: string;
  stoneHex: string;
  wallSegments: number;
  columnCount: number;
  machineryScale: number;
  rotSpeed: number;
}

/**
 * Extracts a normalized 0..1148 room index from any roomId.
 */
export function getRoomIndex(roomId: string): number {
  const match = roomId.match(/ROOM_(\d+)/i);
  if (match) {
    return parseInt(match[1], 10) % 1149;
  }
  let h = 0x811c9dc5;
  for (let i = 0; i < roomId.length; i++) {
    h = Math.imul(h ^ roomId.charCodeAt(i), 0x01000193);
  }
  return Math.abs(h) % 1149;
}

/**
 * Bijective coprime permutation over 0..1148 (gcd(677, 1149) = 1).
 * Every integer in [0, 1148] maps to a strictly unique value in [0, 1148] with ZERO collisions.
 * Guarantees that across all 1149 rooms in the Neuromicon Artmaze, no two rooms share the same configuration.
 */
export function getPermutedRoomIndex(roomIndex: number): number {
  return (roomIndex * 677 + 293) % 1149;
}

/**
 * Deterministic pseudo-random number generator seeded by integer seed.
 */
export function createDeterministicRng(seed: number): () => number {
  let s = (seed >>> 0) || 12345;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const SHAPES: RoomShapeArchetype[] = [
  'octagonal_sanctuary',
  'rotunda_colonnade',
  'hexagonal_crystal_vault',
  'dodecagonal_astrolabe',
  'cruciform_cathedral',
  'apsidal_sanctum',
  'monolithic_gallery',
  'floating_nexus_island',
  'hypostyle_atrium',
  'celestial_observatory',
];

const MACHINERIES: CentralMachineryArchetype[] = [
  'armillary_gyroscope',
  'tesseract_hypercube',
  'crystal_resonance_spire',
  'tokamak_quantum_reactor',
  'astronomical_tellurion',
  'prismatic_light_altar',
  'gravitational_anomaly_cradle',
  'chrono_harmonic_matrix',
  'vortex_quantum_dynamo',
  'astral_meridian_astrolabe',
  'quantum_lattice_weaver',
  'solenoid_flux_accelerator',
];

const COLONNADES: ColonnadeStyle[] = [
  'radial_peristyle',
  'flanking_avenue',
  'corner_pylons',
  'portal_sentinels',
  'floating_obelisks',
  'monolithic_pilasters',
  'starlit_braziers',
  'perimeter_arcades',
];

const FLOOR_MOTIFS: FloorMotif[] = [
  'concentric_fractal_rings',
  'sacred_circuitry',
  'celestial_astrolabe',
  'sunken_reflection_pool',
  'stepped_ritual_podium',
  'hexagonal_energy_matrix',
  'sacred_flower_of_life',
  'labyrinthine_spiral',
];

const WALL_FINISHES: WallFinishStyle[] = [
  'basalt_slate_grooves',
  'obsidian_gold_filigree',
  'titanium_plasma_circuit',
  'celestial_runic_frieze',
  'faceted_quartz_mosaic',
  'deep_void_monolith',
  'brass_clockwork_relief',
  'stellar_nebula_inlay',
];

const CORNICES: CorniceStyle[] = [
  'torus_astrolabe_ring',
  'stepped_octagonal_frieze',
  'hexagonal_crystal_crown',
  'dodecagonal_zodiac_cornice',
  'fluted_basalt_molding',
  'dentil_gilded_cornice',
  'sculpted_arcade_rim',
  'floating_energy_halo',
];

const PLINTHS: PlinthStyle[] = [
  'octagonal_stepped_dais',
  'circular_sunken_basin',
  'hexagonal_runic_pedestal',
  'floating_magnetic_slab',
  'tiered_quad_platform',
  'pillar_supported_altar',
  'star_shaped_plinth',
  'bronze_bracketed_dais',
];

/**
 * Derives a completely unique procedural room configuration.
 * Guaranteed collision-free across 1149 rooms.
 */
export function deriveProceduralRoomConfig(
  roomId: string,
  palette: string[],
  tone: 'warm' | 'cool'
): ProceduralRoomConfig {
  const roomIndex = getRoomIndex(roomId);
  const permutedIndex = getPermutedRoomIndex(roomIndex);
  const rng = createDeterministicRng(permutedIndex * 31 + 17);

  // Bijective mixed-radix coordinate decomposition (Cartesian space = 10 * 12 * 8 * 8 = 7,680 > 1149):
  // Guarantees strictly ZERO collisions and ZERO duplicate combinations across all 1149 rooms!
  const shapeIdx = permutedIndex % SHAPES.length;
  const k1 = Math.floor(permutedIndex / SHAPES.length);
  const machineryIdx = k1 % MACHINERIES.length;
  const k2 = Math.floor(k1 / MACHINERIES.length);
  const colonnadeIdx = k2 % COLONNADES.length;
  const k3 = Math.floor(k2 / COLONNADES.length);
  const floorMotifIdx = k3 % FLOOR_MOTIFS.length;

  const shape = SHAPES[shapeIdx];
  const machinery = MACHINERIES[machineryIdx];
  const colonnade = COLONNADES[colonnadeIdx];
  const floorMotif = FLOOR_MOTIFS[floorMotifIdx];
  const wallFinish = WALL_FINISHES[(permutedIndex * 7 + 5) % WALL_FINISHES.length];
  const cornice = CORNICES[(permutedIndex * 11 + 3) % CORNICES.length];
  const plinth = PLINTHS[(permutedIndex * 13 + 7) % PLINTHS.length];

  // Procedural spatial dimensions (width 16.5m–25m, depth 16.5m–26.5m, height 7.4m–10.6m)
  const width = Number((16.5 + rng() * 8.5).toFixed(1));
  const depth = Number((16.5 + rng() * 9.5).toFixed(1));
  const height = Number((7.4 + rng() * 3.2).toFixed(1));

  const [c0, c1, c2] = palette;
  const accentHex = c0 ?? (tone === 'warm' ? '#e5c158' : '#4ea8de');
  const plasmaHex = c1 ?? (tone === 'warm' ? '#9d4edd' : '#00b4d8');
  const rimHex = c2 ?? accentHex;
  const stoneHex = '#0b0f1a';

  const wallSegments =
    shape === 'rotunda_colonnade' || shape === 'celestial_observatory'
      ? 24
      : shape === 'dodecagonal_astrolabe'
      ? 12
      : shape === 'octagonal_sanctuary'
      ? 8
      : shape === 'hexagonal_crystal_vault'
      ? 6
      : 4;

  const columnCount = [6, 8, 10, 12][Math.floor(rng() * 4)];
  const machineryScale = Number((0.9 + rng() * 0.45).toFixed(2));
  const rotSpeed = Number((0.035 + rng() * 0.045).toFixed(3));

  return {
    roomId,
    roomIndex,
    permutedIndex,
    shape,
    machinery,
    colonnade,
    floorMotif,
    wallFinish,
    cornice,
    plinth,
    width,
    depth,
    height,
    accentHex,
    plasmaHex,
    rimHex,
    stoneHex,
    wallSegments,
    columnCount,
    machineryScale,
    rotSpeed,
  };
}

/**
 * Builds the central kinetic or cosmological machinery ("внутреннее устройство").
 * Motion is calm, serene, and comfortable in VR (rotations around 0.03 - 0.08 rad/s).
 */
function buildCentralMachinery(
  config: ProceduralRoomConfig,
  stoneMat: THREE.Material,
  trimMat: THREE.Material,
  luminaireMat: THREE.Material
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'room_central_machinery';
  group.position.set(0, 0, 0);

  const { machinery, machineryScale, accentHex, plasmaHex, rimHex, plinth } = config;

  // 1. Plinth / Dais ("постамент внутреннего устройства")
  const plinthGroup = new THREE.Group();
  plinthGroup.name = 'machinery_plinth';

  if (plinth === 'octagonal_stepped_dais') {
    const step1 = new THREE.Mesh(
      new THREE.CylinderGeometry(2.1 * machineryScale, 2.3 * machineryScale, 0.22, 8),
      stoneMat
    );
    step1.position.y = 0.11;
    plinthGroup.add(step1);

    const step2 = new THREE.Mesh(
      new THREE.CylinderGeometry(1.6 * machineryScale, 1.8 * machineryScale, 0.22, 8),
      stoneMat
    );
    step2.position.y = 0.33;
    plinthGroup.add(step2);

    const goldRim = new THREE.Mesh(
      new THREE.TorusGeometry(1.62 * machineryScale, 0.035, 8, 24),
      trimMat
    );
    goldRim.rotation.x = Math.PI * 0.5;
    goldRim.position.y = 0.44;
    plinthGroup.add(goldRim);
  } else if (plinth === 'hexagonal_runic_pedestal') {
    const hexBase = new THREE.Mesh(
      new THREE.CylinderGeometry(1.8 * machineryScale, 2.0 * machineryScale, 0.42, 6),
      stoneMat
    );
    hexBase.position.y = 0.21;
    plinthGroup.add(hexBase);

    const hexRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.75 * machineryScale, 0.04, 6, 24),
      trimMat
    );
    hexRing.rotation.x = Math.PI * 0.5;
    hexRing.position.y = 0.42;
    plinthGroup.add(hexRing);
  } else if (plinth === 'floating_magnetic_slab') {
    const basePylon = new THREE.Mesh(
      new THREE.CylinderGeometry(0.7 * machineryScale, 0.9 * machineryScale, 0.3, 16),
      stoneMat
    );
    basePylon.position.y = 0.15;
    plinthGroup.add(basePylon);

    const slab = new THREE.Mesh(
      new THREE.CylinderGeometry(1.7 * machineryScale, 1.7 * machineryScale, 0.16, 24),
      trimMat
    );
    slab.position.y = 0.42;
    plinthGroup.add(slab);
  } else {
    // Circular / Tiered dais default
    const circBase = new THREE.Mesh(
      new THREE.CylinderGeometry(1.8 * machineryScale, 2.1 * machineryScale, 0.4, 32),
      stoneMat
    );
    circBase.position.y = 0.2;
    plinthGroup.add(circBase);

    const lumRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.75 * machineryScale, 0.035, 10, 36),
      luminaireMat
    );
    lumRing.rotation.x = Math.PI * 0.5;
    lumRing.position.y = 0.4;
    plinthGroup.add(lumRing);
  }
  group.add(plinthGroup);

  // 2. Specific Kinetic Machinery Mechanism ("кинетический механизм внутреннего устройства")
  if (machinery === 'armillary_gyroscope') {
    const gyroGroup = new THREE.Group();
    gyroGroup.name = 'kinetic_gyro_assembly';
    gyroGroup.position.set(0, 2.2 * machineryScale, 0);

    const outerRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.4 * machineryScale, 0.05, 12, 48),
      trimMat
    );
    outerRing.name = 'gyro_outer_ring';
    gyroGroup.add(outerRing);

    const midRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.1 * machineryScale, 0.04, 12, 40),
      trimMat
    );
    midRing.name = 'gyro_mid_ring';
    midRing.rotation.x = Math.PI * 0.35;
    gyroGroup.add(midRing);

    const innerRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.8 * machineryScale, 0.035, 10, 32),
      trimMat
    );
    innerRing.name = 'gyro_inner_ring';
    innerRing.rotation.y = Math.PI * 0.25;
    gyroGroup.add(innerRing);

    const coreSphere = new THREE.Mesh(
      new THREE.SphereGeometry(0.38 * machineryScale, 20, 16),
      new THREE.MeshStandardMaterial({
        color: plasmaHex,
        emissive: accentHex,
        emissiveIntensity: 0.8,
        roughness: 0.1,
        metalness: 0.9,
      })
    );
    coreSphere.name = 'gyro_plasma_core';
    gyroGroup.add(coreSphere);
    group.add(gyroGroup);
  } else if (machinery === 'tesseract_hypercube') {
    const cubeGroup = new THREE.Group();
    cubeGroup.name = 'kinetic_hypercube_assembly';
    cubeGroup.position.set(0, 2.2 * machineryScale, 0);

    const outerBox = new THREE.Mesh(
      new THREE.BoxGeometry(1.5 * machineryScale, 1.5 * machineryScale, 1.5 * machineryScale),
      new THREE.MeshStandardMaterial({
        color: '#080c14',
        emissive: plasmaHex,
        emissiveIntensity: 0.3,
        roughness: 0.1,
        metalness: 0.9,
        wireframe: true,
      })
    );
    outerBox.name = 'hypercube_outer';
    cubeGroup.add(outerBox);

    const innerCore = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.7 * machineryScale, 0),
      new THREE.MeshStandardMaterial({
        color: accentHex,
        emissive: rimHex,
        emissiveIntensity: 0.7,
        roughness: 0.15,
        metalness: 0.85,
      })
    );
    innerCore.name = 'hypercube_inner';
    cubeGroup.add(innerCore);
    group.add(cubeGroup);
  } else if (machinery === 'crystal_resonance_spire') {
    const spireGroup = new THREE.Group();
    spireGroup.name = 'kinetic_spire_assembly';
    spireGroup.position.set(0, 0.45, 0);

    const mainCrystal = new THREE.Mesh(
      new THREE.ConeGeometry(0.55 * machineryScale, 2.8 * machineryScale, 6),
      new THREE.MeshStandardMaterial({
        color: plasmaHex,
        emissive: accentHex,
        emissiveIntensity: 0.5,
        roughness: 0.1,
        metalness: 0.8,
        transparent: true,
        opacity: 0.9,
      })
    );
    mainCrystal.position.y = 1.4 * machineryScale;
    spireGroup.add(mainCrystal);

    const satGroup = new THREE.Group();
    satGroup.name = 'crystal_satellites';
    satGroup.position.set(0, 1.8 * machineryScale, 0);

    for (let i = 0; i < 5; i++) {
      const angle = (i / 5) * Math.PI * 2;
      const dist = 1.35 * machineryScale;
      const shard = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.19 * machineryScale, 0),
        trimMat
      );
      shard.position.set(Math.cos(angle) * dist, 0, Math.sin(angle) * dist);
      satGroup.add(shard);
    }
    spireGroup.add(satGroup);
    group.add(spireGroup);
  } else if (machinery === 'tokamak_quantum_reactor') {
    const tokamakGroup = new THREE.Group();
    tokamakGroup.name = 'kinetic_tokamak_assembly';
    tokamakGroup.position.set(0, 1.9 * machineryScale, 0);

    const torusMesh = new THREE.Mesh(
      new THREE.TorusGeometry(1.25 * machineryScale, 0.28 * machineryScale, 14, 40),
      new THREE.MeshStandardMaterial({
        color: '#0e1424',
        emissive: plasmaHex,
        emissiveIntensity: 0.45,
        roughness: 0.2,
        metalness: 0.85,
      })
    );
    torusMesh.rotation.x = Math.PI * 0.5;
    tokamakGroup.add(torusMesh);

    const coilRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.35 * machineryScale, 0.05, 10, 36),
      trimMat
    );
    coilRing.name = 'tokamak_coil';
    coilRing.rotation.x = Math.PI * 0.5;
    tokamakGroup.add(coilRing);

    const centralSingularity = new THREE.Mesh(
      new THREE.SphereGeometry(0.42 * machineryScale, 18, 14),
      new THREE.MeshBasicMaterial({ color: accentHex })
    );
    centralSingularity.name = 'tokamak_singularity';
    tokamakGroup.add(centralSingularity);
    group.add(tokamakGroup);
  } else if (machinery === 'astronomical_tellurion') {
    const tellurionGroup = new THREE.Group();
    tellurionGroup.name = 'kinetic_tellurion_assembly';
    tellurionGroup.position.set(0, 1.9 * machineryScale, 0);

    const dialRing = new THREE.Mesh(
      new THREE.RingGeometry(0.85 * machineryScale, 1.4 * machineryScale, 36),
      trimMat
    );
    dialRing.rotation.x = -Math.PI * 0.5;
    tellurionGroup.add(dialRing);

    const sunOrb = new THREE.Mesh(
      new THREE.SphereGeometry(0.38 * machineryScale, 16, 12),
      new THREE.MeshBasicMaterial({ color: '#ffe58f' })
    );
    tellurionGroup.add(sunOrb);

    const orbitGroup = new THREE.Group();
    orbitGroup.name = 'tellurion_orbit';
    const planetOrb = new THREE.Mesh(
      new THREE.SphereGeometry(0.18 * machineryScale, 14, 10),
      new THREE.MeshStandardMaterial({
        color: plasmaHex,
        emissive: accentHex,
        emissiveIntensity: 0.5,
      })
    );
    planetOrb.position.set(1.15 * machineryScale, 0, 0);
    orbitGroup.add(planetOrb);
    tellurionGroup.add(orbitGroup);
    group.add(tellurionGroup);
  } else if (machinery === 'gravitational_anomaly_cradle') {
    const gravGroup = new THREE.Group();
    gravGroup.name = 'kinetic_grav_assembly';
    gravGroup.position.set(0, 2.1 * machineryScale, 0);

    const ringA = new THREE.Mesh(
      new THREE.TorusGeometry(1.3 * machineryScale, 0.045, 12, 40),
      trimMat
    );
    ringA.name = 'grav_ring_a';
    gravGroup.add(ringA);

    const ringB = new THREE.Mesh(
      new THREE.TorusGeometry(1.05 * machineryScale, 0.04, 12, 36),
      trimMat
    );
    ringB.name = 'grav_ring_b';
    ringB.rotation.x = Math.PI * 0.5;
    gravGroup.add(ringB);

    const shardGroup = new THREE.Group();
    shardGroup.name = 'grav_shards';
    for (let i = 0; i < 4; i++) {
      const angle = (i / 4) * Math.PI * 2;
      const sh = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.22 * machineryScale, 0),
        new THREE.MeshStandardMaterial({
          color: plasmaHex,
          emissive: accentHex,
          emissiveIntensity: 0.6,
          metalness: 0.8,
        })
      );
      sh.position.set(Math.cos(angle) * 0.55 * machineryScale, 0, Math.sin(angle) * 0.55 * machineryScale);
      shardGroup.add(sh);
    }
    gravGroup.add(shardGroup);
    group.add(gravGroup);
  } else if (machinery === 'chrono_harmonic_matrix') {
    const chronoGroup = new THREE.Group();
    chronoGroup.name = 'kinetic_chrono_assembly';
    chronoGroup.position.set(0, 2.0 * machineryScale, 0);

    const pendRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.2 * machineryScale, 0.045, 10, 36),
      trimMat
    );
    pendRing.name = 'chrono_pend_ring';
    pendRing.rotation.x = Math.PI * 0.5;
    chronoGroup.add(pendRing);

    const bob = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12 * machineryScale, 0.3 * machineryScale, 1.2 * machineryScale, 8),
      new THREE.MeshStandardMaterial({
        color: accentHex,
        emissive: rimHex,
        emissiveIntensity: 0.45,
      })
    );
    bob.name = 'chrono_bob';
    chronoGroup.add(bob);
    group.add(chronoGroup);
  } else if (machinery === 'vortex_quantum_dynamo') {
    const vortexGroup = new THREE.Group();
    vortexGroup.name = 'kinetic_vortex_assembly';
    vortexGroup.position.set(0, 1.9 * machineryScale, 0);

    const spiralA = new THREE.Mesh(
      new THREE.TorusGeometry(1.1 * machineryScale, 0.06, 8, 32, Math.PI * 1.5),
      trimMat
    );
    spiralA.name = 'vortex_spiral_a';
    vortexGroup.add(spiralA);

    const spiralB = new THREE.Mesh(
      new THREE.TorusGeometry(0.75 * machineryScale, 0.05, 8, 32, Math.PI * 1.5),
      new THREE.MeshStandardMaterial({
        color: plasmaHex,
        emissive: accentHex,
        emissiveIntensity: 0.6,
      })
    );
    spiralB.name = 'vortex_spiral_b';
    spiralB.rotation.z = Math.PI;
    vortexGroup.add(spiralB);
    group.add(vortexGroup);
  } else if (machinery === 'astral_meridian_astrolabe') {
    const astrolabeGroup = new THREE.Group();
    astrolabeGroup.name = 'kinetic_astrolabe_assembly';
    astrolabeGroup.position.set(0, 2.1 * machineryScale, 0);

    const eqRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.35 * machineryScale, 0.04, 12, 48),
      trimMat
    );
    eqRing.name = 'astrolabe_eq_ring';
    eqRing.rotation.x = Math.PI * 0.5;
    astrolabeGroup.add(eqRing);

    const eclipticRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.2 * machineryScale, 0.035, 10, 40),
      trimMat
    );
    eclipticRing.name = 'astrolabe_ecliptic_ring';
    eclipticRing.rotation.x = Math.PI * 0.38;
    astrolabeGroup.add(eclipticRing);

    const pointer = new THREE.Mesh(
      new THREE.ConeGeometry(0.08 * machineryScale, 1.5 * machineryScale, 6),
      luminaireMat
    );
    pointer.name = 'astrolabe_pointer';
    pointer.position.y = 0.5 * machineryScale;
    astrolabeGroup.add(pointer);
    group.add(astrolabeGroup);
  } else if (machinery === 'quantum_lattice_weaver') {
    const latticeGroup = new THREE.Group();
    latticeGroup.name = 'kinetic_lattice_assembly';
    latticeGroup.position.set(0, 2.1 * machineryScale, 0);

    const icoWire = new THREE.Mesh(
      new THREE.IcosahedronGeometry(1.15 * machineryScale, 1),
      new THREE.MeshStandardMaterial({
        color: plasmaHex,
        emissive: accentHex,
        emissiveIntensity: 0.4,
        wireframe: true,
      })
    );
    icoWire.name = 'lattice_wire';
    latticeGroup.add(icoWire);

    const innerIco = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.55 * machineryScale, 0),
      new THREE.MeshStandardMaterial({
        color: accentHex,
        emissive: rimHex,
        emissiveIntensity: 0.7,
      })
    );
    innerIco.name = 'lattice_inner';
    latticeGroup.add(innerIco);
    group.add(latticeGroup);
  } else if (machinery === 'solenoid_flux_accelerator') {
    const solGroup = new THREE.Group();
    solGroup.name = 'kinetic_solenoid_assembly';
    solGroup.position.set(0, 1.9 * machineryScale, 0);

    const coilStack = new THREE.Group();
    coilStack.name = 'solenoid_coils';
    for (let c = 0; c < 5; c++) {
      const cRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.85 * machineryScale, 0.04, 10, 32),
        trimMat
      );
      cRing.rotation.x = Math.PI * 0.5;
      cRing.position.y = (c - 2) * 0.35 * machineryScale;
      coilStack.add(cRing);
    }
    solGroup.add(coilStack);

    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12 * machineryScale, 0.12 * machineryScale, 1.8 * machineryScale, 12),
      new THREE.MeshBasicMaterial({ color: plasmaHex })
    );
    beam.name = 'solenoid_beam';
    solGroup.add(beam);
    group.add(solGroup);
  } else {
    // Prismatic Light Altar default
    const altarGroup = new THREE.Group();
    altarGroup.name = 'kinetic_altar_assembly';
    altarGroup.position.set(0, 0.45, 0);

    const prism = new THREE.Mesh(
      new THREE.CylinderGeometry(0.35 * machineryScale, 0.8 * machineryScale, 1.8 * machineryScale, 8),
      new THREE.MeshStandardMaterial({
        color: accentHex,
        emissive: rimHex,
        emissiveIntensity: 0.5,
        roughness: 0.12,
        metalness: 0.88,
      })
    );
    prism.position.y = 0.9 * machineryScale;
    prism.name = 'altar_prism';
    altarGroup.add(prism);

    const haloRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.2 * machineryScale, 0.04, 12, 36),
      trimMat
    );
    haloRing.rotation.x = Math.PI * 0.5;
    haloRing.position.y = 1.3 * machineryScale;
    haloRing.name = 'altar_halo';
    altarGroup.add(haloRing);
    group.add(altarGroup);
  }

  return group;
}

/**
 * Builds themed open-vista sanctuary architecture (3 merged draw calls total: stone + trim + light shafts)
 * so every room feels monumental and grounded while keeping the 4-layer cosmic sky wide open.
 */
function buildRoomSanctuaryArchitecture(
  root: THREE.Group,
  config: ProceduralRoomConfig,
  theme: RoomVisualTheme,
  trimMat: THREE.Material
): void {
  const { width, depth, height } = config;
  const radius = Math.min(11.6, Math.max(9.2, Math.min(width, depth) * 0.56));
  const stoneParts: THREE.BufferGeometry[] = [];
  const trimParts: THREE.BufferGeometry[] = [];
  const shaftParts: THREE.BufferGeometry[] = [];

  // Stepped low Sanctuary Dais
  const dais = new THREE.CylinderGeometry(3.1, 3.45, 0.08, 36);
  dais.translate(0, 0.04, 0);
  stoneParts.push(dais);

  const daisRing = new THREE.TorusGeometry(3.12, 0.025, 8, 40);
  daisRing.rotateX(Math.PI * 0.5);
  daisRing.translate(0, 0.08, 0);
  trimParts.push(daisRing);

  const colCount =
    theme.enclosureArchetype === 'obsidian_gallery'
      ? 8
      : theme.enclosureArchetype === 'observatory_dome'
      ? 6
      : 6;

  // Perimeter columns placed strictly between cardinal artwork/mirror/portal axes
  const pillarAngles: number[] = [];
  for (let i = 0; i < colCount; i++) {
    const a = (i / colCount) * Math.PI * 2 + Math.PI / colCount;
    // Skip angles too close to East/West artwork/mirror axes or South return portal
    if (Math.abs(Math.cos(a)) > 0.94 && Math.abs(Math.sin(a)) < 0.34) continue;
    pillarAngles.push(a);
  }

  for (const ang of pillarAngles) {
    const px = Math.sin(ang) * radius;
    const pz = -Math.cos(ang) * radius;

    if (theme.enclosureArchetype === 'obsidian_gallery') {
      const slab = new THREE.BoxGeometry(0.74, height * 0.96, 0.24);
      slab.rotateY(-ang);
      slab.translate(px, height * 0.48, pz);
      stoneParts.push(slab);

      const stripe = new THREE.BoxGeometry(0.06, height * 0.86, 0.28);
      stripe.rotateY(-ang);
      stripe.translate(px, height * 0.46, pz);
      trimParts.push(stripe);
    } else if (theme.enclosureArchetype === 'observatory_dome') {
      const pier = new THREE.CylinderGeometry(0.24, 0.34, height * 0.98, 12);
      pier.translate(px, height * 0.49, pz);
      stoneParts.push(pier);

      const collar = new THREE.TorusGeometry(0.32, 0.04, 8, 16);
      collar.rotateX(Math.PI * 0.5);
      collar.translate(px, height * 0.72, pz);
      trimParts.push(collar);
    } else if (theme.enclosureArchetype === 'harmonic_alcove') {
      const fin = new THREE.BoxGeometry(0.34, height * 0.92, 0.68);
      fin.rotateY(-ang);
      fin.translate(px, height * 0.46, pz);
      stoneParts.push(fin);

      const cap = new THREE.BoxGeometry(0.46, 0.14, 0.8);
      cap.rotateY(-ang);
      cap.translate(px, height * 0.92, pz);
      trimParts.push(cap);
    } else {
      // travertine_colonnade
      const plinth = new THREE.BoxGeometry(0.9, 0.45, 0.9);
      plinth.rotateY(-ang);
      plinth.translate(px, 0.225, pz);
      stoneParts.push(plinth);

      const col = new THREE.CylinderGeometry(0.28, 0.34, height * 0.92, 14);
      col.translate(px, height * 0.48, pz);
      stoneParts.push(col);

      const abacus = new THREE.BoxGeometry(0.88, 0.18, 0.88);
      abacus.rotateY(-ang);
      abacus.translate(px, height * 0.95, pz);
      trimParts.push(abacus);
    }
  }

  // Open Celestial Cornice Oculus overhead (frames the room's unique JWST Nebula!)
  const cornice = new THREE.TorusGeometry(radius, 0.18, 8, 48);
  cornice.rotateX(Math.PI * 0.5);
  cornice.translate(0, height * 0.98, 0);
  stoneParts.push(cornice);

  const innerCornice = new THREE.TorusGeometry(radius - 0.2, 0.036, 8, 48);
  innerCornice.rotateX(Math.PI * 0.5);
  innerCornice.translate(0, height * 0.95, 0);
  trimParts.push(innerCornice);

  if (theme.enclosureArchetype === 'observatory_dome') {
    const meridian = new THREE.TorusGeometry(radius, 0.11, 8, 48, Math.PI);
    meridian.rotateY(Math.PI * 0.25);
    meridian.translate(0, 0.5, 0);
    stoneParts.push(meridian);
  }

  // Soft vertical atmospheric light shafts over artwork & mirror wings
  for (const sx of [-5.8, 0, 5.8]) {
    const p = new THREE.PlaneGeometry(2.6, height * 1.15);
    p.translate(sx, height * 0.57, sx === 0 ? -3.2 : 0);
    shaftParts.push(p);
  }

  const stoneMat = new THREE.MeshStandardMaterial({
    color: theme.stoneHex,
    roughness: theme.enclosureArchetype === 'obsidian_gallery' ? 0.2 : 0.48,
    metalness: theme.enclosureArchetype === 'obsidian_gallery' ? 0.82 : 0.46,
  });

  const stoneMesh = new THREE.Mesh(mergeArtGeometries(stoneParts), stoneMat);
  stoneMesh.name = 'room_sanctuary_enclosure';
  root.add(stoneMesh);

  const trimMesh = new THREE.Mesh(mergeArtGeometries(trimParts), trimMat);
  trimMesh.name = 'room_sanctuary_trim';
  root.add(trimMesh);

  const shaftsMesh = new THREE.Mesh(
    mergeArtGeometries(shaftParts),
    new THREE.MeshBasicMaterial({
      color: theme.lightShaftHex,
      map: getSharedLightShaftTexture(),
      transparent: true,
      opacity: theme.lightShaftOpacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  shaftsMesh.name = 'room_light_shafts';
  root.add(shaftsMesh);
}

/**
 * Builds the complete procedural room architecture for any roomId.
 * Guarantees zero duplicates across 1149 rooms.
 */
export function buildProceduralRoom(opts: {
  roomId: string;
  root: THREE.Group;
  scene: THREE.Scene;
  state: HubPlayerState;
  manifest: RoomV1Manifest;
  palette: string[];
  tone: 'warm' | 'cool';
  walkableMeshes: THREE.Object3D[];
  registerTarget: (mesh: THREE.Object3D, target: SpatialInteractiveTarget) => void;
  mountGeneration: number;
}): { config: ProceduralRoomConfig; update: (dt: number) => void } {
  const {
    roomId,
    root,
    state,
    manifest,
    palette,
    tone,
    walkableMeshes,
    registerTarget,
    mountGeneration,
  } = opts;

  const config = deriveProceduralRoomConfig(roomId, palette, tone);
  const { width, depth, height, accentHex, plasmaHex, rimHex } = config;
  const theme = resolveRoomVisualTheme(roomId, palette, tone);
  const effectiveAccent = theme.trimHex || accentHex;
  const halfW = width * 0.5;
  const halfD = depth * 0.5;

  // 1. Primary Rim Material
  const trimMat = new THREE.MeshStandardMaterial({
    color: effectiveAccent,
    roughness: 0.2,
    metalness: 0.85,
    emissive: rimHex,
    emissiveIntensity: 0.28,
  });

  const stoneMat = new THREE.MeshStandardMaterial({
    color: theme.stoneHex,
    roughness: 0.42,
    metalness: 0.58,
  });

  const luminaireMat = new THREE.MeshBasicMaterial({
    color: plasmaHex,
  });

  // 2. Invisible Walkable Floor Plane
  const invisibleFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(60, 60),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  invisibleFloor.rotation.x = -Math.PI * 0.5;
  invisibleFloor.position.y = 0;
  root.add(invisibleFloor);
  walkableMeshes.push(invisibleFloor);

  // Feathered Star-Glass Sanctuary floor disk guiding toward Artwork (-90 deg), Mirror (+90 deg), and Portals
  const roomFloorTex = createStarGlassObservatoryTexture(
    effectiveAccent,
    plasmaHex,
    [-Math.PI * 0.5, Math.PI * 0.5, -Math.PI * 0.24, 0, Math.PI * 0.24, Math.PI]
  );
  const roomSanctuaryFloor = new THREE.Mesh(
    new THREE.CircleGeometry(11.6, 64),
    new THREE.MeshBasicMaterial({
      map: roomFloorTex,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  roomSanctuaryFloor.rotation.x = -Math.PI * 0.5;
  roomSanctuaryFloor.position.set(0, 0.012, 0);
  roomSanctuaryFloor.name = 'room_sanctuary_observatory_floor';
  root.add(roomSanctuaryFloor);

  // Subtle floating stardust constellation guide circle under player's feet
  const cosmicGuideRing = new THREE.Mesh(
    new THREE.RingGeometry(1.6, 1.64, 48),
    new THREE.MeshBasicMaterial({
      color: effectiveAccent,
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  cosmicGuideRing.rotation.x = -Math.PI * 0.5;
  cosmicGuideRing.position.y = 0.018;
  root.add(cosmicGuideRing);

  // 2.5 Themed Open-Vista Sanctuary Architecture (3 merged static draw calls)
  buildRoomSanctuaryArchitecture(root, config, theme, trimMat);

  // 2.8 Unique Kinetic Cosmological Centerpiece (`buildCentralMachinery`)
  const machineryGroup = buildCentralMachinery(
    config,
    stoneMat,
    trimMat,
    luminaireMat
  );
  machineryGroup.position.set(0, 0, theme.machineryOffsetZ);
  machineryGroup.scale.setScalar(0.68);
  root.add(machineryGroup);

  // 3. Audio-Reactive Bubbles & Soft Particles floating in the open celestial cosmos
  buildAudioReactiveBubblesAndParticles({
    root,
    radiusX: 7.5,
    radiusZ: 7.5,
    minY: 0.8,
    maxY: 3.8,
    bubbleCount: 8,
    particleCount: 160,
  });

  // 10. Uncropped Aspect-Ratio-Preserved Physical Artwork Installation
  if (manifest.artwork) {
    const artInstallation = buildPhysicalArtInstallation({
      title: manifest.artwork.title,
      symbol: manifest.identity.symbol,
      subtitle: manifest.artwork.sector ?? manifest.identity.dimension,
      imageUrl: manifest.artwork.imageUrl,
      accentHex: effectiveAccent,
      secondaryHex: plasmaHex,
      stoneHex: theme.stoneHex,
      archetype: theme.artArchetype,
      maxWidth: 3.6,
      maxHeight: 2.7,
      centerY: 2.45,
      mountGeneration,
      getCurrentGeneration: () => opts.mountGeneration,
    });
    const safeArtOffset = Math.min(halfW - 1.2, 7.2);
    artInstallation.position.set(-safeArtOffset, 0, 0);
    artInstallation.rotation.y = Math.PI * 0.5;
    root.add(artInstallation);

    registerTarget(artInstallation, {
      id: `ROOM_ART_${manifest.id}`,
      kind: 'artwork',
      roomId: manifest.id,
      title: manifest.artwork.title,
      titleRu: manifest.artwork.title,
      subtitle: 'Inspect Artwork, Track & Essay',
      subtitleRu: 'Открыть картину, трек и эссе',
    });
  }

  // 11. Floating Round Celestial Stargate Portals A, B, C + Rabbit Hole (RH)
  const portalPlacements: Record<'A' | 'B' | 'C' | 'RH', { x: number; z: number; rotY: number }> = {
    A: { x: -7.5, z: -8.2, rotY: Math.PI * 0.22 },
    B: { x: 0, z: -9.8, rotY: 0 },
    C: { x: 7.5, z: -8.2, rotY: -Math.PI * 0.22 },
    RH: { x: 0, z: 9.8, rotY: Math.PI },
  };

  const roomTetherPositions: Array<{ x: number; z: number }> = [];
  const hiddenPortalGates: Array<{ group: THREE.Object3D; reqKey: string }> = [];

  manifest.doors.forEach((door, doorIdx) => {
    let hiddenReqKey: string | null = null;
    let isVisibleNow = true;
    if (door.visibility === 'hidden') {
      if (!door.requirement) return;
      hiddenReqKey = `${manifest.id}:${door.requirement.type}:${door.requirement.target}`;
      isVisibleNow = state.discoveries.includes(hiddenReqKey);
    }

    const destNode = getWorldNodes().find((n: WorldGraphNode) => n.id === door.destination);
    const destManifest = getRoomV1Manifest(door.destination);
    const isPlanned = destNode?.status === 'planned';
    const pose = portalPlacements[door.id] ?? portalPlacements.C;
    const isRH = door.id === 'RH';
    if (isVisibleNow) {
      roomTetherPositions.push({ x: pose.x, z: pose.z });
    }

    const destTitle = destManifest?.identity.name || door.label || door.destination;
    const destDim = destManifest?.identity.dimension || destNode?.dimension || manifest.identity.dimension;
    const targetId = `ROOM_DOOR_${door.id}`;

    const roundPortal = buildRoundPortalNode({
      x: pose.x,
      y: 2.1,
      z: pose.z,
      rotY: pose.rotY,
      targetId,
      node: destNode ?? ({
        id: door.destination,
        symbol: door.symbol || door.id,
        title: destTitle,
        titleRu: destTitle,
        dimension: destDim,
        dimensionRu: destDim,
      } as unknown as WorldGraphNode),
      visited: state.visitedRooms.includes(door.destination),
      accentHex: isRH ? '#f0d27a' : effectiveAccent,
      plasmaHex: plasmaHex,
      phaseSeed: doorIdx * 1.618,
    });

    roundPortal.visible = isVisibleNow;
    if (hiddenReqKey) {
      hiddenPortalGates.push({ group: roundPortal, reqKey: hiddenReqKey });
    }

    root.add(roundPortal);
    registerTarget(roundPortal, {
      id: targetId,
      kind: 'room-door',
      doorId: door.id,
      roomId: door.destination,
      status: isPlanned ? 'planned' : 'ready',
      title: `${door.symbol || door.id} · ${destTitle}`,
      titleRu: `${door.symbol || door.id} · ${destTitle}`,
      subtitle: `${destDim} · Portal`,
      subtitleRu: `${destDim} · Портал`,
    });
  });

  // 12. Real Interactive Quest Objects (`busyboard_XX` Astrolabe & `monolith_XX` Stele)
  const roomInteractiveObjects = manifest.objects.filter((o) => !o.onlyInMirror);
  roomInteractiveObjects.forEach((objDef, objIdx) => {
    const sideSign = objIdx % 2 === 0 ? -1 : 1;
    const ox = sideSign * 3.8;
    const oz = -3.4 - Math.floor(objIdx / 2) * 1.8;
    const isAstrolabe =
      objDef.id.includes('busyboard') || objIdx === 0;

    const objGroup = new THREE.Group();
    objGroup.name = isAstrolabe
      ? 'busyboard_astrolabe_assembly'
      : `room_monolith_${objDef.id}`;
    objGroup.position.set(ox, 0, oz);
    objGroup.rotation.y = sideSign * -0.42;

    const ped = new THREE.Mesh(
      new THREE.CylinderGeometry(0.46, 0.58, 0.96, 12),
      stoneMat
    );
    ped.position.y = 0.48;
    objGroup.add(ped);

    if (isAstrolabe) {
      const r1 = new THREE.Mesh(
        new THREE.TorusGeometry(0.46, 0.024, 10, 32),
        trimMat
      );
      r1.name = 'busyboard_astrolabe_ring1';
      r1.position.y = 1.48;
      objGroup.add(r1);

      const r2 = new THREE.Mesh(
        new THREE.TorusGeometry(0.34, 0.02, 10, 28),
        trimMat
      );
      r2.name = 'busyboard_astrolabe_ring2';
      r2.position.y = 1.48;
      r2.rotation.x = Math.PI * 0.35;
      objGroup.add(r2);

      const r3 = new THREE.Mesh(
        new THREE.TorusGeometry(0.22, 0.018, 8, 24),
        trimMat
      );
      r3.name = 'busyboard_astrolabe_ring3';
      r3.position.y = 1.48;
      r3.rotation.y = Math.PI * 0.35;
      objGroup.add(r3);

      const core = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.14, 0),
        new THREE.MeshStandardMaterial({
          color: '#ffffff',
          emissive: effectiveAccent,
          emissiveIntensity: 0.95,
          roughness: 0.1,
          metalness: 0.4,
        })
      );
      core.name = 'busyboard_plasma_core';
      core.position.y = 1.48;
      objGroup.add(core);
    } else {
      const steleBody = new THREE.Mesh(
        new THREE.BoxGeometry(0.42, 1.05, 0.16),
        stoneMat
      );
      steleBody.position.y = 1.48;
      objGroup.add(steleBody);

      const shard = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.18, 0),
        new THREE.MeshStandardMaterial({
          color: plasmaHex,
          emissive: plasmaHex,
          emissiveIntensity: 0.85,
          roughness: 0.15,
          metalness: 0.85,
        })
      );
      shard.name = 'monolith_shard_orbit';
      shard.position.y = 2.25;
      objGroup.add(shard);
    }

    const objCompleted =
      state.completedRooms.includes(manifest.id) ||
      state.discoveries.includes(`${manifest.id}:interact:${objDef.id}`);

    const plaqueTex = createSignageTexture(
      isAstrolabe ? '✦' : '◈',
      objDef.title || (isAstrolabe ? 'Harmonic Astrolabe' : 'Resonance Stele'),
      manifest.quest.objective,
      objCompleted ? 'ATTUNED' : 'QUEST OBJECT',
      effectiveAccent,
      objCompleted ? '#66cc99' : '#f0d27a'
    );
    const plaque = new THREE.Mesh(
      new THREE.PlaneGeometry(1.18, 0.56),
      new THREE.MeshBasicMaterial({ map: plaqueTex })
    );
    plaque.rotation.x = -Math.PI * 0.18;
    plaque.position.set(0, 0.62, 0.56);
    objGroup.add(plaque);

    root.add(objGroup);
    registerTarget(objGroup, {
      id: `ROOM_OBJECT_${objDef.id}`,
      kind: 'room-object',
      objectId: objDef.id,
      title: objDef.title || objDef.id,
      titleRu: objDef.title || objDef.id,
      subtitle: objCompleted ? 'Attuned · Quest Object' : manifest.quest.objective,
      subtitleRu: objCompleted
        ? 'Настроено · Объект квеста'
        : manifest.quest.objectiveRu || manifest.quest.objective,
    });
  });

  // 13. Floating Transformational Mirror (Curvilinear Arched Frame)
  const mirrorGroup = new THREE.Group();
  mirrorGroup.name = 'room_transformational_mirror';
  const safeMirrorOffset = Math.min(halfW - 1.2, 7.2);
  mirrorGroup.position.set(safeMirrorOffset, 0, 0);
  mirrorGroup.rotation.y = -Math.PI * 0.5;

  const mirrorRadius = 1.75;
  const mSurround = new THREE.Mesh(
    new THREE.CylinderGeometry(mirrorRadius, mirrorRadius * 1.02, 0.16, 36),
    trimMat
  );
  mSurround.rotation.x = Math.PI * 0.5;
  mSurround.position.set(0, 2.5, 0.08);
  mirrorGroup.add(mSurround);

  const mFrameRing = new THREE.Mesh(
    new THREE.TorusGeometry(mirrorRadius, 0.08, 16, 48),
    trimMat
  );
  mFrameRing.position.set(0, 2.5, 0.16);
  mirrorGroup.add(mFrameRing);

  // Ethereal Smoky Obsidian Reflective Surface
  const glass = new THREE.Mesh(
    new THREE.CircleGeometry(mirrorRadius * 0.94, 36),
    new THREE.MeshStandardMaterial({
      color: '#0e1c2e',
      roughness: 0.06,
      metalness: 0.94,
      transparent: true,
      opacity: 0.88,
    })
  );
  glass.position.set(0, 2.5, 0.18);
  mirrorGroup.add(glass);

  const mPlaqueTex = createSignageTexture(
    'MIRROR',
    manifest.mirror.characterState,
    `Identity: ${state.identityChoices[manifest.id]?.toUpperCase() ?? 'UNDECIDED'}`,
    'ACCEPT · REJECT · BACK',
    '#7cc6f2',
    '#f0d27a'
  );
  const mPlaque = new THREE.Mesh(
    new THREE.PlaneGeometry(2.4, 0.78),
    new THREE.MeshBasicMaterial({ map: mPlaqueTex, side: THREE.DoubleSide })
  );
  mPlaque.rotation.x = -Math.PI * 0.16;
  mPlaque.position.set(0, 0.72, 1.05);
  mirrorGroup.add(mPlaque);

  const choices: Array<{
    choice: 'accept' | 'reject' | 'back';
    label: string;
    x: number;
    color: string;
  }> = [
    { choice: 'accept', label: 'ACCEPT (▲)', x: -1.05, color: '#66cc99' },
    { choice: 'reject', label: 'REJECT (▼)', x: 0, color: '#ff6b6b' },
    { choice: 'back', label: 'STEP BACK (◈)', x: 1.05, color: '#888888' },
  ];

  choices.forEach((c) => {
    const btnMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.36, 0.12, 8),
      new THREE.MeshStandardMaterial({
        color: c.color,
        roughness: 0.18,
        metalness: 0.84,
        emissive: c.color,
        emissiveIntensity: 0.44,
      })
    );
    btnMesh.rotation.x = Math.PI * 0.34;
    btnMesh.position.set(c.x, 0.62, 0.85);
    mirrorGroup.add(btnMesh);

    registerTarget(btnMesh, {
      id: `MIRROR_${c.choice}_${manifest.id}`,
      kind: 'room-mirror',
      mirrorChoice: c.choice,
      title: c.label,
      titleRu: c.label,
      subtitle: manifest.mirror.characterState,
      subtitleRu: manifest.mirror.characterState,
    });
  });

  // Ghost Objects that exist ONLY inside the Mirror Reflection
  manifest.objects
    .filter((o) => o.onlyInMirror)
    .forEach((ghostObj) => {
      const ghostMesh = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.48, 0),
        new THREE.MeshStandardMaterial({
          color: '#9be2ff',
          roughness: 0.15,
          metalness: 0.9,
          emissive: '#2c7da0',
          emissiveIntensity: 0.85,
        })
      );
      ghostMesh.position.set(0, 2.35, 0.25);
      mirrorGroup.add(ghostMesh);

      registerTarget(ghostMesh, {
        id: `GHOST_${ghostObj.id}`,
        kind: 'room-object',
        objectId: ghostObj.id,
        title: `${ghostObj.title || ghostObj.id} [MIRROR ANOMALY]`,
        titleRu: `${ghostObj.title || ghostObj.id} [MIRROR ANOMALY]`,
        subtitle: 'Interact with Reflection to Unlock Rabbit Hole (Door RH)',
        subtitleRu: 'Interact with Reflection to Unlock Rabbit Hole (Door RH)',
      });
    });

  root.add(mirrorGroup);

  // 14. Return to Sector Corridor Floating Stargate Portal on South Wall (Zero rectangular doors!)
  roomTetherPositions.push({ x: 0, z: halfD - 0.2 });
  const returnTargetId = `ROOM_SOUTH_EXIT_${manifest.id}`;
  const returnGroup = buildRoundPortalNode({
    x: 0,
    y: 2.2,
    z: halfD - 0.2,
    rotY: Math.PI,
    targetId: returnTargetId,
    node: {
      id: 'CORRIDOR',
      symbol: '↺',
      title: `SECTOR ROOM ${state.segmentIndex}`,
      titleRu: `SECTOR ROOM ${state.segmentIndex}`,
      dimension: 'SECTOR HUB',
      dimensionRu: 'SECTOR HUB',
      branch: state.branch,
      segment: state.segmentIndex,
      status: 'ready',
    } as unknown as WorldGraphNode,
    visited: false,
    accentHex: '#4ea8de',
    plasmaHex,
    phaseSeed: 8.8,
  });
  root.add(returnGroup);
  registerTarget(returnGroup, {
    id: returnTargetId,
    kind: 'room-door',
    roomId: 'CORRIDOR',
    title: `↺ RETURN TO SECTOR ROOM ${state.segmentIndex}`,
    titleRu: `↺ RETURN TO SECTOR ROOM ${state.segmentIndex}`,
    subtitle: 'Leave Room & Stop Track',
    subtitleRu: 'Leave Room & Stop Track',
  });

  buildPortalFloorTetherHalos(root, roomTetherPositions, accentHex, 0.26);

  // Animated update loop for central machinery (gentle, tranquil, comfortable rotation)
  let animTime = 0;
  const update = (dt: number) => {
    animTime += dt;
    if (hiddenPortalGates.length > 0) {
      const liveDiscoveries = hubPlayerState.getState().discoveries;
      for (const gate of hiddenPortalGates) {
        const shouldReveal = liveDiscoveries.includes(gate.reqKey);
        if (gate.group.visible !== shouldReveal) {
          gate.group.visible = shouldReveal;
        }
      }
    }
    const centralMachineryGroup = root.getObjectByName('room_central_machinery');
    if (centralMachineryGroup) {
      const gyroAssembly = centralMachineryGroup.getObjectByName('kinetic_gyro_assembly');
      if (gyroAssembly) {
        const outer = gyroAssembly.getObjectByName('gyro_outer_ring');
        const mid = gyroAssembly.getObjectByName('gyro_mid_ring');
        const inner = gyroAssembly.getObjectByName('gyro_inner_ring');
        if (outer) outer.rotation.z += 0.04 * dt;
        if (mid) mid.rotation.y += 0.06 * dt;
        if (inner) inner.rotation.x += 0.08 * dt;
      }

      const hypercube = centralMachineryGroup.getObjectByName('kinetic_hypercube_assembly');
      if (hypercube) {
        hypercube.rotation.y += 0.05 * dt;
        hypercube.rotation.x = Math.sin(animTime * 0.25) * 0.08;
      }

      const spire = centralMachineryGroup.getObjectByName('kinetic_spire_assembly');
      if (spire) {
        const sats = spire.getObjectByName('crystal_satellites');
        if (sats) {
          sats.rotation.y += 0.06 * dt;
          sats.position.y = (1.8 + Math.sin(animTime * 0.35) * 0.06) * config.machineryScale;
        }
      }

      const tokamak = centralMachineryGroup.getObjectByName('kinetic_tokamak_assembly');
      if (tokamak) {
        const coil = tokamak.getObjectByName('tokamak_coil');
        if (coil) coil.rotation.z += 0.08 * dt;
      }

      const tellurion = centralMachineryGroup.getObjectByName('kinetic_tellurion_assembly');
      if (tellurion) {
        const orbit = tellurion.getObjectByName('tellurion_orbit');
        if (orbit) orbit.rotation.y += 0.05 * dt;
      }

      const grav = centralMachineryGroup.getObjectByName('kinetic_grav_assembly');
      if (grav) {
        const ringA = grav.getObjectByName('grav_ring_a');
        const ringB = grav.getObjectByName('grav_ring_b');
        const shards = grav.getObjectByName('grav_shards');
        if (ringA) ringA.rotation.z += 0.04 * dt;
        if (ringB) ringB.rotation.y += 0.05 * dt;
        if (shards) {
          shards.rotation.y += 0.03 * dt;
          shards.position.y = Math.sin(animTime * 0.4) * 0.08 * config.machineryScale;
        }
      }

      const chrono = centralMachineryGroup.getObjectByName('kinetic_chrono_assembly');
      if (chrono) {
        const pend = chrono.getObjectByName('chrono_pend_ring');
        const bob = chrono.getObjectByName('chrono_bob');
        if (pend) pend.rotation.z = Math.sin(animTime * 0.6) * 0.12;
        if (bob) bob.rotation.y += 0.05 * dt;
      }

      const vortex = centralMachineryGroup.getObjectByName('kinetic_vortex_assembly');
      if (vortex) {
        const spA = vortex.getObjectByName('vortex_spiral_a');
        const spB = vortex.getObjectByName('vortex_spiral_b');
        if (spA) spA.rotation.y += 0.07 * dt;
        if (spB) spB.rotation.y -= 0.09 * dt;
      }

      const astrolabe = centralMachineryGroup.getObjectByName('kinetic_astrolabe_assembly');
      if (astrolabe) {
        const eq = astrolabe.getObjectByName('astrolabe_eq_ring');
        const ecl = astrolabe.getObjectByName('astrolabe_ecliptic_ring');
        if (eq) eq.rotation.z += 0.03 * dt;
        if (ecl) ecl.rotation.y += 0.05 * dt;
      }

      const lattice = centralMachineryGroup.getObjectByName('kinetic_lattice_assembly');
      if (lattice) {
        const wire = lattice.getObjectByName('lattice_wire');
        const inner = lattice.getObjectByName('lattice_inner');
        if (wire) wire.rotation.y += 0.04 * dt;
        if (inner) inner.rotation.x -= 0.06 * dt;
      }

      const sol = centralMachineryGroup.getObjectByName('kinetic_solenoid_assembly');
      if (sol) {
        const beam = sol.getObjectByName('solenoid_beam');
        if (beam) beam.rotation.y += 0.12 * dt;
      }

      const altar = centralMachineryGroup.getObjectByName('kinetic_altar_assembly');
      if (altar) {
        const prism = altar.getObjectByName('altar_prism');
        const halo = altar.getObjectByName('altar_halo');
        if (prism) prism.rotation.y += 0.04 * dt;
        if (halo) halo.rotation.z -= 0.05 * dt;
      }
    }

    // Animate interactive kinetic objects across the room
    root.traverse((child) => {
      if (child.name === 'busyboard_astrolabe_assembly') {
        const r1 = child.getObjectByName('busyboard_astrolabe_ring1');
        const r2 = child.getObjectByName('busyboard_astrolabe_ring2');
        const r3 = child.getObjectByName('busyboard_astrolabe_ring3');
        const core = child.getObjectByName('busyboard_plasma_core');
        if (r1) r1.rotation.z += 0.22 * dt;
        if (r2) r2.rotation.y += 0.32 * dt;
        if (r3) r3.rotation.x += 0.26 * dt;
        if (core) {
          core.rotation.y += 0.45 * dt;
          core.position.y = 1.48 + Math.sin(animTime * 1.5) * 0.03;
        }
      } else if (child.name === 'monolith_shard_orbit') {
        child.rotation.y += 0.4 * dt;
        child.position.y = 2.25 + Math.sin(animTime * 1.3) * 0.04;
      }
    });
  };

  return { config, update };
}
