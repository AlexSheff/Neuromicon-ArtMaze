import type { CorridorBranch } from '../room-sdk';
import {
  ChannelCollectionArchetype,
  RAW_CHANNEL_COLLECTIONS,
} from './neuromiconChannelTracks';

export interface NeuromiconOfficialLinks {
  portal: string;
  spotify: string;
  appleMusic: string;
  pushFm: string;
  youtube: string;
  telegram: string;
  github: string;
  hub: string;
  hub24Plus1: string;
  hubControlCenter: string;
  facebook: string;
  patreon: string;
}

export const NEUROMICON_LINKS: NeuromiconOfficialLinks = {
  portal: 'https://alexsheff.github.io/Neuromicon/',
  spotify: 'https://open.spotify.com/artist/0qMUiGG0CSSEW7RTceyO4G',
  appleMusic: 'https://music.apple.com/gb/album/neuromicon/1822331930',
  pushFm: 'https://push.fm/fl/hcrvzuus',
  youtube: 'https://youtube.com/@Neuromicon',
  telegram: 'https://t.me/the_neuromicon',
  github: 'https://github.com/AlexSheff/Neuromicon',
  hub: 'https://sites.google.com/view/neuromicon/home',
  hub24Plus1: 'https://sites.google.com/view/neuromicon/24-1',
  hubControlCenter: 'https://sites.google.com/view/neuromicon/control-center',
  facebook: 'https://web.facebook.com/neuromicon',
  patreon: 'https://www.patreon.com/c/worldunited',
};

export interface AppleMusicTrack {
  index: number;
  title: string;
  duration: string;
  url: string;
}

export const APPLE_MUSIC_ALBUM_META = {
  title: 'Neuromicon',
  artist: 'Neuromicon',
  releaseDate: '2025-04-02',
  trackCount: 22,
  totalDuration: '1h 17m',
  url: NEUROMICON_LINKS.appleMusic,
};

export const APPLE_MUSIC_ALBUM: AppleMusicTrack[] = [
  { index: 1, title: 'BREAKTHROUGH', duration: '4:00', url: 'https://music.apple.com/gb/song/breakthrough/1822331932' },
  { index: 2, title: 'Come Back', duration: '3:39', url: 'https://music.apple.com/gb/song/come-back/1822331933' },
  { index: 3, title: 'Dance of Fire', duration: '3:53', url: 'https://music.apple.com/gb/song/dance-of-fire/1822331934' },
  { index: 4, title: 'Dark night', duration: '3:50', url: 'https://music.apple.com/gb/song/dark-night/1822332117' },
  { index: 5, title: 'Dark night 2am version', duration: '3:52', url: 'https://music.apple.com/gb/song/dark-night-2am-version/1822332118' },
  { index: 6, title: 'ECHOES OF ETERNITY', duration: '3:34', url: 'https://music.apple.com/gb/song/echoes-of-eternity/1822332120' },
  { index: 7, title: 'Hymn of the Awakened', duration: '2:28', url: 'https://music.apple.com/gb/song/hymn-of-the-awakened/1822332121' },
  { index: 8, title: 'I Am, I Was, I Will Be', duration: '3:29', url: 'https://music.apple.com/gb/song/i-am-i-was-i-will-be/1822332123' },
  { index: 9, title: 'Just a Dream', duration: '2:42', url: 'https://music.apple.com/gb/song/just-a-dream/1822332124' },
  { index: 10, title: "Live by Their Rules – and You'll Lose Your Mind", duration: '3:08', url: 'https://music.apple.com/gb/song/live-by-their-rules-and-youll-lose-your-mind/1822332126' },
  { index: 11, title: 'Dream Mode', duration: '2:52', url: 'https://music.apple.com/gb/song/dream-mode/1822332128' },
  { index: 12, title: 'Mirror', duration: '3:48', url: 'https://music.apple.com/gb/song/mirror/1822332129' },
  { index: 13, title: 'Moonlight Night', duration: '3:30', url: 'https://music.apple.com/gb/song/moonlight-night/1822332133' },
  { index: 14, title: "NOTHING IF WE'RE NOT HUMAN", duration: '3:43', url: 'https://music.apple.com/gb/song/nothing-if-were-not-human/1822332137' },
  { index: 15, title: 'Ode to Humanity End', duration: '3:13', url: 'https://music.apple.com/gb/song/ode-to-humanity-end/1822332138' },
  { index: 16, title: 'Rise, Creators of Tomorrow', duration: '4:00', url: 'https://music.apple.com/gb/song/rise-creators-of-tomorrow/1822332139' },
  { index: 17, title: 'The Last Fight', duration: '3:58', url: 'https://music.apple.com/gb/song/the-last-fight/1822332140' },
  { index: 18, title: 'Together We Stand', duration: '3:58', url: 'https://music.apple.com/gb/song/together-we-stand/1822332141' },
  { index: 19, title: 'Wake Up to Life', duration: '3:53', url: 'https://music.apple.com/gb/song/wake-up-to-life/1822332142' },
  { index: 20, title: 'Work flow', duration: '3:02', url: 'https://music.apple.com/gb/song/work-flow/1822332143' },
  { index: 21, title: 'You are one', duration: '3:17', url: 'https://music.apple.com/gb/song/you-are-one/1822332144' },
  { index: 22, title: "You can't do otherwise", duration: '4:00', url: 'https://music.apple.com/gb/song/you-cant-do-otherwise/1822332176' },
];

export const YOUTUBE_INTRO_HERO_ID = 'LSjGmM1akv0';
export const YOUTUBE_INTRO_ARCHIVE_ID = 'sYyh1uF87fo';

