/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';

interface StarNode {
  azDeg: number;
  elDeg: number;
  mag: number; // 1.0 (anchor brightest) .. 0.45 (faint guide star)
  tint?: string;
}

interface ConstellationSpec {
  id: string;
  colorHex: string;
  stars: StarNode[];
  /** Index pairs into `stars` array defining the ritual sigil lines */
  edges: ReadonlyArray<readonly [number, number]>;
}

/**
 * Curated Astronomical Ritual Constellations framing the Threshold Starting Sanctuary.
 * Placed on a celestial vault (radius = 27m) so they sit visually behind floating portals (11-14m)
 * and in front of the distant NASA/Webb L0/L1 sky (64-72m), giving layered spatial parallax.
 */
const THRESHOLD_CONSTELLATIONS: ConstellationSpec[] = [
  // 1. NW Sky (-38 deg): Constellation of Ascent / Embody (Crowns Sector I)
  {
    id: 'constellation_ascent',
    colorHex: '#f0cf7b',
    stars: [
      { azDeg: -38, elDeg: 40, mag: 1.0, tint: '#fff6d6' }, // 0: Apex star
      { azDeg: -45, elDeg: 29, mag: 0.78 }, // 1: Left shoulder
      { azDeg: -31, elDeg: 29, mag: 0.78 }, // 2: Right shoulder
      { azDeg: -38, elDeg: 31, mag: 0.85, tint: '#ffffff' }, // 3: Heart
      { azDeg: -49, elDeg: 20, mag: 0.62 }, // 4: Left wing tip
      { azDeg: -27, elDeg: 20, mag: 0.62 }, // 5: Right wing tip
      { azDeg: -38, elDeg: 21, mag: 0.74 }, // 6: Chalice base
      { azDeg: -38, elDeg: 47, mag: 0.65, tint: '#ffffff' }, // 7: Crown spark above apex
    ],
    edges: [
      [7, 0],
      [0, 1],
      [0, 2],
      [1, 2],
      [0, 3],
      [3, 6],
      [1, 4],
      [2, 5],
      [4, 6],
      [5, 6],
    ],
  },

  // 2. North Sky (0 deg): Constellation of Descent / Explore (Crowns Sector II directly ahead)
  {
    id: 'constellation_descent',
    colorHex: '#68c8ff',
    stars: [
      { azDeg: 0, elDeg: 43, mag: 0.85, tint: '#e4f5ff' }, // 0: Upper anchor
      { azDeg: -7, elDeg: 38, mag: 0.72 }, // 1: Upper left chalice
      { azDeg: 7, elDeg: 38, mag: 0.72 }, // 2: Upper right chalice
      { azDeg: 0, elDeg: 31, mag: 1.0, tint: '#ffffff' }, // 3: Singularity core
      { azDeg: -6, elDeg: 24, mag: 0.72 }, // 4: Lower left
      { azDeg: 6, elDeg: 24, mag: 0.72 }, // 5: Lower right
      { azDeg: 0, elDeg: 18, mag: 0.92, tint: '#a5e1ff' }, // 6: Nadir point
      { azDeg: -11, elDeg: 31, mag: 0.55 }, // 7: West horizon balance
      { azDeg: 11, elDeg: 31, mag: 0.55 }, // 8: East horizon balance
    ],
    edges: [
      [0, 1],
      [0, 2],
      [1, 3],
      [2, 3],
      [1, 2],
      [3, 4],
      [3, 5],
      [4, 5],
      [4, 6],
      [5, 6],
      [7, 3],
      [3, 8],
    ],
  },

  // 3. NE Sky (+38 deg): Constellation of the Mirror & Deep Field (Crowns Sector III)
  {
    id: 'constellation_mirror',
    colorHex: '#c49bff',
    stars: [
      { azDeg: 38, elDeg: 41, mag: 0.95, tint: '#f3ebff' }, // 0: Zenith prism
      { azDeg: 30, elDeg: 33, mag: 0.8 }, // 1: Left mirror wing
      { azDeg: 46, elDeg: 33, mag: 0.8 }, // 2: Right mirror wing
      { azDeg: 38, elDeg: 25, mag: 0.95, tint: '#f3ebff' }, // 3: Lower prism
      { azDeg: 38, elDeg: 33, mag: 0.9, tint: '#ffffff' }, // 4: Center reflection axis
      { azDeg: 26, elDeg: 25, mag: 0.58 }, // 5: Left satellite
      { azDeg: 50, elDeg: 41, mag: 0.58 }, // 6: Right satellite
    ],
    edges: [
      [0, 1],
      [1, 3],
      [3, 2],
      [2, 0],
      [0, 3],
      [1, 2],
      [5, 1],
      [2, 6],
    ],
  },

  // 4. High Celestial Crown (0 deg az, ~57 deg el): Uniting Threshold Mandala ("Look up toward the light")
  {
    id: 'constellation_zenith_crown',
    colorHex: '#fff0c8',
    stars: [
      { azDeg: 0, elDeg: 61, mag: 1.0, tint: '#ffffff' }, // 0: Pole star
      { azDeg: -15, elDeg: 57, mag: 0.72 }, // 1
      { azDeg: -10, elDeg: 52, mag: 0.68 }, // 2
      { azDeg: 0, elDeg: 50, mag: 0.82 }, // 3
      { azDeg: 10, elDeg: 52, mag: 0.68 }, // 4
      { azDeg: 15, elDeg: 57, mag: 0.72 }, // 5
      { azDeg: -9, elDeg: 68, mag: 0.64 }, // 6
      { azDeg: 9, elDeg: 68, mag: 0.64 }, // 7
    ],
    edges: [
      [0, 1],
      [0, 3],
      [0, 5],
      [0, 6],
      [0, 7],
      [1, 2],
      [2, 3],
      [3, 4],
      [4, 5],
      [6, 7],
    ],
  },

  // 5. West Horizon (-92 deg): The Ritual Key
  {
    id: 'constellation_west_key',
    colorHex: '#f2b872',
    stars: [
      { azDeg: -92, elDeg: 38, mag: 0.9, tint: '#fff1d9' },
      { azDeg: -98, elDeg: 33, mag: 0.72 },
      { azDeg: -86, elDeg: 33, mag: 0.72 },
      { azDeg: -92, elDeg: 28, mag: 0.85 },
      { azDeg: -92, elDeg: 19, mag: 0.7 },
      { azDeg: -87, elDeg: 22, mag: 0.58 },
      { azDeg: -87, elDeg: 18, mag: 0.55 },
    ],
    edges: [
      [0, 1],
      [1, 3],
      [3, 2],
      [2, 0],
      [3, 4],
      [4, 5],
      [4, 6],
    ],
  },

  // 6. East Horizon (+92 deg): The Watcher / Crescent Eye
  {
    id: 'constellation_east_eye',
    colorHex: '#8bd6ff',
    stars: [
      { azDeg: 82, elDeg: 30, mag: 0.74 },
      { azDeg: 92, elDeg: 36, mag: 0.84 },
      { azDeg: 102, elDeg: 30, mag: 0.74 },
      { azDeg: 92, elDeg: 24, mag: 0.84 },
      { azDeg: 92, elDeg: 30, mag: 1.0, tint: '#ffffff' },
      { azDeg: 92, elDeg: 43, mag: 0.58 },
    ],
    edges: [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 0],
      [1, 5],
      [0, 4],
      [4, 2],
    ],
  },

  // 7. South Origin (180 deg behind spawn): Omega Threshold Gate
  {
    id: 'constellation_south_omega',
    colorHex: '#b8a9e8',
    stars: [
      { azDeg: 168, elDeg: 20, mag: 0.68 },
      { azDeg: 173, elDeg: 22, mag: 0.75 },
      { azDeg: 171, elDeg: 31, mag: 0.8 },
      { azDeg: 180, elDeg: 38, mag: 0.95, tint: '#ffffff' },
      { azDeg: 189, elDeg: 31, mag: 0.8 },
      { azDeg: 187, elDeg: 22, mag: 0.75 },
      { azDeg: 192, elDeg: 20, mag: 0.68 },
    ],
    edges: [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 4],
      [4, 5],
      [5, 6],
    ],
  },
];

