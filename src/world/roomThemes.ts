import { ArtInstallationArchetype } from './artInstallationBuilder';

export type RoomEnclosureArchetype =
  | 'travertine_colonnade'
  | 'obsidian_gallery'
  | 'observatory_dome'
  | 'harmonic_alcove';

export interface RoomVisualTheme {
  enclosureArchetype: RoomEnclosureArchetype;
  artArchetype: ArtInstallationArchetype;
  stoneHex: string;
  trimHex: string;
  lightShaftHex: string;
  lightShaftOpacity: number;
  machineryOffsetZ: number;
}

const CORE_ROOM_THEMES: Record<string, RoomVisualTheme> = {
  ROOM_001: {
    enclosureArchetype: 'travertine_colonnade',
    artArchetype: 'monumental_stele',
    stoneHex: '#231b13',
    trimHex: '#e5c158',
    lightShaftHex: '#f4d284',
    lightShaftOpacity: 0.16,
    machineryOffsetZ: -3.2,
  },
  ROOM_002: {
    enclosureArchetype: 'harmonic_alcove',
    artArchetype: 'suspended_luminous',
    stoneHex: '#181422',
    trimHex: '#d4a359',
    lightShaftHex: '#f0b86e',
    lightShaftOpacity: 0.14,
    machineryOffsetZ: -3.0,
  },
  ROOM_003: {
    enclosureArchetype: 'travertine_colonnade',
    artArchetype: 'sculptural_altar',
    stoneHex: '#241a14',
    trimHex: '#e8c468',
    lightShaftHex: '#f5d482',
    lightShaftOpacity: 0.15,
    machineryOffsetZ: -3.3,
  },
  ROOM_004: {
    enclosureArchetype: 'obsidian_gallery',
    artArchetype: 'acoustic_resonance',
    stoneHex: '#101522',
    trimHex: '#5cc8ff',
    lightShaftHex: '#7ad4ff',
    lightShaftOpacity: 0.14,
    machineryOffsetZ: -3.1,
  },
  ROOM_005: {
    enclosureArchetype: 'observatory_dome',
    artArchetype: 'monumental_stele',
    stoneHex: '#1a1524',
    trimHex: '#d9b45a',
    lightShaftHex: '#e8c474',
    lightShaftOpacity: 0.15,
    machineryOffsetZ: -3.2,
  },
  ROOM_006: {
    enclosureArchetype: 'travertine_colonnade',
    artArchetype: 'sculptural_altar',
    stoneHex: '#221a12',
    trimHex: '#e0b864',
    lightShaftHex: '#f2cc7e',
    lightShaftOpacity: 0.14,
    machineryOffsetZ: -3.2,
  },
  ROOM_007: {
    enclosureArchetype: 'harmonic_alcove',
    artArchetype: 'acoustic_resonance',
    stoneHex: '#141a24',
    trimHex: '#54d6a8',
    lightShaftHex: '#70e2ba',
    lightShaftOpacity: 0.14,
    machineryOffsetZ: -3.0,
  },
  ROOM_008: {
    enclosureArchetype: 'obsidian_gallery',
    artArchetype: 'suspended_luminous',
    stoneHex: '#0d1420',
    trimHex: '#4ec4f0',
    lightShaftHex: '#6dd2f6',
    lightShaftOpacity: 0.14,
    machineryOffsetZ: -3.2,
  },
  ROOM_009: {
    enclosureArchetype: 'travertine_colonnade',
    artArchetype: 'monumental_stele',
    stoneHex: '#241914',
    trimHex: '#e59a58',
    lightShaftHex: '#f2b174',
    lightShaftOpacity: 0.15,
    machineryOffsetZ: -3.2,
  },
  ROOM_010: {
    enclosureArchetype: 'observatory_dome',
    artArchetype: 'sculptural_altar',
    stoneHex: '#161626',
    trimHex: '#d9c068',
    lightShaftHex: '#e8d488',
    lightShaftOpacity: 0.14,
    machineryOffsetZ: -3.0,
  },
  ROOM_011: {
    enclosureArchetype: 'harmonic_alcove',
    artArchetype: 'monumental_stele',
    stoneHex: '#1e1612',
    trimHex: '#f0b858',
    lightShaftHex: '#f6cb7a',
    lightShaftOpacity: 0.16,
    machineryOffsetZ: -3.2,
  },
  ROOM_012: {
    enclosureArchetype: 'obsidian_gallery',
    artArchetype: 'suspended_luminous',
    stoneHex: '#0a101c',
    trimHex: '#38bdf8',
    lightShaftHex: '#60ccfa',
    lightShaftOpacity: 0.14,
    machineryOffsetZ: -3.1,
  },
  ROOM_013: {
    enclosureArchetype: 'obsidian_gallery',
    artArchetype: 'monumental_stele',
    stoneHex: '#0c1220',
    trimHex: '#52b6f6',
    lightShaftHex: '#7ac8fb',
    lightShaftOpacity: 0.13,
    machineryOffsetZ: -3.2,
  },
  ROOM_014: {
    enclosureArchetype: 'harmonic_alcove',
    artArchetype: 'acoustic_resonance',
    stoneHex: '#0d1822',
    trimHex: '#2dd4bf',
    lightShaftHex: '#5eead4',
    lightShaftOpacity: 0.14,
    machineryOffsetZ: -3.0,
  },
  ROOM_015: {
    enclosureArchetype: 'obsidian_gallery',
    artArchetype: 'sculptural_altar',
    stoneHex: '#0a111e',
    trimHex: '#00d0ff',
    lightShaftHex: '#5ee0ff',
    lightShaftOpacity: 0.15,
    machineryOffsetZ: -3.2,
  },
  ROOM_016: {
    enclosureArchetype: 'observatory_dome',
    artArchetype: 'suspended_luminous',
    stoneHex: '#101424',
    trimHex: '#7b8cff',
    lightShaftHex: '#9ba8ff',
    lightShaftOpacity: 0.14,
    machineryOffsetZ: -3.1,
  },
  ROOM_017: {
    enclosureArchetype: 'harmonic_alcove',
    artArchetype: 'acoustic_resonance',
    stoneHex: '#0c1622',
    trimHex: '#34d399',
    lightShaftHex: '#6ee7b7',
    lightShaftOpacity: 0.14,
    machineryOffsetZ: -3.0,
  },
  ROOM_018: {
    enclosureArchetype: 'obsidian_gallery',
    artArchetype: 'monumental_stele',
    stoneHex: '#090f1c',
    trimHex: '#38bdf8',
    lightShaftHex: '#7dd3fc',
    lightShaftOpacity: 0.14,
    machineryOffsetZ: -3.2,
  },
  ROOM_019: {
    enclosureArchetype: 'obsidian_gallery',
    artArchetype: 'suspended_luminous',
    stoneHex: '#0a1220',
    trimHex: '#00d0ff',
    lightShaftHex: '#67e8f9',
    lightShaftOpacity: 0.15,
    machineryOffsetZ: -3.2,
  },
  ROOM_020: {
    enclosureArchetype: 'observatory_dome',
    artArchetype: 'monumental_stele',
    stoneHex: '#140f24',
    trimHex: '#b06bff',
    lightShaftHex: '#c996ff',
    lightShaftOpacity: 0.15,
    machineryOffsetZ: -3.2,
  },
  ROOM_021: {
    enclosureArchetype: 'travertine_colonnade',
    artArchetype: 'suspended_luminous',
    stoneHex: '#181126',
    trimHex: '#e5c158',
    lightShaftHex: '#f5d98a',
    lightShaftOpacity: 0.16,
    machineryOffsetZ: -3.1,
  },
  ROOM_022: {
    enclosureArchetype: 'observatory_dome',
    artArchetype: 'sculptural_altar',
    stoneHex: '#151026',
    trimHex: '#c084fc',
    lightShaftHex: '#d8b4fe',
    lightShaftOpacity: 0.15,
    machineryOffsetZ: -3.2,
  },
  ROOM_023: {
    enclosureArchetype: 'harmonic_alcove',
    artArchetype: 'acoustic_resonance',
    stoneHex: '#131126',
    trimHex: '#a78bfa',
    lightShaftHex: '#c4b5fd',
    lightShaftOpacity: 0.15,
    machineryOffsetZ: -3.0,
  },
  ROOM_024: {
    enclosureArchetype: 'observatory_dome',
    artArchetype: 'sculptural_altar',
    stoneHex: '#181228',
    trimHex: '#e5c158',
    lightShaftHex: '#f5d98a',
    lightShaftOpacity: 0.16,
    machineryOffsetZ: -3.2,
  },
  ROOM_025: {
    enclosureArchetype: 'observatory_dome',
    artArchetype: 'monumental_stele',
    stoneHex: '#0e0b1a',
    trimHex: '#f5d98a',
    lightShaftHex: '#d8b4fe',
    lightShaftOpacity: 0.18,
    machineryOffsetZ: -3.4,
  },
};