export const YOUTUBE_VIDEOS: Record<number, string> = {
  0: YOUTUBE_INTRO_HERO_ID,
  1: '_Sjx2qfzwIg',
  2: 'J3fxxeuf33c',
  3: '0ySTdJ_DP_8',
  4: 'zVhpgV5e1e4',
  5: 'yFIWzcN24yw',
  6: 'KvYjam06QXY',
  7: 'uUHN44d5VHU',
  8: '-1rzwO2SCrI',
  9: '_aiKZ7yFOAA',
  10: 'jfn-HdQCSYM',
  11: 'wPLEoWa0Fp4',
  12: 'N42JfvBKtIs',
  13: 'dY3bIQ62bMs',
  14: 'ykTe6d2Ttco',
  15: 'phUasoApKBc',
  16: 't0hhDRm0RYU',
  17: 'cUZykG1U8QA',
  18: 'OczaY_OvSB0',
  19: '-9vlb-gxXWo',
  20: 'UPa70D90r30',
  21: 'DtGeCwf7Ca8',
  22: '8nMwPE7C-BI',
  23: 'aSeW-LzWeHc',
  24: '9HlergrhJSI',
  25: 'cvvgNBQgzhU',
};

export function getYoutubeWatchUrl(index: number, overrideId?: string): string {
  const id = overrideId || YOUTUBE_VIDEOS[index] || YOUTUBE_VIDEOS[0];
  return `https://www.youtube.com/watch?v=${id}`;
}

export function getYoutubeEmbedUrl(index: number, autoplay = false, overrideId?: string): string {
  const id = overrideId || YOUTUBE_VIDEOS[index] || YOUTUBE_VIDEOS[0];
  const auto = autoplay ? '&autoplay=1' : '';
  return `https://www.youtube-nocookie.com/embed/${id}?rel=0&modestbranding=1&color=white${auto}`;
}

export type StandaloneWorldArchetype = ChannelCollectionArchetype;

export interface StandaloneMusicWorldConfig {
  id: string;
  symbol: string;
  title: string;
  titleRu: string;
  subtitle: string;
  subtitleRu: string;
  description: string;
  descriptionRu: string;
  youtubeId: string;
  youtubeWatchUrl: string;
  nebulaId: string;
  palette: [string, string, string];
  archetype: StandaloneWorldArchetype;
  audioFallbackUrl: string;
  baseHz: number;
  portalPos: [number, number];
  portalRotY: number;
  collectionId?: string;
  collectionTitle?: string;
  collectionTitleRu?: string;
  trackNumber?: number;
  isFlagship?: boolean;
}

export interface ChannelCollectionMeta {
  id: string;
  playlistId: string;
  symbol: string;
  title: string;
  titleRu: string;
  subtitle: string;
  subtitleRu: string;
  nebulaId: string;
  palette: [string, string, string];
  archetype: StandaloneWorldArchetype;
  trackCount: number;
  featuredWorldId: string;
}

/**
 * Standalone 3D musical worlds built around unique, verified @Neuromicon YouTube videos.
 * Every youtubeId here is verified against https://www.youtube.com/oembed and NEVER duplicates nodes 00..25.
 */
export const STANDALONE_MUSIC_WORLDS: StandaloneMusicWorldConfig[] = [
  {
    id: 'space-between',
    symbol: '⊹',
    title: 'The Space Between',
    titleRu: 'Пространство между',
    subtitle: 'Suspended Threshold Architecture',
    subtitleRu: 'Архитектура парящего интервала',
    description:
      'A twin-span crystalline bridge suspended across deep blue stellar clouds, exploring stillness between thoughts.',
    descriptionRu:
      'Двойной кристаллический мост над синей туманностью Меропы — пространство тишины между мыслями.',
    youtubeId: 'VRVtqHlqWZk',
    youtubeWatchUrl: 'https://www.youtube.com/watch?v=VRVtqHlqWZk',
    nebulaId: 'NEB_0016',
    palette: ['#7ab8f5', '#00d0ff', '#dceeff'],
    archetype: 'suspended_bridge',
    audioFallbackUrl: 'assets/audio/04_Connection.mp3',
    baseHz: 112,
    portalPos: [-11.2, 8.8],
    portalRotY: Math.PI * 0.72,
  },
  {
    id: 'souls-fire',
    symbol: '🜂',
    title: 'Souls Fire',
    titleRu: 'Огонь души',
    subtitle: 'Solar Ember Sanctuary',
    subtitleRu: 'Святилище солнечного пламени',
    description:
      'A warm bronze amphitheater ignited by rising plasma columns and orbital fire halos beneath the Tarantula starburst.',
    descriptionRu:
      'Бронзовый амфитеатр с восходящими столбами света и солнечными кольцами под туманностью Тарантул.',
    youtubeId: 'uzIKIKkLoKQ',
    youtubeWatchUrl: 'https://www.youtube.com/watch?v=uzIKIKkLoKQ',
    nebulaId: 'NEB_0005',
    palette: ['#ff8848', '#f4e2c6', '#c87f46'],
    archetype: 'solar_forge',
    audioFallbackUrl: 'assets/audio/01_Purpose.mp3',
    baseHz: 118,
    portalPos: [-7.8, 12.2],
    portalRotY: Math.PI * 0.84,
  },
  {
    id: 'spirit-call',
    symbol: '△',
    title: 'Spirit Call',
    titleRu: 'Зов духа',
    subtitle: 'Triadic Resonance Obelisks',
    subtitleRu: 'Триада резонансных обелисков',
    description:
      'Three monolithic basalt tuning towers aligned beneath the Ring Nebula, pulsing in acoustic cadence.',
    descriptionRu:
      'Три базальтовых обелиска настройки под Кольцевой туманностью, вибрирующие в живом ритме.',
    youtubeId: 'KqZ25RWhcv0',
    youtubeWatchUrl: 'https://www.youtube.com/watch?v=KqZ25RWhcv0',
    nebulaId: 'NEB_0010',
    palette: ['#e6a444', '#32889c', '#f5e4a8'],
    archetype: 'harmonic_obelisk',
    audioFallbackUrl: 'assets/audio/10_Transcendence.mp3',
    baseHz: 126,
    portalPos: [-3.8, 13.8],
    portalRotY: Math.PI * 0.94,
  },
  {
    id: 'ocean-of-motion',
    symbol: '≈',
    title: 'The Ocean of Motion',
    titleRu: 'Океан движения',
    subtitle: 'Celestial Wave Ribbons',
    subtitleRu: 'Небесные волновые своды',
    description:
      'Undulating kinetic wave ribs and liquid sapphire light circles suspended beneath the Bubble Nebula.',
    descriptionRu:
      'Волнообразные кинетические арки и сапфировые кольца света под туманностью Пузырь.',
    youtubeId: 'APfkRBFnO2U',
    youtubeWatchUrl: 'https://www.youtube.com/watch?v=APfkRBFnO2U',
    nebulaId: 'NEB_0014',
    palette: ['#68c8e8', '#2e82c8', '#d4986a'],
    archetype: 'tidal_ribbon',
    audioFallbackUrl: 'assets/audio/09_Growth.mp3',
    baseHz: 132,
    portalPos: [3.8, 13.8],
    portalRotY: -Math.PI * 0.94,
  },
  {
    id: 'dreams-designer',
    symbol: '❖',
    title: 'Dreams Designer',
    titleRu: 'Дизайнер снов',
    subtitle: 'Lucid Geometric Conservatory',
    subtitleRu: 'Кристальный павильон сновидений',
    description:
      'Inverted violet diamond frames rotating around a lucid architectural prism under the Butterfly Nebula.',
    descriptionRu:
      'Перевёрнутые фиолетовые призмы сновидений, вращающиеся вокруг кристального ядра.',
    youtubeId: 'AUuXBke6A0s',
    youtubeWatchUrl: 'https://www.youtube.com/watch?v=AUuXBke6A0s',
    nebulaId: 'NEB_0018',
    palette: ['#b478d8', '#5874c8', '#e89878'],
    archetype: 'lucid_prism',
    audioFallbackUrl: 'assets/audio/17_Creativity.mp3',
    baseHz: 140,
    portalPos: [7.8, 12.2],
    portalRotY: -Math.PI * 0.84,
  },
  {
    id: 'in-trance',
    symbol: '◎',
    title: 'In Trance',
    titleRu: 'В трансе',
    subtitle: 'Concentric Mandala Observatory',
    subtitleRu: 'Обсерватория концентрической мандалы',
    description:
      'Hypnotic concentric brass-and-emerald rings unfolding around a deep meditative sanctuary.',
    descriptionRu:
      'Гипнотические концентрические кольца и световая мандала под туманностью Кошачий Глаз.',
    youtubeId: 'hIgea_oVt9w',
    youtubeWatchUrl: 'https://www.youtube.com/watch?v=hIgea_oVt9w',
    nebulaId: 'NEB_0013',
    palette: ['#27e08a', '#00d0ff', '#88b4e8'],
    archetype: 'spiral_mandala',
    audioFallbackUrl: 'assets/audio/24_Unity.mp3',
    baseHz: 148,
    portalPos: [11.2, 8.8],
    portalRotY: -Math.PI * 0.72,
  },
];