let sharedDiffractionStarTex: THREE.Texture | null = null;

/**
 * Soft 4-point astronomical diffraction star sprite (64x64) with DataTexture fallback for headless Node tests.
 */
function getSharedDiffractionStarTexture(): THREE.Texture {
  if (sharedDiffractionStarTex) return sharedDiffractionStarTex;

  if (typeof document === 'undefined') {
    const tex = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
    tex.needsUpdate = true;
    tex.userData = { cachedSignage: true };
    sharedDiffractionStarTex = tex;
    return tex;
  }

  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 64, 64);

  // Soft circular stellar corona
  const corona = ctx.createRadialGradient(32, 32, 0.5, 32, 32, 28);
  corona.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
  corona.addColorStop(0.18, 'rgba(255, 252, 240, 0.92)');
  corona.addColorStop(0.42, 'rgba(220, 238, 255, 0.35)');
  corona.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = corona;
  ctx.fillRect(0, 0, 64, 64);

  // Crisp subtle 4-ray astronomical diffraction spikes
  const drawSpike = (x1: number, y1: number, x2: number, y2: number, lw: number) => {
    const grad = ctx.createLinearGradient(x1, y1, x2, y2);
    grad.addColorStop(0.0, 'rgba(255, 255, 255, 0.0)');
    grad.addColorStop(0.42, 'rgba(255, 255, 255, 0.72)');
    grad.addColorStop(0.5, 'rgba(255, 255, 255, 0.95)');
    grad.addColorStop(0.58, 'rgba(255, 255, 255, 0.72)');
    grad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
    ctx.strokeStyle = grad;
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  };

  drawSpike(4, 32, 60, 32, 2.0);
  drawSpike(32, 4, 32, 60, 2.0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.userData = { cachedSignage: true };
  sharedDiffractionStarTex = tex;
  return tex;
}