const ENCLOSURE_CYCLE: RoomEnclosureArchetype[] = [
  'travertine_colonnade',
  'obsidian_gallery',
  'observatory_dome',
  'harmonic_alcove',
];

const ART_CYCLE: ArtInstallationArchetype[] = [
  'monumental_stele',
  'suspended_luminous',
  'sculptural_altar',
  'acoustic_resonance',
];

export function resolveRoomVisualTheme(
  roomId: string,
  palette: string[],
  tone: 'warm' | 'cool'
): RoomVisualTheme {
  const fixed = CORE_ROOM_THEMES[roomId];
  if (fixed) return fixed;

  const match = /ROOM_0*(\d+)/i.exec(roomId);
  const num = match ? parseInt(match[1], 10) : 73;

  return {
    enclosureArchetype: ENCLOSURE_CYCLE[num % ENCLOSURE_CYCLE.length],
    artArchetype: ART_CYCLE[(num * 3 + 1) % ART_CYCLE.length],
    stoneHex: tone === 'warm' ? '#1c1512' : '#0c1220',
    trimHex: palette[0] ?? (tone === 'warm' ? '#e5c158' : '#38bdf8'),
    lightShaftHex: palette[2] ?? '#9adfff',
    lightShaftOpacity: 0.14,
    machineryOffsetZ: -3.1,
  };
}