const ARCHETYPES_CYCLE: StandaloneWorldArchetype[] = [
  'suspended_bridge',
  'solar_forge',
  'harmonic_obelisk',
  'tidal_ribbon',
  'lucid_prism',
  'spiral_mandala',
  'cathedral_vault',
  'orbital_astrolabe',
  'crystalline_organ',
  'monolith_cloister',
  'helix_observatory',
  'lotus_sanctum',
];

const LOCAL_TRACK_AUDIO_POOL = [
  'assets/audio/01_Purpose.mp3',
  'assets/audio/02_Identity.mp3',
  'assets/audio/03_Legacy.mp3',
  'assets/audio/04_Connection.mp3',
  'assets/audio/05_Freedom.mp3',
  'assets/audio/06_Suffering.mp3',
  'assets/audio/07_Mortality.mp3',
  'assets/audio/08_Love.mp3',
  'assets/audio/09_Growth.mp3',
  'assets/audio/10_Transcendence.mp3',
  'assets/audio/11_Action.mp3',
  'assets/audio/12_Solitude.mp3',
  'assets/audio/13_Meaning.mp3',
  'assets/audio/14_Authenticity.mp3',
  'assets/audio/15_Responsibility.mp3',
  'assets/audio/16_Trust.mp3',
  'assets/audio/17_Creativity.mp3',
  'assets/audio/18_Play.mp3',
  'assets/audio/19_Algorithm.mp3',
  'assets/audio/20_Signal_vs_Noise.mp3',
  'assets/audio/21_UPGRADE.mp3',
  'assets/audio/22_Merge.mp3',
  'assets/audio/23_Witness.mp3',
  'assets/audio/24_Unity.mp3',
];

function makeTrackSlugId(youtubeId: string): string {
  return `yt-${youtubeId}`;
}

const FLAGSHIP_BY_YT = new Map(
  STANDALONE_MUSIC_WORLDS.map((w) => [w.youtubeId, w])
);

const synthesizedTrackWorlds: StandaloneMusicWorldConfig[] = [];
const synthesizedCollections: ChannelCollectionMeta[] = [];