function sphericalToDomeVec(
  azDeg: number,
  elDeg: number,
  radius: number,
  out: THREE.Vector3
): THREE.Vector3 {
  const az = THREE.MathUtils.degToRad(azDeg);
  const el = THREE.MathUtils.degToRad(elDeg);
  const cosEl = Math.cos(el);
  out.set(
    Math.sin(az) * cosEl * radius,
    Math.sin(el) * radius + 1.4,
    -Math.cos(az) * cosEl * radius
  );
  return out;
}

const STAR_VERTEX_SHADER = /* glsl */ `
attribute float aSize;
attribute float aPhase;
varying vec3 vColor;
varying float vTwinkle;
uniform float uTime;
uniform float uEnergy;
uniform float uReducedMotion;

void main() {
  vColor = color;
  float breath = uReducedMotion > 0.5
    ? 1.0
    : (0.86 + 0.14 * sin(uTime * 1.1 + aPhase)) * (1.0 + uEnergy * 0.18);
  vTwinkle = breath;
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  gl_PointSize = aSize * breath * (320.0 / max(1.0, -mvPosition.z));
}
`;

const STAR_FRAGMENT_SHADER = /* glsl */ `
precision highp float;
uniform sampler2D uTexture;
varying vec3 vColor;
varying float vTwinkle;

void main() {
  vec4 tex = texture2D(uTexture, gl_PointCoord);
  if (tex.a < 0.02) discard;
  gl_FragColor = vec4(vColor * vTwinkle, tex.a);
}
`;

/**
 * Builds the Threshold's Astronomical Ritual Constellations Vault in strictly 2 draw calls:
 * 1) Delicate starlight constellation filament lines
 * 2) Diffraction-spiked star nodes with per-star magnitude & calm breathing shader
 */