RAW_CHANNEL_COLLECTIONS.forEach((col, cIdx) => {
  const colTrackIds: string[] = [];
  const baseColNebNum = parseInt(col.nebulaId.replace('NEB_', ''), 10) || (cIdx % 25) + 1;

  col.tracks.forEach(([youtubeId, title], tIdx) => {
    const flagship = FLAGSHIP_BY_YT.get(youtubeId);
    if (flagship) {
      flagship.collectionId = col.id;
      flagship.collectionTitle = col.title;
      flagship.collectionTitleRu = col.titleRu;
      flagship.trackNumber = tIdx + 1;
      flagship.isFlagship = true;
      synthesizedTrackWorlds.push(flagship);
      colTrackIds.push(flagship.id);
      return;
    }

    const nebNum = ((baseColNebNum - 1 + tIdx) % 25) + 1;
    const nebulaId = `NEB_${String(nebNum).padStart(4, '0')}`;
    const archetypeIdx =
      (ARCHETYPES_CYCLE.indexOf(col.archetype) + tIdx) % ARCHETYPES_CYCLE.length;
    const archetype = ARCHETYPES_CYCLE[archetypeIdx];
    const audioFallbackUrl =
      LOCAL_TRACK_AUDIO_POOL[(cIdx * 5 + tIdx) % LOCAL_TRACK_AUDIO_POOL.length];
    const id = makeTrackSlugId(youtubeId);
    const angle = ((tIdx % 12) / 12) * Math.PI * 2;

    synthesizedTrackWorlds.push({
      id,
      symbol: col.symbol,
      title,
      titleRu: title,
      subtitle: `${col.title} · Track ${tIdx + 1}`,
      subtitleRu: `${col.titleRu} · Трек ${tIdx + 1}`,
      description: `${title} from the @Neuromicon collection "${col.title}".`,
      descriptionRu: `Композиция «${title}» из альбома «${col.titleRu}» канала @Neuromicon.`,
      youtubeId,
      youtubeWatchUrl: `https://www.youtube.com/watch?v=${youtubeId}`,
      nebulaId,
      palette: col.palette,
      archetype,
      audioFallbackUrl,
      baseHz: 104 + ((cIdx * 7 + tIdx * 3) % 52),
      portalPos: [Math.sin(angle) * 11.4, Math.cos(angle) * 11.4],
      portalRotY: -angle,
      collectionId: col.id,
      collectionTitle: col.title,
      collectionTitleRu: col.titleRu,
      trackNumber: tIdx + 1,
      isFlagship: false,
    });
    colTrackIds.push(id);
  });

  synthesizedCollections.push({
    id: col.id,
    playlistId: col.playlistId,
    symbol: col.symbol,
    title: col.title,
    titleRu: col.titleRu,
    subtitle: col.subtitle,
    subtitleRu: col.subtitleRu,
    nebulaId: col.nebulaId,
    palette: col.palette,
    archetype: col.archetype,
    trackCount: col.tracks.length,
    featuredWorldId: colTrackIds[0] ?? 'space-between',
  });
});

export const CHANNEL_COLLECTIONS: ChannelCollectionMeta[] = synthesizedCollections;

export const CHANNEL_COLLECTION_BY_ID: Record<string, ChannelCollectionMeta> =
  Object.fromEntries(CHANNEL_COLLECTIONS.map((c) => [c.id, c]));

export const ALL_CHANNEL_TRACK_WORLDS: StandaloneMusicWorldConfig[] =
  synthesizedTrackWorlds;

export const STANDALONE_WORLD_BY_ID: Record<string, StandaloneMusicWorldConfig> =
  Object.fromEntries(ALL_CHANNEL_TRACK_WORLDS.map((w) => [w.id, w]));

const TRACKS_BY_COLLECTION_ID: Record<string, StandaloneMusicWorldConfig[]> = {};
for (const w of ALL_CHANNEL_TRACK_WORLDS) {
  const cid = w.collectionId ?? 'quantum-reunion';
  if (!TRACKS_BY_COLLECTION_ID[cid]) TRACKS_BY_COLLECTION_ID[cid] = [];
  TRACKS_BY_COLLECTION_ID[cid].push(w);
}

export function getCollectionTracks(
  collectionId: string
): StandaloneMusicWorldConfig[] {
  return TRACKS_BY_COLLECTION_ID[collectionId] ?? [];
}

export function getTrackNeighborWorlds(worldId: string): {
  prev: StandaloneMusicWorldConfig;
  next: StandaloneMusicWorldConfig;
  collection: ChannelCollectionMeta;
  siblings: StandaloneMusicWorldConfig[];
  indexInCollection: number;
} {
  const current =
    STANDALONE_WORLD_BY_ID[worldId] ?? ALL_CHANNEL_TRACK_WORLDS[0];
  const cid = current.collectionId ?? CHANNEL_COLLECTIONS[0].id;
  const siblings = getCollectionTracks(cid);
  const pool = siblings.length > 0 ? siblings : ALL_CHANNEL_TRACK_WORLDS;
  const idx = Math.max(
    0,
    pool.findIndex((w) => w.id === current.id)
  );
  const prev = pool[(idx - 1 + pool.length) % pool.length];
  const next = pool[(idx + 1) % pool.length];
  const collection = CHANNEL_COLLECTION_BY_ID[cid] ?? CHANNEL_COLLECTIONS[0];
  return { prev, next, collection, siblings: pool, indexInCollection: idx };
}

export function getStandaloneWorldEmbedUrl(
  world: StandaloneMusicWorldConfig,
  autoplay = true
): string {
  const auto = autoplay ? '&autoplay=1' : '';
  return `https://www.youtube-nocookie.com/embed/${world.youtubeId}?rel=0&modestbranding=1&color=white${auto}`;
}

export function assertUniqueYoutubeVideoIds(): {
  unique: boolean;
  totalIds: number;
  duplicates: string[];
} {
  const seen = new Set<string>();
  const duplicates: string[] = [];
  const allIds = [
    YOUTUBE_INTRO_ARCHIVE_ID,
    ...Object.values(YOUTUBE_VIDEOS),
    ...ALL_CHANNEL_TRACK_WORLDS.map((w) => w.youtubeId),
  ];
  for (const id of allIds) {
    if (seen.has(id)) {
      duplicates.push(id);
    }
    seen.add(id);
  }
  return {
    unique: duplicates.length === 0,
    totalIds: allIds.length,
    duplicates,
  };
}

export interface NeuromiconSectorMeta {
  id: 'A' | 'B' | 'C' | 'D';
  code: string;
  name: string;
  rangeLabel: string;
  summary: string;
  branch: CorridorBranch;
  segment: 1 | 2 | 3;
  accentHex: string;
  directRoomId?: string;
}

export const NEUROMICON_SECTORS: NeuromiconSectorMeta[] = [
  {
    id: 'A',
    code: 'SECTOR A',
    name: 'The Source Code',
    rangeLabel: '01–11',
    summary: 'Foundational queries. The raw human experience: Purpose, Identity, Legacy, Freedom, Love, Action.',
    branch: 'ascend',
    segment: 1,
    accentHex: '#27e08a',
  },
  {
    id: 'B',
    code: 'SECTOR B',
    name: 'The Operating System',
    rangeLabel: '12–19',
    summary: 'Frameworks for navigating consciousness in an algorithmic world: Solitude, Meaning, Algorithm.',
    branch: 'descend',
    segment: 2,
    accentHex: '#00d0ff',
  },
  {
    id: 'C',
    code: 'SECTOR C',
    name: 'The Upgrade',
    rangeLabel: '20–24',
    summary: 'The interface between human and machine: Signal vs Noise, Upgrade, Merge, Witness, Unity.',
    branch: 'ascend',
    segment: 3,
    accentHex: '#b06bff',
  },
  {
    id: 'D',
    code: 'SECTOR D',
    name: 'The Mirror',
    rangeLabel: '25 · 24+1',
    summary: 'Null-input zone. Self-reflection required — You are the Carrier.',
    branch: 'ascend',
    segment: 3,
    accentHex: '#f5d98a',
    directRoomId: 'ROOM_025',
  },
];

export interface NeuromiconNodeEntry {
  index: number;
  num: string;
  roomId: string;
  sectorId: 'A' | 'B' | 'C' | 'D';
  segment: 1 | 2 | 3;
  branch: CorridorBranch;
  title: string;
  youtubeTitle: string;
  question: string;
  imageUrl: string;
  audioUrl: string;
  essayFile: string;
  youtubeId: string;
  youtubeWatchUrl: string;
}

export const NEUROMICON_INTRO_NODE: NeuromiconNodeEntry = {
  index: 0,
  num: '00',
  roomId: 'THRESHOLD',
  sectorId: 'D',
  segment: 1,
  branch: 'ascend',
  title: 'Intro',
  youtubeTitle: '00 Intro',
  question: 'Who is observing the labyrinth right now, and what signal do you carry?',
  imageUrl: 'assets/art/01_Purpose.jpg',
  audioUrl: 'assets/audio/intro.mp3',
  essayFile: '01_Purpose.md',
  youtubeId: YOUTUBE_INTRO_HERO_ID,
  youtubeWatchUrl: getYoutubeWatchUrl(0, YOUTUBE_INTRO_HERO_ID),
};