export function buildThresholdConstellations(
  root: THREE.Group,
  domeRadius = 26.5
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'threshold_constellation_vault';

  const starPositions: number[] = [];
  const starColors: number[] = [];
  const starSizes: number[] = [];
  const starPhases: number[] = [];

  const edgePositions: number[] = [];
  const edgeColors: number[] = [];

  const tmpColor = new THREE.Color();
  const whiteColor = new THREE.Color('#ffffff');

  THRESHOLD_CONSTELLATIONS.forEach((spec, cIdx) => {
    const baseCol = new THREE.Color(spec.colorHex);
    const lineCol = baseCol.clone().lerp(whiteColor, 0.3);

    const worldPts = spec.stars.map((s, sIdx) => {
      const p = new THREE.Vector3();
      sphericalToDomeVec(s.azDeg, s.elDeg, domeRadius, p);

      starPositions.push(p.x, p.y, p.z);
      tmpColor
        .set(s.tint ?? spec.colorHex)
        .lerp(whiteColor, s.mag > 0.85 ? 0.55 : 0.25);
      starColors.push(tmpColor.r, tmpColor.g, tmpColor.b);
      starSizes.push(0.85 + s.mag * 1.35);
      starPhases.push(cIdx * 1.7 + sIdx * 0.93);
      return p;
    });

    // Subtle astronomical constellation lines
    spec.edges.forEach(([i0, i1]) => {
      const p0 = worldPts[i0];
      const p1 = worldPts[i1];
      if (!p0 || !p1) return;
      edgePositions.push(p0.x, p0.y, p0.z, p1.x, p1.y, p1.z);
      edgeColors.push(
        lineCol.r,
        lineCol.g,
        lineCol.b,
        lineCol.r,
        lineCol.g,
        lineCol.b
      );
    });
  });

  // Draw Call 1: Constellation connecting filaments
  const edgeGeo = new THREE.BufferGeometry();
  edgeGeo.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(edgePositions, 3)
  );
  edgeGeo.setAttribute(
    'color',
    new THREE.Float32BufferAttribute(edgeColors, 3)
  );
  const edgeMat = new THREE.LineBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.24,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
  });
  const edgeLines = new THREE.LineSegments(edgeGeo, edgeMat);
  edgeLines.name = 'constellation_filament_lines';
  group.add(edgeLines);

  // Draw Call 3: Diffraction-spiked Constellation Star Nodes
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(starPositions, 3)
  );
  starGeo.setAttribute(
    'color',
    new THREE.Float32BufferAttribute(starColors, 3)
  );
  starGeo.setAttribute(
    'aSize',
    new THREE.Float32BufferAttribute(starSizes, 1)
  );
  starGeo.setAttribute(
    'aPhase',
    new THREE.Float32BufferAttribute(starPhases, 1)
  );

  const starMat = new THREE.ShaderMaterial({
    uniforms: {
      uTexture: { value: getSharedDiffractionStarTexture() },
      uTime: { value: 0 },
      uEnergy: { value: 0 },
      uReducedMotion: { value: 0 },
    },
    vertexShader: STAR_VERTEX_SHADER,
    fragmentShader: STAR_FRAGMENT_SHADER,
    vertexColors: true,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
  });

  const starPoints = new THREE.Points(starGeo, starMat);
  starPoints.name = 'constellation_star_nodes';
  group.add(starPoints);

  root.add(group);
  return group;
}

/**
 * Updates calm breathing & audio harmonic response on Threshold Constellations.
 * Completely static when reducedMotion is enabled or game clock is paused.
 */
export function updateThresholdConstellations(
  root: THREE.Object3D,
  timeSec: number,
  musicEnergy: number,
  reducedMotion: boolean
): void {
  const vault = root.getObjectByName('threshold_constellation_vault');
  if (!vault) return;

  const starPoints = vault.getObjectByName('constellation_star_nodes') as
    | THREE.Points
    | undefined;
  if (starPoints) {
    const mat = starPoints.material as THREE.ShaderMaterial;
    if (mat.uniforms) {
      mat.uniforms.uTime.value = timeSec;
      mat.uniforms.uEnergy.value = reducedMotion ? 0 : musicEnergy;
      mat.uniforms.uReducedMotion.value = reducedMotion ? 1.0 : 0.0;
    }
  }

  const edgeLines = vault.getObjectByName('constellation_filament_lines') as
    | THREE.LineSegments
    | undefined;
  if (edgeLines) {
    const mat = edgeLines.material as THREE.LineBasicMaterial;
    mat.opacity = reducedMotion
      ? 0.24
      : 0.22 + Math.sin(timeSec * 0.55) * 0.04 + musicEnergy * 0.08;
  }
}