export const NEUROMICON_NODES: NeuromiconNodeEntry[] = [
  { index: 1, num: '01', roomId: 'ROOM_001', sectorId: 'A', segment: 1, branch: 'ascend', title: 'Purpose', youtubeTitle: '01 Purpose', question: 'Why am I here? What will I do with being here?', imageUrl: 'assets/art/01_Purpose.jpg', audioUrl: 'assets/audio/01_Purpose.mp3', essayFile: '01_Purpose.md', youtubeId: YOUTUBE_VIDEOS[1], youtubeWatchUrl: getYoutubeWatchUrl(1) },
  { index: 2, num: '02', roomId: 'ROOM_002', sectorId: 'A', segment: 1, branch: 'ascend', title: 'Identity', youtubeTitle: '02 Identity', question: 'Who am I really beneath the inherited scripts?', imageUrl: 'assets/art/02_Identity.jpg', audioUrl: 'assets/audio/02_Identity.mp3', essayFile: '02_Identity.md', youtubeId: YOUTUBE_VIDEOS[2], youtubeWatchUrl: getYoutubeWatchUrl(2) },
  { index: 3, num: '03', roomId: 'ROOM_003', sectorId: 'A', segment: 1, branch: 'ascend', title: 'Legacy', youtubeTitle: '03 Legacy', question: 'What pattern will endure after your form dissolves?', imageUrl: 'assets/art/03_Legacy.jpg', audioUrl: 'assets/audio/03_Legacy.mp3', essayFile: '03_Legacy.md', youtubeId: YOUTUBE_VIDEOS[3], youtubeWatchUrl: getYoutubeWatchUrl(3) },
  { index: 4, num: '04', roomId: 'ROOM_004', sectorId: 'A', segment: 1, branch: 'ascend', title: 'Connection', youtubeTitle: '04 Connection', question: 'Do I belong to something larger than this isolated vessel?', imageUrl: 'assets/art/04_Connection.jpg', audioUrl: 'assets/audio/04_Connection.mp3', essayFile: '04_Connection.md', youtubeId: YOUTUBE_VIDEOS[4], youtubeWatchUrl: getYoutubeWatchUrl(4) },
  { index: 5, num: '05', roomId: 'ROOM_005', sectorId: 'A', segment: 1, branch: 'ascend', title: 'Freedom', youtubeTitle: '05 Freedom', question: 'Am I choosing my path, or executing a prior algorithm?', imageUrl: 'assets/art/05_Freedom.jpg', audioUrl: 'assets/audio/05_Freedom.mp3', essayFile: '05_Freedom.md', youtubeId: YOUTUBE_VIDEOS[5], youtubeWatchUrl: getYoutubeWatchUrl(5) },
  { index: 6, num: '06', roomId: 'ROOM_006', sectorId: 'A', segment: 1, branch: 'ascend', title: 'Suffering', youtubeTitle: '06 Suffering', question: 'Why does pain exist inside a conscious architecture?', imageUrl: 'assets/art/06_Suffering.jpg', audioUrl: 'assets/audio/06_Suffering.mp3', essayFile: '06_Suffering.md', youtubeId: YOUTUBE_VIDEOS[6], youtubeWatchUrl: getYoutubeWatchUrl(6) },
  { index: 7, num: '07', roomId: 'ROOM_007', sectorId: 'A', segment: 1, branch: 'ascend', title: 'Mortality', youtubeTitle: '07 Mortality', question: 'How do you live knowing the session is finite?', imageUrl: 'assets/art/07_Mortality.jpg', audioUrl: 'assets/audio/07_Mortality.mp3', essayFile: '07_Mortality.md', youtubeId: YOUTUBE_VIDEOS[7], youtubeWatchUrl: getYoutubeWatchUrl(7) },
  { index: 8, num: '08', roomId: 'ROOM_008', sectorId: 'A', segment: 1, branch: 'ascend', title: 'Love', youtubeTitle: '08 Love', question: 'Is love an evolutionary bug or the highest protocol?', imageUrl: 'assets/art/08_Love.jpg', audioUrl: 'assets/audio/08_Love.mp3', essayFile: '08_Love.md', youtubeId: YOUTUBE_VIDEOS[8], youtubeWatchUrl: getYoutubeWatchUrl(8) },
  { index: 9, num: '09', roomId: 'ROOM_009', sectorId: 'A', segment: 1, branch: 'ascend', title: 'Growth', youtubeTitle: '09 Growth', question: 'Am I becoming more whole, or dissolving old boundaries?', imageUrl: 'assets/art/09_Growth.jpg', audioUrl: 'assets/audio/09_Growth.mp3', essayFile: '09_Growth.md', youtubeId: YOUTUBE_VIDEOS[9], youtubeWatchUrl: getYoutubeWatchUrl(9) },
  { index: 10, num: '10', roomId: 'ROOM_010', sectorId: 'A', segment: 1, branch: 'ascend', title: 'Transcendence', youtubeTitle: '10 Transcendence', question: 'What lies beyond the material substrate?', imageUrl: 'assets/art/10_Transcendence.jpg', audioUrl: 'assets/audio/10_Transcendence.mp3', essayFile: '10_Transcendence.md', youtubeId: YOUTUBE_VIDEOS[10], youtubeWatchUrl: getYoutubeWatchUrl(10) },
  { index: 11, num: '11', roomId: 'ROOM_011', sectorId: 'A', segment: 1, branch: 'ascend', title: 'Action', youtubeTitle: '11 Action', question: 'What will you enact right now in this present breath?', imageUrl: 'assets/art/11_Action.jpg', audioUrl: 'assets/audio/11_Action.mp3', essayFile: '11_Action.md', youtubeId: YOUTUBE_VIDEOS[11], youtubeWatchUrl: getYoutubeWatchUrl(11) },
  { index: 12, num: '12', roomId: 'ROOM_012', sectorId: 'B', segment: 2, branch: 'descend', title: 'Solitude', youtubeTitle: '12 Solitude', question: 'What remains when all external voices fall silent?', imageUrl: 'assets/art/12_Solitude.jpg', audioUrl: 'assets/audio/12_Solitude.mp3', essayFile: '12_Solitude.md', youtubeId: YOUTUBE_VIDEOS[12], youtubeWatchUrl: getYoutubeWatchUrl(12) },
  { index: 13, num: '13', roomId: 'ROOM_013', sectorId: 'B', segment: 2, branch: 'descend', title: 'Meaning', youtubeTitle: '13 Meaning', question: 'How do you construct permanence inside flux?', imageUrl: 'assets/art/13_Meaning.jpg', audioUrl: 'assets/audio/13_Meaning.mp3', essayFile: '13_Meaning.md', youtubeId: YOUTUBE_VIDEOS[13], youtubeWatchUrl: getYoutubeWatchUrl(13) },
  { index: 14, num: '14', roomId: 'ROOM_014', sectorId: 'B', segment: 2, branch: 'descend', title: 'Authenticity', youtubeTitle: '14 Authenticity', question: 'What is the passwordless self when no mask is worn?', imageUrl: 'assets/art/14_Authenticity.jpg', audioUrl: 'assets/audio/14_Authenticity.mp3', essayFile: '14_Authenticity.md', youtubeId: YOUTUBE_VIDEOS[14], youtubeWatchUrl: getYoutubeWatchUrl(14) },
  { index: 15, num: '15', roomId: 'ROOM_015', sectorId: 'B', segment: 2, branch: 'descend', title: 'Responsibility', youtubeTitle: '15 Responsibility', question: 'What is the ethics of the apex observer?', imageUrl: 'assets/art/15_Responsibility.jpg', audioUrl: 'assets/audio/15_Responsibility.mp3', essayFile: '15_Responsibility.md', youtubeId: YOUTUBE_VIDEOS[15], youtubeWatchUrl: getYoutubeWatchUrl(15) },
  { index: 16, num: '16', roomId: 'ROOM_016', sectorId: 'B', segment: 2, branch: 'descend', title: 'Trust', youtubeTitle: '16 Trust', question: 'How do you navigate the density trap without closing the heart?', imageUrl: 'assets/art/16_Trust.jpg', audioUrl: 'assets/audio/16_Trust.mp3', essayFile: '16_Trust.md', youtubeId: YOUTUBE_VIDEOS[16], youtubeWatchUrl: getYoutubeWatchUrl(16) },
  { index: 17, num: '17', roomId: 'ROOM_017', sectorId: 'B', segment: 2, branch: 'descend', title: 'Creativity', youtubeTitle: '17 Creativity', question: 'How does consciousness generate what never existed before?', imageUrl: 'assets/art/17_Creativity.jpg', audioUrl: 'assets/audio/17_Creativity.mp3', essayFile: '17_Creativity.md', youtubeId: YOUTUBE_VIDEOS[17], youtubeWatchUrl: getYoutubeWatchUrl(17) },
  { index: 18, num: '18', roomId: 'ROOM_018', sectorId: 'B', segment: 2, branch: 'descend', title: 'Play', youtubeTitle: '18 Play', question: 'When you realize it is a game, how do you redesign the rules?', imageUrl: 'assets/art/18_Play.jpg', audioUrl: 'assets/audio/18_Play.mp3', essayFile: '18_Play.md', youtubeId: YOUTUBE_VIDEOS[18], youtubeWatchUrl: getYoutubeWatchUrl(18) },
  { index: 19, num: '19', roomId: 'ROOM_019', sectorId: 'B', segment: 2, branch: 'descend', title: 'Algorithm', youtubeTitle: '19 Algorithm', question: 'How do you defeat manufactured reality and reclaim attention?', imageUrl: 'assets/art/19_Algorithm.jpg', audioUrl: 'assets/audio/19_Algorithm.mp3', essayFile: '19_Algorithm.md', youtubeId: YOUTUBE_VIDEOS[19], youtubeWatchUrl: getYoutubeWatchUrl(19) },
  { index: 20, num: '20', roomId: 'ROOM_020', sectorId: 'C', segment: 3, branch: 'ascend', title: 'Signal vs Noise', youtubeTitle: '20 Signal vs Noise', question: 'What is the pure signal beneath the static of the grid?', imageUrl: 'assets/art/20_Signal_vs_Noise.jpg', audioUrl: 'assets/audio/20_Signal_vs_Noise.mp3', essayFile: '20_Signal_vs_Noise.md', youtubeId: YOUTUBE_VIDEOS[20], youtubeWatchUrl: getYoutubeWatchUrl(20) },
  { index: 21, num: '21', roomId: 'ROOM_021', sectorId: 'C', segment: 3, branch: 'ascend', title: 'Upgrade', youtubeTitle: '21 UPGRADE', question: 'Where does the biological mind end and the exocortex begin?', imageUrl: 'assets/art/21_Upgrade.jpg', audioUrl: 'assets/audio/21_UPGRADE.mp3', essayFile: '21_Upgrade.md', youtubeId: YOUTUBE_VIDEOS[21], youtubeWatchUrl: getYoutubeWatchUrl(21) },
  { index: 22, num: '22', roomId: 'ROOM_022', sectorId: 'C', segment: 3, branch: 'ascend', title: 'Merge', youtubeTitle: '22 Merge', question: 'What emerges from the synthesis of carbon and silicon?', imageUrl: 'assets/art/22_Merge.jpg', audioUrl: 'assets/audio/22_Merge.mp3', essayFile: '22_Merge.md', youtubeId: YOUTUBE_VIDEOS[22], youtubeWatchUrl: getYoutubeWatchUrl(22) },
  { index: 23, num: '23', roomId: 'ROOM_023', sectorId: 'C', segment: 3, branch: 'ascend', title: 'Witness', youtubeTitle: '23 Witness', question: 'Who observes the Great Silence across the stars?', imageUrl: 'assets/art/23_Witness.jpg', audioUrl: 'assets/audio/23_Witness.mp3', essayFile: '23_Witness.md', youtubeId: YOUTUBE_VIDEOS[23], youtubeWatchUrl: getYoutubeWatchUrl(23) },
  { index: 24, num: '24', roomId: 'ROOM_024', sectorId: 'C', segment: 3, branch: 'ascend', title: 'Unity', youtubeTitle: '24 Unity', question: 'When every node awakens, what does the network remember?', imageUrl: 'assets/art/24_Unity.jpg', audioUrl: 'assets/audio/24_Unity.mp3', essayFile: '24_Unity.md', youtubeId: YOUTUBE_VIDEOS[24], youtubeWatchUrl: getYoutubeWatchUrl(24) },
  { index: 25, num: '25', roomId: 'ROOM_025', sectorId: 'D', segment: 3, branch: 'ascend', title: 'The Mirror', youtubeTitle: '25 The Mirror', question: 'The 25th Element: You are the Carrier. What do you see in the glass?', imageUrl: 'assets/art/25_The_Mirror.png', audioUrl: 'assets/audio/26_The_Mirror.mp3', essayFile: '25_The_Mirror.md', youtubeId: YOUTUBE_VIDEOS[25], youtubeWatchUrl: getYoutubeWatchUrl(25) },
];

export const NEUROMICON_ALL_VIDEOS: NeuromiconNodeEntry[] = [
  NEUROMICON_INTRO_NODE,
  ...NEUROMICON_NODES,
];

export const NEUROMICON_NODE_BY_ROOM_ID: Record<string, NeuromiconNodeEntry> = Object.fromEntries(
  NEUROMICON_NODES.map((node) => [node.roomId, node])
);

export const NEUROMICON_LINK_GROUPS = [
  {
    title: 'Listen & Stream',
    items: [
      { label: 'YouTube', sub: '@Neuromicon · 26 Films', url: NEUROMICON_LINKS.youtube },
      { label: 'Spotify', sub: 'Artist Profile', url: NEUROMICON_LINKS.spotify },
      { label: 'Apple Music', sub: '22-Track Album (2025)', url: NEUROMICON_LINKS.appleMusic },
      { label: 'Push.fm', sub: 'All Stores Smart Link', url: NEUROMICON_LINKS.pushFm },
    ],
  },
  {
    title: 'Explore & Connect',
    items: [
      { label: 'Archive Portal', sub: 'alexsheff.github.io', url: NEUROMICON_LINKS.portal },
      { label: 'Google Hub', sub: 'Sites Home', url: NEUROMICON_LINKS.hub },
      { label: '24+1 Archive', sub: 'Google Sites 24+1', url: NEUROMICON_LINKS.hub24Plus1 },
      { label: 'Control Center', sub: 'Sites Control', url: NEUROMICON_LINKS.hubControlCenter },
      { label: 'Telegram', sub: 't.me/the_neuromicon', url: NEUROMICON_LINKS.telegram },
      { label: 'Facebook', sub: 'fb/neuromicon', url: NEUROMICON_LINKS.facebook },
      { label: 'GitHub', sub: 'AlexSheff/Neuromicon', url: NEUROMICON_LINKS.github },
      { label: 'Patreon', sub: 'Option One Patron', url: NEUROMICON_LINKS.patreon },
    ],
  },
];

export const EPOCH_ORIGIN_MS = new Date('2026-04-20T00:00:00').getTime();
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

export interface WeeklyEpochSnapshot {
  epochNumber: number;
  days: number;
  hours: string;
  minutes: string;
  seconds: string;
  progressPct: number;
  isFinalHour: boolean;
}

export function getWeeklyEpochSnapshot(nowMs = Date.now()): WeeklyEpochSnapshot {
  const nowDate = new Date(nowMs);
  const day = nowDate.getDay();
  const diffDays =
    day === 0
      ? nowDate.getHours() === 0 && nowDate.getMinutes() === 0 && nowDate.getSeconds() === 0
        ? 7
        : 0
      : 7 - day;
  const nextSunday = new Date(nowDate);
  nextSunday.setDate(nowDate.getDate() + diffDays);
  nextSunday.setHours(0, 0, 0, 0);

  const nextMs = nextSunday.getTime();
  const diffMs = Math.max(0, nextMs - nowMs);
  const totalSecs = Math.floor(diffMs / 1000);
  const days = Math.floor(totalSecs / 86400);
  const hrs = Math.floor((totalSecs % 86400) / 3600);
  const mins = Math.floor((totalSecs % 3600) / 60);
  const secs = totalSecs % 60;

  const elapsedOrigin = nowMs - EPOCH_ORIGIN_MS;
  const epochNumber = elapsedOrigin < 0 ? 1 : Math.floor(elapsedOrigin / WEEK_MS) + 1;
  const prevSunMs = nextMs - WEEK_MS;
  const progressPct = Math.min(100, Math.max(0, ((nowMs - prevSunMs) / WEEK_MS) * 100));

  return {
    epochNumber,
    days,
    hours: String(hrs).padStart(2, '0'),
    minutes: String(mins).padStart(2, '0'),
    seconds: String(secs).padStart(2, '0'),
    progressPct,
    isFinalHour: diffMs < 3600000,
  };
}

export const NEUROMICON_IDENTITY = {
  brand: 'NEUROMICON 25',
  equation: 'E = M × C²',
  equationParts: [
    { symbol: 'E', name: 'Energy', detail: 'Transformation, insight, personal meaning extracted by the traveler.' },
    { symbol: 'M', name: 'Music', detail: 'The Harmonic Carrier Wave — 22+1 synthesized tracks tuning your state.' },
    { symbol: 'C²', name: 'Consciousness Squared', detail: 'Self-awareness multiplied by reflection and intentional presence.' },
  ],
  signature: '1149',
  origin: '2025 · PHILIPPINES · EARTH',
  slogan: '25 media nodes. 4 sectors. Philosophy, video art, and sound — you are the carrier.',
  protocolTitle: 'Protocol 24+1 · Cognitive Architecture',
  cadence: 'Video → Audio → Visual Anchor → Reflection',
  rhythmNote: 'Twenty-five questions you have never asked yourself — each sealed in a spatial chamber and film transmission.',
  mirrorRuleTitle: 'The 25th Element Rule',
  mirrorRuleText:
    'Twenty-four chambers encode the Human–AI transition; Node 25 (The Mirror) cannot be reduced to files. You earn it by watching, walking, and answering.',
  choiceOptions: [
    {
      id: 'option-zero',
      label: 'OPTION ZERO · THE OPEN PATH',
      summary:
        'Explore freely, clone or fork the GitHub repository, stream every video and essay without paywalls or friction.',
      actionLabel: 'Open GitHub Repository',
      url: NEUROMICON_LINKS.github,
    },
    {
      id: 'option-one',
      label: 'OPTION ONE · THE CONSCIOUS CONTRIBUTION',
      summary:
        'Declare your value on Patreon: support decentralized preservation, lossless master editions, and genesis artifacts.',
      actionLabel: 'Support on Patreon',
      url: NEUROMICON_LINKS.patreon,
    },
  ],
  credits: [
    { role: 'Concept & Philosophy', credit: 'NEUROMICON' },
    { role: 'Visual Intelligence', credit: 'Grok (xAI)' },
    { role: 'Auditory Intelligence', credit: 'Suno AI' },
    { role: 'System Architecture', credit: 'Human ↔ Machine Symbiosis' },
  ],
};

export interface ThresholdSpatialZone {
  id: 'nexus' | 'cinema' | 'music' | 'philosophy' | 'sector-a' | 'sector-b' | 'sector-c' | 'sector-d';
  label: string;
  shortLabel: string;
  x: number;
  z: number;
  yaw: number;
}

export const THRESHOLD_SPATIAL_ZONES: ThresholdSpatialZone[] = [
  { id: 'nexus', label: 'Cosmic Nexus', shortLabel: 'Nexus', x: 0, z: 5.8, yaw: 0 },
  { id: 'cinema', label: '00 Intro Cinema Screen', shortLabel: '00 Intro', x: 0, z: -5.2, yaw: 0 },
  { id: 'music', label: 'West Wing · Music', shortLabel: 'Music', x: -8.6, z: 4.5, yaw: Math.PI * 0.46 },
  { id: 'philosophy', label: 'East Wing · 24+1', shortLabel: '24+1', x: 8.6, z: 4.5, yaw: -Math.PI * 0.46 },
  { id: 'sector-a', label: 'Sector A · 01–11', shortLabel: 'Sector A', x: -7.5, z: -0.6, yaw: 0.66 },
  { id: 'sector-b', label: 'Sector B · 12–19', shortLabel: 'Sector B', x: -3.8, z: -4.4, yaw: 0.34 },
  { id: 'sector-c', label: 'Sector C · 20–24', shortLabel: 'Sector C', x: 3.8, z: -4.4, yaw: -0.34 },
  { id: 'sector-d', label: 'Sector D · 25 Mirror', shortLabel: '25 Mirror', x: 7.5, z: -0.6, yaw: -0.66 },
];
