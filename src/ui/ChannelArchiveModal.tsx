import React, { useEffect, useState } from 'react';
import {
  ALL_CHANNEL_TRACK_WORLDS,
  APPLE_MUSIC_ALBUM,
  APPLE_MUSIC_ALBUM_META,
  CHANNEL_COLLECTION_BY_ID,
  CHANNEL_COLLECTIONS,
  getCollectionTracks,
  getWeeklyEpochSnapshot,
  NEUROMICON_IDENTITY,
  NEUROMICON_INTRO_NODE,
  NEUROMICON_LINK_GROUPS,
  NEUROMICON_NODES,
  NEUROMICON_SECTORS,
} from '../data/neuromiconCatalog';
import { HubRenderTelemetry } from '../engine/hubEngine';
import { Locale, t } from '../i18n/strings';
import { HubPlayerState, hubPlayerState } from '../state/playerState';
import { spatialAudioSystem } from '../systems/audio/spatialAudioSystem';
import { TheatreMediaMode } from './QuestTheatreModal';

export type ActiveObservatoryTab =
  | 'none'
  | 'archive'
  | 'journal'
  | 'music'
  | 'philosophy'
  | 'audio'
  | 'comfort';

interface ChannelArchiveModalProps {
  activeTab: ActiveObservatoryTab;
  onSelectTab: (tab: ActiveObservatoryTab) => void;
  onClose: () => void;
  hubState: HubPlayerState;
  telemetry: HubRenderTelemetry;
  activeChannel: string;
  onOpenTheatre: (videoIndex: number, mode?: TheatreMediaMode) => void;
  onOpenStandaloneVideo?: (worldId: string) => void;
  onEnterRoom: (roomId: string) => void;
  onEnterSector: (segment: 1 | 2 | 3) => void;
  onEnterGallery?: () => void;
  onEnterCollectionHall?: (collectionId: string) => void;
  onEnterMusicWorld?: (worldId: string) => void;
  onSyncPausePanel: () => void;
  onReplayAwakening: () => void;
}

export const ChannelArchiveModal: React.FC<ChannelArchiveModalProps> = ({
  activeTab,
  onSelectTab,
  onClose,
  hubState,
  telemetry,
  activeChannel,
  onOpenTheatre,
  onOpenStandaloneVideo,
  onEnterRoom,
  onEnterSector,
  onEnterGallery,
  onEnterCollectionHall,
  onEnterMusicWorld,
  onSyncPausePanel,
  onReplayAwakening,
}) => {
  const [sectorFilter, setSectorFilter] = useState<'ALL' | 'A' | 'B' | 'C' | 'D'>('ALL');
  const [selectedMapRoomId, setSelectedMapRoomId] = useState<string>('ROOM_001');
  const [selectedCollectionId, setSelectedCollectionId] = useState<string>('ALL');
  const [trackSearch, setTrackSearch] = useState<string>('');
  const [musicAlbumId, setMusicAlbumId] = useState<string>(
    CHANNEL_COLLECTIONS[0]?.id ?? 'quantum-reunion'
  );
  const [epoch, setEpoch] = useState(() => getWeeklyEpochSnapshot());
  const [nowPlayingTrack, setNowPlayingTrack] = useState<string>(() =>
    spatialAudioSystem.getCurrentTrackLabel()
  );
  const [radioDraft, setRadioDraft] = useState<string>('');
  const [callsignDraft, setCallsignDraft] = useState<string>(
    hubState.travelerCallsign ?? ''
  );
  const [stateDraft, setStateDraft] = useState<string>(
    hubState.travelerState ?? ''
  );

  const loc: Locale = hubState.locale ?? 'en';
  const isRu = loc === 'ru';

  useEffect(() => {
    if (activeTab === 'none') return;
    const id = window.setInterval(() => {
      setEpoch(getWeeklyEpochSnapshot());
    }, 1000);
    return () => window.clearInterval(id);
  }, [activeTab]);

  if (activeTab === 'none') return null;

  const stopProp = (e: React.SyntheticEvent) => {
    e.stopPropagation();
  };

  const playTransmission = (
    mp3Url: string,
    label: string,
    trackKey: string,
    baseHz = 110
  ) => {
    spatialAudioSystem.start();
    spatialAudioSystem.playRoomSoundtrack(mp3Url, baseHz, label);
    hubPlayerState.recordTrackHeard(trackKey);
    setNowPlayingTrack(label);
  };

  const filteredSectors =
    sectorFilter === 'ALL'
      ? NEUROMICON_SECTORS
      : NEUROMICON_SECTORS.filter((s) => s.id === sectorFilter);

  const channelMessages = hubState.radioChannels[activeChannel] ?? [];
  const selectedMapNode =
    NEUROMICON_NODES.find((n) => n.roomId === selectedMapRoomId) ??
    NEUROMICON_NODES[0];
  const selectedMapSector =
    NEUROMICON_SECTORS.find((s) => s.id === selectedMapNode.sectorId) ??
    NEUROMICON_SECTORS[0];

  const normalizedQuery = trackSearch.trim().toLowerCase();
  const baseCollectionTracks =
    selectedCollectionId === 'ALL'
      ? ALL_CHANNEL_TRACK_WORLDS
      : getCollectionTracks(selectedCollectionId);
  const filteredChannelTracks = normalizedQuery
    ? baseCollectionTracks.filter(
        (w) =>
          w.title.toLowerCase().includes(normalizedQuery) ||
          w.titleRu.toLowerCase().includes(normalizedQuery) ||
          (w.collectionTitle ?? '').toLowerCase().includes(normalizedQuery)
      )
    : baseCollectionTracks;
  const activeCollectionMeta =
    selectedCollectionId === 'ALL'
      ? null
      : CHANNEL_COLLECTION_BY_ID[selectedCollectionId] ?? null;
  const musicAlbumTracks = getCollectionTracks(musicAlbumId);

  const visitedCount = hubState.visitedRooms.length;
  const viewedArtCount = hubState.inspectedArtworks?.length ?? 0;
  const heardTrackCount = hubState.heardTracks?.length ?? 0;
  const inspectedObjCount = hubState.inspectedObjects?.length ?? 0;
  const completedCount = hubState.completedRooms.length;
  const codexEntries = hubState.discoveries.filter((d) =>
    d.startsWith('codex.entry.')
  );
  const mirrorEntries = Object.entries(hubState.identityChoices || {});
  const reflectionEntries = Object.entries(hubState.nodeReflections || {});

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Neuromicon 25 Observatory"
      onPointerDown={stopProp}
      onPointerUp={stopProp}
      onClick={onClose}
      className="fixed inset-0 z-40 flex items-start justify-center bg-[#020409]/94 p-3 sm:p-6 overflow-y-auto"
    >
      <div
        onClick={stopProp}
        className="w-full max-w-[1180px] my-auto rounded-lg border border-white/15 bg-[#060912] text-[#eef2f7] shadow-[0_32px_100px_rgba(0,0,0,0.94)] overflow-hidden flex flex-col"
      >
        {/* Top Observatory Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-5 py-3.5 border-b border-white/10 bg-[#04070e]">
          <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
            {(
              [
                { id: 'archive', label: t('nav.map', loc) },
                { id: 'journal', label: t('nav.journal', loc) },
                { id: 'music', label: t('nav.music', loc) },
                {
                  id: 'philosophy',
                  label: isRu ? '24+1 и ссылки' : '24+1 & Links',
                },
                { id: 'audio', label: isRu ? 'Микшер' : 'Audio Mixer' },
                { id: 'comfort', label: isRu ? 'Комфорт VR' : 'VR Comfort' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => onSelectTab(tab.id)}
                className={`px-3 py-1.5 rounded border transition-colors ${
                  activeTab === tab.id
                    ? 'bg-[#00d0ff] text-[#03060c] border-[#00d0ff] font-bold'
                    : 'bg-white/[0.04] text-[#bac6d8] border-white/12 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 font-mono text-[10px]">
            <button
              type="button"
              onClick={() =>
                hubPlayerState.setLocale(loc === 'en' ? 'ru' : 'en')
              }
              className="px-2.5 py-1.5 rounded border border-white/15 bg-white/[0.03] text-[#e5c158] hover:border-[#e5c158]"
            >
              {loc === 'en' ? 'EN / RU' : 'RU / EN'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded border border-white/20 bg-white/[0.04] text-[#dce4f0] hover:border-[#00d0ff] hover:text-white"
            >
              {`← ${t('nav.back_world', loc)}`}
            </button>
          </div>
        </div>

        {/* Body Content */}
        <div className="p-4 sm:p-7 max-h-[82vh] overflow-y-auto space-y-7">
          {/* TAB 1: COLLECTION MAP & 25 NODES */}
          {activeTab === 'archive' && (
            <div className="space-y-7">
              {/* Interactive Labyrinth Topology Map + Selected Node Spotlight */}
              <div className="grid grid-cols-1 lg:grid-cols-[1.25fr_1fr] gap-5 items-stretch">
                <div className="p-4 sm:p-5 rounded border border-white/12 bg-[#03060d] flex flex-col justify-between gap-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="font-mono text-[10px] tracking-[0.2em] text-[#00d0ff]">
                        {isRu
                          ? 'ТОПОЛОГИЯ ЛАБИРИНТА · 25 УЗЛОВ И 1149 ПЕРЕХОДОВ'
                          : 'LABYRINTH TOPOLOGY · 25 CORES & 1,149 NODES'}
                      </div>
                      <p className="text-xs text-[#9fb1c8] mt-0.5">
                        {isRu
                          ? 'Выберите любой узел на схеме или перейдите в 3D-галерею.'
                          : 'Select any node in the ring or step into the walkable 3D Exhibition Gallery.'}
                      </p>
                    </div>
                    {onEnterGallery && (
                      <button
                        type="button"
                        onClick={() => {
                          onEnterGallery();
                          onClose();
                        }}
                        className="px-3 py-1.5 rounded bg-[#e5c158] text-[#070a12] font-mono text-[10px] font-bold hover:bg-[#f2d681]"
                      >
                        {`${t('nav.gallery', loc)} ↗`}
                      </button>
                    )}
                  </div>

                  {/* Interactive SVG 25-Node Ring Graph */}
                  <div className="w-full flex items-center justify-center py-1">
                    <svg
                      viewBox="0 0 360 280"
                      className="w-full max-w-[460px] h-auto select-none"
                      aria-label="Neuromicon 25-Node Constellation Map"
                    >
                      {/* Outer 1149 Horizon Orbit */}
                      <circle
                        cx="180"
                        cy="140"
                        r="124"
                        fill="none"
                        stroke="rgba(255,255,255,0.08)"
                        strokeDasharray="3 4"
                      />
                      <circle
                        cx="180"
                        cy="140"
                        r="94"
                        fill="none"
                        stroke="rgba(255,255,255,0.14)"
                      />
                      <circle
                        cx="180"
                        cy="140"
                        r="32"
                        fill="rgba(0,208,255,0.07)"
                        stroke="rgba(0,208,255,0.4)"
                      />
                      <text
                        x="180"
                        y="137"
                        textAnchor="middle"
                        fill="#00d0ff"
                        fontSize="9"
                        fontFamily="monospace"
                        fontWeight="bold"
                      >
                        THRESHOLD
                      </text>
                      <text
                        x="180"
                        y="150"
                        textAnchor="middle"
                        fill="#9fb1c8"
                        fontSize="8"
                        fontFamily="monospace"
                      >
                        24 + 1
                      </text>

                      {/* 25 Connected Ring Nodes */}
                      {NEUROMICON_NODES.map((node, idx) => {
                        const angle =
                          (idx / NEUROMICON_NODES.length) * Math.PI * 2 -
                          Math.PI * 0.5;
                        const r = node.index === 25 ? 60 : 94;
                        const cx = 180 + Math.cos(angle) * r;
                        const cy = 140 + Math.sin(angle) * r;
                        const sec = NEUROMICON_SECTORS.find(
                          (s) => s.id === node.sectorId
                        );
                        const color = sec?.accentHex ?? '#00d0ff';
                        const isSelected = node.roomId === selectedMapRoomId;
                        const isVisited = hubState.visitedRooms.includes(
                          node.roomId
                        );
                        const isDone = hubState.completedRooms.includes(
                          node.roomId
                        );

                        return (
                          <g
                            key={node.roomId}
                            onClick={() => setSelectedMapRoomId(node.roomId)}
                            className="cursor-pointer"
                          >
                            <line
                              x1="180"
                              y1="140"
                              x2={cx}
                              y2={cy}
                              stroke={color}
                              strokeOpacity={isSelected ? 0.55 : 0.14}
                              strokeWidth={isSelected ? 1.5 : 0.8}
                            />
                            <circle
                              cx={cx}
                              cy={cy}
                              r={isSelected ? 9.5 : isDone || isVisited ? 7.2 : 5.6}
                              fill={
                                isDone
                                  ? '#27e08a'
                                  : isVisited
                                  ? color
                                  : '#0a0f1c'
                              }
                              stroke={isSelected ? '#ffffff' : color}
                              strokeWidth={isSelected ? 2 : 1.3}
                            />
                            <text
                              x={cx}
                              y={cy + 2.8}
                              textAnchor="middle"
                              fill={isDone || isVisited ? '#04070e' : '#e6edf7'}
                              fontSize="6.5"
                              fontFamily="monospace"
                              fontWeight="bold"
                            >
                              {node.num}
                            </text>
                          </g>
                        );
                      })}
                    </svg>
                  </div>
                </div>

                {/* Selected Node Card */}
                <div className="p-5 rounded border border-white/12 bg-[#04070e] flex flex-col justify-between gap-4">
                  <div className="flex items-start gap-4">
                    <img
                      src={selectedMapNode.imageUrl}
                      alt={selectedMapNode.title}
                      className="w-24 h-24 sm:w-28 sm:h-28 object-contain rounded border border-white/15 bg-[#020308] shrink-0"
                    />
                    <div className="min-w-0 space-y-1.5">
                      <div
                        className="font-mono text-[10px] font-bold tracking-[0.18em]"
                        style={{ color: selectedMapSector.accentHex }}
                      >
                        {`${selectedMapSector.code} · ${selectedMapNode.num}`}
                      </div>
                      <h3 className="font-display text-xl font-semibold text-white">
                        {selectedMapNode.title}
                      </h3>
                      <p className="text-xs text-[#c5d1e2] leading-relaxed">
                        {selectedMapNode.question}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/10 font-mono text-[10px]">
                    <button
                      type="button"
                      onClick={() =>
                        onOpenTheatre(selectedMapNode.index, 'artwork-audio')
                      }
                      className="px-3.5 py-2 rounded bg-[#00d0ff] text-[#03070e] font-bold hover:bg-[#5ce0ff]"
                    >
                      {isRu ? 'Картина и трек' : 'Inspect Art & Sound'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onEnterRoom(selectedMapNode.roomId);
                        onClose();
                      }}
                      className="px-3.5 py-2 rounded bg-[#e5c158] text-[#070a12] font-bold hover:bg-[#f2d681]"
                    >
                      {`${t('focus.enter_chamber', loc)} ↗`}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onOpenTheatre(NEUROMICON_INTRO_NODE.index, 'youtube')
                      }
                      className="px-3 py-2 rounded border border-white/15 text-[#dce4f0] hover:border-white/40"
                    >
                      ▶ 00 Intro
                    </button>
                  </div>
                </div>
              </div>

              {/* @Neuromicon 14 Album Halls & All 221 Track Worlds */}
              <section className="space-y-4">
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <div className="font-mono text-[10px] tracking-[0.2em] text-[#00d0ff]">
                      {isRu
                        ? `@NEUROMICON · ${CHANNEL_COLLECTIONS.length} АЛЬБОМОВ · ${ALL_CHANNEL_TRACK_WORLDS.length} 3D-МИРОВ`
                        : `@NEUROMICON · ${CHANNEL_COLLECTIONS.length} ALBUMS · ${ALL_CHANNEL_TRACK_WORLDS.length} 3D TRACK ROOMS`}
                    </div>
                    <p className="text-xs text-[#9fb1c8] mt-0.5">
                      {isRu
                        ? 'Войдите в любой 3D-зал альбома или откройте трек в 3D-комнате и встроенном видеоплеере.'
                        : 'Step into any 3D Album Collection Hall or open any track in its 3D world and video stage.'}
                    </p>
                  </div>

                  <input
                    type="search"
                    value={trackSearch}
                    onChange={(e) => setTrackSearch(e.target.value)}
                    placeholder={t('nav.search_tracks', loc)}
                    className="w-full sm:w-64 rounded border border-white/15 bg-[#03050b] px-3 py-1.5 text-xs text-white placeholder-[#5e6e85] focus:border-[#00d0ff] focus:outline-none"
                  />
                </div>

                {/* 14-Collection Filter Strip */}
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 font-mono text-[10px]">
                  <button
                    type="button"
                    onClick={() => setSelectedCollectionId('ALL')}
                    className={`shrink-0 px-3 py-1.5 rounded border transition-colors ${
                      selectedCollectionId === 'ALL'
                        ? 'bg-[#00d0ff] text-[#03070e] border-[#00d0ff] font-bold'
                        : 'bg-white/[0.03] text-[#b4c0d2] border-white/12 hover:text-white'
                    }`}
                  >
                    {isRu
                      ? `Все альбомы (${CHANNEL_COLLECTIONS.length})`
                      : `All Albums (${CHANNEL_COLLECTIONS.length})`}
                  </button>
                  {CHANNEL_COLLECTIONS.map((col) => {
                    const active = selectedCollectionId === col.id;
                    return (
                      <button
                        key={col.id}
                        type="button"
                        onClick={() => setSelectedCollectionId(col.id)}
                        className="shrink-0 px-3 py-1.5 rounded border transition-colors"
                        style={{
                          borderColor: active
                            ? col.palette[0]
                            : 'rgba(255,255,255,0.12)',
                          backgroundColor: active
                            ? `${col.palette[0]}24`
                            : 'rgba(255,255,255,0.025)',
                          color: active ? '#ffffff' : col.palette[0],
                          fontWeight: active ? 700 : 500,
                        }}
                      >
                        {`${col.symbol} ${isRu ? col.titleRu : col.title} · ${col.trackCount}`}
                      </button>
                    );
                  })}
                </div>

                {/* Selected Album Hall Banner */}
                {activeCollectionMeta && (
                  <div className="p-3.5 rounded border border-white/15 bg-[#040814] flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div
                        className="font-mono text-[10px] font-bold tracking-[0.18em]"
                        style={{ color: activeCollectionMeta.palette[0] }}
                      >
                        {`${activeCollectionMeta.symbol} ${
                          isRu ? '3D-ЗАЛ АЛЬБОМА' : '3D ALBUM HALL'
                        } · ${activeCollectionMeta.trackCount} TRACKS`}
                      </div>
                      <div className="font-display text-lg font-semibold text-white">
                        {isRu
                          ? activeCollectionMeta.titleRu
                          : activeCollectionMeta.title}
                      </div>
                      <div className="text-xs text-[#9fb1c8]">
                        {isRu
                          ? activeCollectionMeta.subtitleRu
                          : activeCollectionMeta.subtitle}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 font-mono text-[10px]">
                      {onOpenStandaloneVideo && (
                        <button
                          type="button"
                          onClick={() =>
                            onOpenStandaloneVideo(
                              activeCollectionMeta.featuredWorldId
                            )
                          }
                          className="px-3 py-2 rounded bg-[#00d0ff] text-[#03070e] font-bold hover:bg-[#5ce0ff]"
                        >
                          {`▶ ${t('nav.watch_in_game', loc)}`}
                        </button>
                      )}
                      {onEnterCollectionHall && (
                        <button
                          type="button"
                          onClick={() => {
                            onEnterCollectionHall(activeCollectionMeta.id);
                            onClose();
                          }}
                          className="px-3.5 py-2 rounded bg-[#e5c158] text-[#070a12] font-bold hover:bg-[#f2d681]"
                        >
                          {isRu ? 'Войти в зал альбома ↗' : 'Enter 3D Album Hall ↗'}
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {/* When ALL is active and no search filter, show all 14 walkable 3D Album Halls clearly first */}
                {selectedCollectionId === 'ALL' && !normalizedQuery && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2.5">
                    {CHANNEL_COLLECTIONS.map((col) => {
                      const colVisited = hubState.visitedCollections?.includes(col.id);
                      return (
                        <div
                          key={col.id}
                          className="p-3 rounded border border-white/12 bg-[#04070e] flex flex-col justify-between gap-2.5 hover:border-[#00d0ff]/55 transition-colors"
                        >
                          <div className="space-y-1">
                            <div className="flex items-center justify-between font-mono text-[10px]">
                              <span style={{ color: col.palette[0] }}>
                                {`${col.symbol} ${col.trackCount} TRACKS`}
                              </span>
                              {colVisited && (
                                <span className="text-[#27e08a]">✓</span>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() => setSelectedCollectionId(col.id)}
                              className="text-left font-display text-base font-semibold text-white hover:text-[#00d0ff] block w-full truncate"
                            >
                              {isRu ? col.titleRu : col.title}
                            </button>
                            <div className="text-[11px] text-[#9fb1c8] truncate">
                              {isRu ? col.subtitleRu : col.subtitle}
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 font-mono text-[10px]">
                            {onEnterCollectionHall && (
                              <button
                                type="button"
                                onClick={() => {
                                  onEnterCollectionHall(col.id);
                                  onClose();
                                }}
                                className="px-2.5 py-1.5 rounded bg-[#e5c158] text-[#070a12] font-bold hover:bg-[#f2d681]"
                              >
                                {isRu ? '3D-зал ↗' : '3D Hall ↗'}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setSelectedCollectionId(col.id)}
                              className="px-2.5 py-1.5 rounded border border-white/15 text-[#dce5f0] hover:border-[#00d0ff]"
                            >
                              {isRu ? 'Треки' : 'Tracks'}
                            </button>
                            {onOpenStandaloneVideo && (
                              <button
                                type="button"
                                onClick={() =>
                                  onOpenStandaloneVideo(col.featuredWorldId)
                                }
                                title={t('nav.watch_in_game', loc)}
                                className="ml-auto px-2 py-1.5 rounded border border-[#00d0ff]/45 text-[#00d0ff] hover:bg-[#00d0ff] hover:text-[#03070e]"
                              >
                                ▶
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Track Rooms List (Filtered by Collection and/or Search) */}
                {(selectedCollectionId !== 'ALL' || Boolean(normalizedQuery)) && (
                  <div className="space-y-2">
                    <div className="font-mono text-[10px] text-[#8fa1b8]">
                      {`${filteredChannelTracks.length} ${
                        isRu ? 'треков найдено' : 'tracks matching'
                      }`}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-[380px] overflow-y-auto pr-1">
                      {filteredChannelTracks.map((w) => {
                        const visited = hubState.visitedMusicWorlds?.includes(w.id);
                        return (
                          <div
                            key={w.id}
                            className="p-3 rounded border border-white/12 bg-[#04070e] flex flex-col justify-between gap-2.5 hover:border-[#00d0ff]/55 transition-colors"
                          >
                            <div className="space-y-0.5 min-w-0">
                              <div className="flex items-center justify-between font-mono text-[10px]">
                                <span
                                  style={{ color: w.palette[0] }}
                                  className="truncate"
                                >
                                  {`${w.symbol} ${
                                    isRu
                                      ? w.collectionTitleRu ?? ''
                                      : w.collectionTitle ?? ''
                                  }`}
                                </span>
                                {visited && (
                                  <span className="text-[#27e08a] shrink-0">✓</span>
                                )}
                              </div>
                              <div className="font-display text-sm font-semibold text-white truncate">
                                {`${String(w.trackNumber ?? 1).padStart(2, '0')} · ${
                                  isRu ? w.titleRu : w.title
                                }`}
                              </div>
                            </div>
                            <div className="flex items-center gap-2 font-mono text-[10px]">
                              {onOpenStandaloneVideo && (
                                <button
                                  type="button"
                                  onClick={() => onOpenStandaloneVideo(w.id)}
                                  className="px-2.5 py-1 rounded bg-[#00d0ff] text-[#03070e] font-bold hover:bg-[#5ce0ff]"
                                >
                                  {`▶ ${isRu ? 'Видео' : 'Watch'}`}
                                </button>
                              )}
                              {onEnterMusicWorld && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    onEnterMusicWorld(w.id);
                                    onClose();
                                  }}
                                  className="px-2.5 py-1 rounded border border-[#e5c158]/50 text-[#f5d98a] hover:bg-[#e5c158]/10"
                                >
                                  {isRu ? '3D-мир ↗' : '3D Room ↗'}
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </section>

              {/* Sector Filter Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-y border-white/10 py-3">
                <div className="flex flex-wrap items-center gap-2 font-mono text-[10px]">
                  <button
                    type="button"
                    onClick={() => setSectorFilter('ALL')}
                    className={`px-3 py-1.5 rounded border transition-colors ${
                      sectorFilter === 'ALL'
                        ? 'bg-white text-[#04070e] border-white font-bold'
                        : 'bg-white/[0.03] text-[#bac6d8] border-white/15 hover:text-white'
                    }`}
                  >
                    {isRu ? 'ВСЕ 25 УЗЛОВ' : 'ALL 25 NODES'}
                  </button>
                  {NEUROMICON_SECTORS.map((sec) => {
                    const active = sectorFilter === sec.id;
                    return (
                      <button
                        key={sec.id}
                        type="button"
                        onClick={() => setSectorFilter(sec.id)}
                        className="px-3 py-1.5 rounded border transition-colors"
                        style={{
                          borderColor: active
                            ? sec.accentHex
                            : 'rgba(255,255,255,0.14)',
                          backgroundColor: active
                            ? `${sec.accentHex}22`
                            : 'rgba(255,255,255,0.02)',
                          color: active ? '#ffffff' : sec.accentHex,
                          fontWeight: active ? 700 : 500,
                        }}
                      >
                        {`${sec.id} · ${sec.rangeLabel}`}
                      </button>
                    );
                  })}
                </div>
                <span className="font-mono text-[10px] text-[#8fa1b8]">
                  {isRu
                    ? 'Нажмите на карточку для фокуса или ↗ для входа'
                    : 'Click artwork to inspect · 3D ↗ to enter'}
                </span>
              </div>

              {/* Uncropped 25-Node Artwork Grid */}
              <div className="space-y-8">
                {filteredSectors.map((sec) => {
                  const nodes = NEUROMICON_NODES.filter(
                    (n) => n.sectorId === sec.id
                  );
                  return (
                    <section key={sec.id} className="space-y-4">
                      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-white/10 pb-3">
                        <div>
                          <div
                            className="font-mono text-[10px] font-bold tracking-[0.24em]"
                            style={{ color: sec.accentHex }}
                          >
                            {`${sec.code} · ${sec.rangeLabel}`}
                          </div>
                          <h3 className="font-display text-xl font-semibold text-white tracking-wide mt-0.5">
                            {sec.name}
                          </h3>
                          <p className="text-xs text-[#9fb1c8] mt-1">
                            {sec.summary}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            if (sec.directRoomId) {
                              onEnterRoom(sec.directRoomId);
                            } else {
                              onEnterSector(sec.segment);
                            }
                            onClose();
                          }}
                          className="px-3.5 py-1.5 rounded border border-white/20 bg-white/[0.04] font-mono text-[10px] text-white hover:border-[#e5c158]"
                        >
                          {sec.directRoomId
                            ? isRu
                              ? 'Войти в Зеркало ↗'
                              : 'Enter 3D Mirror ↗'
                            : isRu
                            ? `Войти в сектор ${sec.id} ↗`
                            : `Walk 3D Sector ${sec.id} ↗`}
                        </button>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
                        {nodes.map((node) => {
                          const completed = hubState.completedRooms.includes(
                            node.roomId
                          );
                          const visited = hubState.visitedRooms.includes(
                            node.roomId
                          );
                          return (
                            <div
                              key={node.roomId}
                              className="group relative rounded overflow-hidden border border-white/12 bg-[#04060d] hover:border-[#00d0ff] transition-colors flex flex-col"
                            >
                              <button
                                type="button"
                                onClick={() =>
                                  onOpenTheatre(node.index, 'artwork-audio')
                                }
                                className="block w-full text-left flex-1 flex flex-col"
                              >
                                <div className="aspect-[4/3] w-full bg-[#020308] flex items-center justify-center p-1.5">
                                  <img
                                    src={node.imageUrl}
                                    alt={`${node.num} ${node.title}`}
                                    loading="lazy"
                                    className="max-w-full max-h-full object-contain opacity-90 group-hover:opacity-100 transition-opacity"
                                  />
                                </div>
                                <div className="p-2.5 border-t border-white/10 space-y-0.5">
                                  <div className="flex items-center justify-between font-mono text-[10px]">
                                    <span style={{ color: sec.accentHex }}>
                                      {node.num}
                                    </span>
                                    <span className="text-[#dce5f0]">
                                      {completed
                                        ? '✓'
                                        : visited
                                        ? '◈'
                                        : ''}
                                    </span>
                                  </div>
                                  <div className="font-display text-sm font-semibold text-white truncate">
                                    {node.title}
                                  </div>
                                </div>
                              </button>

                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onEnterRoom(node.roomId);
                                  onClose();
                                }}
                                title={`Enter 3D Chamber ${node.num}`}
                                className="absolute top-2 right-2 px-2 py-1 rounded bg-[#050812]/90 border border-white/20 font-mono text-[9px] text-[#e5c158] opacity-90 sm:opacity-0 sm:group-hover:opacity-100 hover:border-[#e5c158] transition-opacity"
                              >
                                3D ↗
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </section>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 2: DISCOVERY JOURNAL */}
          {activeTab === 'journal' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
                <div>
                  <div className="font-mono text-[10px] tracking-[0.22em] text-[#00d0ff]">
                    {t('codex.title', loc)}
                  </div>
                  <h2 className="font-display text-2xl font-semibold text-white mt-1">
                    {hubState.travelerCallsign
                      ? `${hubState.travelerCallsign} · ${
                          hubState.travelerState || 'Traveler'
                        }`
                      : isRu
                      ? 'Путешественник лабиринта'
                      : 'Labyrinth Traveler'}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onReplayAwakening();
                    onClose();
                  }}
                  className="px-3.5 py-2 rounded border border-white/20 bg-white/[0.04] font-mono text-[10px] text-[#dce4f0] hover:border-[#e5c158]"
                >
                  {isRu ? '↺ Повторить пробуждение' : '↺ Replay 3D Awakening'}
                </button>
              </div>

              {/* Real Tracked Progress Metrics */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                {[
                  {
                    label: t('journal.visited', loc),
                    value: `${visitedCount} / 25`,
                    color: '#00d0ff',
                  },
                  {
                    label: t('journal.artworks', loc),
                    value: `${viewedArtCount} / 25`,
                    color: '#e5c158',
                  },
                  {
                    label: t('journal.tracks', loc),
                    value: `${heardTrackCount} / 26`,
                    color: '#27e08a',
                  },
                  {
                    label: t('journal.objects', loc),
                    value: `${inspectedObjCount}`,
                    color: '#b06bff',
                  },
                  {
                    label: t('journal.quests', loc),
                    value: `${completedCount} / 25`,
                    color: '#f5d98a',
                  },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className="p-4 rounded border border-white/12 bg-[#04070e]"
                  >
                    <div
                      className="font-mono text-xl font-bold"
                      style={{ color: stat.color }}
                    >
                      {stat.value}
                    </div>
                    <div className="text-xs text-[#9fb1c8] mt-1">
                      {stat.label}
                    </div>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Unlocked Lore & Mirror Identity Decisions */}
                <div className="space-y-4">
                  <h3 className="font-display text-lg text-[#e5c158]">
                    {isRu ? 'Открытия Кодекса' : 'Codex Entries'}
                  </h3>
                  {codexEntries.length === 0 ? (
                    <div className="p-4 rounded border border-white/10 bg-white/[0.02] text-xs text-[#9fb1c8]">
                      {isRu
                        ? 'Проходите через порталы, настраивайте артефакты и отражения зеркал, чтобы открыть записи Кодекса.'
                        : 'Walk through portals, attune relics, and inspect mirror reflections to unlock Codex entries.'}
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {codexEntries.map((key) => (
                        <div
                          key={key}
                          className="p-3 rounded border border-[#e5c158]/35 bg-white/[0.025] text-xs text-[#edf2f8]"
                        >
                          {t(key, loc) || key}
                        </div>
                      ))}
                    </div>
                  )}

                  {mirrorEntries.length > 0 && (
                    <div className="space-y-2 pt-2">
                      <h4 className="font-mono text-[10px] tracking-[0.18em] text-[#b06bff]">
                        {isRu ? 'РЕШЕНИЯ У ЗЕРКАЛА' : 'MIRROR IDENTITY CHOICES'}
                      </h4>
                      <div className="flex flex-wrap gap-2">
                        {mirrorEntries.map(([rId, choice]) => (
                          <div
                            key={rId}
                            className="px-3 py-1.5 rounded border border-white/15 bg-white/[0.03] font-mono text-[10px]"
                          >
                            <span className="text-[#9fb1c8] mr-2">{rId}</span>
                            <span
                              className={
                                choice === 'accept'
                                  ? 'text-[#27e08a] font-bold'
                                  : 'text-[#ff7676] font-bold'
                              }
                            >
                              {choice.toUpperCase()}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Personal Recorded Reflections */}
                <div className="space-y-4">
                  <h3 className="font-display text-lg text-[#00d0ff]">
                    {isRu ? 'Личные размышления' : 'Recorded Reflections'}
                  </h3>
                  {reflectionEntries.length === 0 ? (
                    <div className="p-4 rounded border border-white/10 bg-white/[0.02] text-xs text-[#9fb1c8]">
                      {isRu
                        ? 'Ответы на вопросы залов появятся здесь после записи в окне картины.'
                        : 'Your answers to chamber inquiries will appear here once recorded.'}
                    </div>
                  ) : (
                    <div className="space-y-2.5 max-h-72 overflow-y-auto">
                      {reflectionEntries.map(([rId, ref]) => (
                        <div
                          key={rId}
                          className="p-3.5 rounded border border-white/12 bg-[#04070e] space-y-1"
                        >
                          <div className="flex items-center justify-between font-mono text-[10px] text-[#00d0ff]">
                            <span>{rId}</span>
                            {ref.declaredValue && (
                              <span className="text-[#e5c158]">
                                {ref.declaredValue}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-[#eef3fa] leading-relaxed">
                            {ref.answer}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: MUSIC & 22-TRACK ALBUM */}
          {activeTab === 'music' && (
            <div className="grid grid-cols-1 lg:grid-cols-[1fr_1.1fr] gap-6">
              <div className="space-y-4">
                <div>
                  <div className="font-mono text-[10px] tracking-[0.22em] text-[#27e08a]">
                    M · HARMONIC CARRIER WAVE
                  </div>
                  <h2 className="font-display text-2xl font-semibold text-white mt-1">
                    {isRu
                      ? '26 студийных композиций'
                      : '26 In-World Studio Tracks'}
                  </h2>
                  <p className="text-xs text-[#a9b7ca] mt-1">
                    {isRu
                      ? 'Воспроизведение через 4-канальный WebAudio микшер внутри 3D мира.'
                      : 'Stream any chamber composition through the 4-bus WebAudio mixer.'}
                  </p>
                </div>

                <div className="p-4 rounded border border-[#27e08a]/35 bg-[#040912] flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-mono text-[10px] text-[#27e08a]">
                      ACTIVE AUDIO DECK
                    </div>
                    <div className="text-sm text-white font-medium truncate mt-0.5">
                      {nowPlayingTrack || spatialAudioSystem.getCurrentTrackLabel()}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      playTransmission(
                        'assets/audio/intro.mp3',
                        '00 · Neuromicon Intro',
                        'INTRO',
                        108
                      )
                    }
                    className="shrink-0 px-3.5 py-2 rounded bg-[#e5c158] text-[#060912] font-mono text-xs font-bold hover:bg-[#f2d681]"
                  >
                    ▶ 00 Intro
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {NEUROMICON_NODES.map((node) => {
                    const heard = hubState.heardTracks?.includes(node.roomId);
                    return (
                      <div
                        key={node.roomId}
                        className="p-2.5 rounded border border-white/10 bg-white/[0.025] flex items-center justify-between gap-2"
                      >
                        <button
                          type="button"
                          onClick={() =>
                            playTransmission(
                              node.audioUrl,
                              `${node.num} · ${node.title}`,
                              node.roomId,
                              108 + node.index * 4
                            )
                          }
                          className="min-w-0 text-left hover:text-[#e5c158]"
                        >
                          <span className="font-mono text-[10px] text-[#e5c158] mr-1.5">
                            {node.num}
                          </span>
                          <span className="text-xs text-[#edf2f8] truncate">
                            {node.title}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenTheatre(node.index, 'youtube')}
                          title={`Watch YouTube Video ${node.num}`}
                          className={`shrink-0 px-1.5 py-0.5 rounded border font-mono text-[9px] ${
                            heard
                              ? 'border-[#27e08a]/50 text-[#8df2c2]'
                              : 'border-white/15 text-[#00d0ff]'
                          }`}
                        >
                          YT
                        </button>
                      </div>
                    );
                  })}
                </div>

                {onOpenStandaloneVideo && (
                  <div className="pt-2 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-[10px] tracking-[0.2em] text-[#00d0ff]">
                        {isRu
                          ? `@NEUROMICON ВИДЕОМИРЫ (${ALL_CHANNEL_TRACK_WORLDS.length})`
                          : `@NEUROMICON VIDEO WORLDS (${ALL_CHANNEL_TRACK_WORLDS.length})`}
                      </span>
                      <select
                        value={musicAlbumId}
                        onChange={(e) => setMusicAlbumId(e.target.value)}
                        aria-label="Filter channel collection"
                        className="rounded border border-white/15 bg-[#03050b] px-2 py-1 font-mono text-[10px] text-white focus:border-[#00d0ff] focus:outline-none max-w-[220px]"
                      >
                        {CHANNEL_COLLECTIONS.map((col) => (
                          <option key={col.id} value={col.id}>
                            {`${col.symbol} ${isRu ? col.titleRu : col.title} (${col.trackCount})`}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-[240px] overflow-y-auto pr-1">
                      {musicAlbumTracks.map((w, idx) => (
                        <div
                          key={w.id}
                          className="p-2 rounded border border-white/12 bg-[#04070e] flex items-center justify-between gap-2 hover:border-[#00d0ff]/60"
                        >
                          <button
                            type="button"
                            onClick={() => onOpenStandaloneVideo(w.id)}
                            className="min-w-0 flex-1 text-left text-xs text-[#edf2f8] hover:text-[#00d0ff] truncate"
                          >
                            <span
                              className="font-mono text-[10px] mr-1.5"
                              style={{ color: w.palette[0] }}
                            >
                              {String(idx + 1).padStart(2, '0')}
                            </span>
                            {isRu ? w.titleRu : w.title}
                          </button>
                          <div className="flex items-center gap-1 shrink-0 font-mono text-[9px]">
                            <button
                              type="button"
                              onClick={() => onOpenStandaloneVideo(w.id)}
                              className="px-1.5 py-0.5 rounded bg-[#00d0ff]/15 text-[#00d0ff]"
                              title={t('nav.watch_in_game', loc)}
                            >
                              ▶
                            </button>
                            {onEnterMusicWorld && (
                              <button
                                type="button"
                                onClick={() => {
                                  onEnterMusicWorld(w.id);
                                  onClose();
                                }}
                                className="px-1.5 py-0.5 rounded border border-[#e5c158]/40 text-[#f5d98a]"
                                title="Enter 3D Track Room"
                              >
                                3D
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="space-y-4">
                <div>
                  <div className="font-mono text-[10px] tracking-[0.22em] text-[#e5c158]">
                    {`APPLE MUSIC ALBUM · ${APPLE_MUSIC_ALBUM_META.releaseDate}`}
                  </div>
                  <h3 className="font-display text-2xl font-semibold text-white mt-1">
                    {`${APPLE_MUSIC_ALBUM_META.title} (${APPLE_MUSIC_ALBUM_META.trackCount} Tracks)`}
                  </h3>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-[420px] overflow-y-auto pr-1">
                  {APPLE_MUSIC_ALBUM.map((track) => (
                    <a
                      key={track.index}
                      href={track.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded border border-white/10 bg-white/[0.025] hover:border-[#e5c158]/60 transition-colors"
                    >
                      <span className="truncate text-xs text-[#edf2f8]">
                        <span className="font-mono text-[10px] text-[#e5c158] mr-2">
                          {String(track.index).padStart(2, '0')}
                        </span>
                        {track.title}
                      </span>
                      <span className="font-mono text-[10px] text-[#9fb1c8] shrink-0">
                        {track.duration} ↗
                      </span>
                    </a>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: PROTOCOL 24+1, IDENTITY, LINKS & RADIO */}
          {activeTab === 'philosophy' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="space-y-5">
                <div className="p-4 rounded border border-[#00d0ff]/30 bg-[#040914] space-y-3">
                  <div className="font-mono text-[10px] tracking-[0.22em] text-[#00d0ff]">
                    {isRu ? 'ИДЕНТИФИКАЦИЯ ПУТНИКА' : 'CARRIER IDENTITY'}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      value={callsignDraft}
                      onChange={(e) => setCallsignDraft(e.target.value)}
                      placeholder={isRu ? 'Имя или позывной...' : 'Callsign or name...'}
                      className="rounded border border-white/15 bg-[#02040a] px-3 py-2 text-xs text-white focus:border-[#00d0ff] focus:outline-none"
                    />
                    <input
                      type="text"
                      value={stateDraft}
                      onChange={(e) => setStateDraft(e.target.value)}
                      placeholder={
                        isRu ? 'Внутреннее состояние...' : 'Current state...'
                      }
                      className="rounded border border-white/15 bg-[#02040a] px-3 py-2 text-xs text-white focus:border-[#00d0ff] focus:outline-none"
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-2 font-mono text-[10px]">
                    <button
                      type="button"
                      onClick={() => {
                        hubPlayerState.setTravelerIdentity(
                          callsignDraft,
                          stateDraft
                        );
                      }}
                      className="px-3.5 py-1.5 rounded bg-[#00d0ff] text-[#03070e] font-bold"
                    >
                      {isRu ? 'Сохранить' : 'Bind Identity'}
                    </button>
                    {hubState.travelerCallsign && (
                      <button
                        type="button"
                        onClick={() => {
                          hubPlayerState.resetTravelerIdentity();
                          setCallsignDraft('');
                          setStateDraft('');
                        }}
                        className="px-3 py-1.5 rounded border border-white/15 text-[#9fb1c8] hover:text-white"
                      >
                        {isRu ? 'Сбросить' : 'Reset'}
                      </button>
                    )}
                  </div>
                </div>

                <div className="p-4 rounded border border-white/12 bg-white/[0.025] space-y-3">
                  <div className="font-display text-lg font-semibold text-[#e5c158]">
                    {`${NEUROMICON_IDENTITY.equation} · ${NEUROMICON_IDENTITY.signature}`}
                  </div>
                  <p className="text-xs text-[#ced7e4]">
                    {NEUROMICON_IDENTITY.slogan}
                  </p>
                  <div className="space-y-2">
                    {NEUROMICON_IDENTITY.equationParts.map((part) => (
                      <div
                        key={part.symbol}
                        className="flex items-start gap-3 text-xs border-t border-white/10 pt-2"
                      >
                        <span className="font-display text-base font-bold text-[#00d0ff] w-8 shrink-0">
                          {part.symbol}
                        </span>
                        <div>
                          <div className="font-semibold text-white">
                            {part.name}
                          </div>
                          <div className="text-[#9fb1c8]">{part.detail}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="space-y-2.5">
                  {NEUROMICON_IDENTITY.choiceOptions.map((opt) => (
                    <div
                      key={opt.id}
                      className="p-3.5 rounded border border-white/12 bg-white/[0.025] space-y-2"
                    >
                      <div className="font-mono text-[10px] font-bold text-[#e5c158]">
                        {opt.label}
                      </div>
                      <p className="text-xs text-[#d1dbe8] leading-relaxed">
                        {opt.summary}
                      </p>
                      <a
                        href={opt.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-block px-3 py-1 rounded border border-[#00d0ff]/45 font-mono text-[10px] text-[#9adfff] hover:bg-[#00d0ff]/10"
                      >
                        {opt.actionLabel} ↗
                      </a>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-5">
                {NEUROMICON_LINK_GROUPS.map((grp) => (
                  <div key={grp.title} className="space-y-2">
                    <div className="font-mono text-[10px] tracking-[0.22em] text-[#9fb1c8] uppercase">
                      {grp.title}
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {grp.items.map((item) => (
                        <a
                          key={item.label}
                          href={item.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="p-3 rounded border border-white/12 bg-[#04070e] hover:border-[#00d0ff] transition-colors flex flex-col justify-between gap-1"
                        >
                          <span className="font-mono text-[10px] font-bold text-[#00d0ff]">
                            {item.label} ↗
                          </span>
                          <span className="text-xs text-[#dce4f0] truncate">
                            {item.sub}
                          </span>
                        </a>
                      ))}
                    </div>
                  </div>
                ))}

                <div className="p-4 rounded border border-white/12 bg-[#04070e] space-y-3">
                  <div className="font-mono text-[10px] tracking-[0.2em] text-[#e5c158]">
                    {`RADIO · ${activeChannel}`}
                  </div>
                  <div className="max-h-36 overflow-y-auto space-y-1.5">
                    {channelMessages.map((m, i) => (
                      <div
                        key={`${m.timestamp}-${i}`}
                        className="p-2 rounded border border-white/10 bg-white/[0.025] text-xs"
                      >
                        <div className="flex items-center justify-between font-mono text-[10px] text-[#00d0ff]">
                          <span>{m.author}</span>
                          <span>{m.timestamp}</span>
                        </div>
                        <p className="text-[#eef3fa] mt-0.5">{m.text}</p>
                      </div>
                    ))}
                  </div>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!radioDraft.trim()) return;
                      hubPlayerState.postRadioMessage(
                        activeChannel,
                        radioDraft.trim(),
                        hubState.travelerCallsign || 'TRAVELER'
                      );
                      setRadioDraft('');
                    }}
                    className="flex gap-2"
                  >
                    <input
                      type="text"
                      value={radioDraft}
                      onChange={(e) => setRadioDraft(e.target.value)}
                      placeholder={
                        isRu ? 'Отправить сигнал...' : 'Broadcast signal...'
                      }
                      className="flex-1 rounded border border-white/15 bg-black/60 px-3 py-1.5 text-xs text-white focus:border-[#00d0ff] focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="px-3.5 py-1.5 rounded bg-[#00d0ff] text-[#03070e] font-mono text-xs font-bold"
                    >
                      {isRu ? 'Отправить' : 'Send'}
                    </button>
                  </form>
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: 4-BUS AUDIO MIXER */}
          {activeTab === 'audio' && (
            <div className="max-w-xl mx-auto space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-xl text-[#e5c158]">
                  {isRu ? '4-канальный микшер WebAudio' : '4-Bus WebAudio Mixer'}
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    hubPlayerState.toggleAudioMuted();
                    onSyncPausePanel();
                  }}
                  className={`px-3 py-1.5 rounded font-mono text-xs border ${
                    hubState.audio.muted
                      ? 'bg-[#ff6b6b]/20 text-[#ff6b6b] border-[#ff6b6b]/50'
                      : 'bg-[#27e08a]/20 text-[#8df2c2] border-[#27e08a]/50'
                  }`}
                >
                  {hubState.audio.muted ? 'MUTED (M)' : 'ACTIVE (M)'}
                </button>
              </div>
              <div className="p-3 rounded border border-white/12 bg-white/[0.03] font-mono text-[11px] text-[#cfd9e6]">
                {spatialAudioSystem.getCurrentTrackLabel()}
              </div>
              {(
                [
                  { key: 'master', label: isRu ? 'Общая громкость ([ / ])' : 'Master Volume ([ / ])' },
                  { key: 'music', label: isRu ? 'Музыка зала' : 'Music Bus (Track)' },
                  { key: 'ambient', label: isRu ? 'Космический фон' : 'Ambient Bus' },
                  { key: 'sfx', label: isRu ? 'Эффекты и отклики' : 'Effects Bus (Chimes)' },
                  { key: 'voice', label: isRu ? 'Голос и радио' : 'Voice / Radio Bus' },
                ] as const
              ).map((bus) => (
                <div key={bus.key} className="space-y-1">
                  <div className="flex justify-between font-mono text-[11px] text-[#aebad0]">
                    <span>{bus.label}</span>
                    <span>{`${Math.round(hubState.audio[bus.key] * 100)}%`}</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.02}
                    value={hubState.audio[bus.key]}
                    onChange={(e) => {
                      hubPlayerState.setAudioVolume(
                        bus.key,
                        parseFloat(e.target.value)
                      );
                      onSyncPausePanel();
                    }}
                    className="w-full accent-[#00d0ff]"
                  />
                </div>
              ))}
            </div>
          )}

          {/* TAB 6: VR COMFORT, QUALITY & SKY ATTRIBUTION */}
          {activeTab === 'comfort' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="space-y-4">
                <h2 className="font-display text-xl text-[#e5c158]">
                  {isRu ? 'Комфорт VR и управление' : 'Comfort & WebXR Locomotion'}
                </h2>
                <div className="grid grid-cols-2 gap-2 font-mono text-xs">
                  {(['teleport', 'smooth'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => hubPlayerState.setComfortMode(m)}
                      className={`py-2 rounded border uppercase ${
                        hubState.comfort.locomotion === m
                          ? 'bg-[#00d0ff] text-[#03070e] border-[#00d0ff] font-bold'
                          : 'bg-white/[0.04] text-[#cfd9e6] border-white/15'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>

                <div className="flex items-center justify-between p-3 rounded border border-white/10 bg-white/[0.02]">
                  <span className="text-xs text-[#dce4f0]">
                    {isRu ? 'Положение (стоя / сидя)' : 'Posture (Standing / Seated)'}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      hubPlayerState.setSeatedPosture(!hubState.comfort.seated)
                    }
                    className="px-3 py-1 rounded border border-white/20 font-mono text-xs text-white"
                  >
                    {hubState.comfort.seated ? 'SEATED' : 'STANDING'}
                  </button>
                </div>

                <div className="flex items-center justify-between p-3 rounded border border-white/10 bg-white/[0.02]">
                  <span className="text-xs text-[#dce4f0]">
                    {isRu ? 'Шаг поворота (Q / E)' : 'Snap Turn Angle (Q / E)'}
                  </span>
                  <div className="flex gap-1.5 font-mono text-xs">
                    {([30, 45] as const).map((deg) => (
                      <button
                        key={deg}
                        type="button"
                        onClick={() => hubPlayerState.setSnapTurnDegrees(deg)}
                        className={`px-3 py-1 rounded border ${
                          hubState.snapTurnDegrees === deg
                            ? 'bg-[#e5c158] text-[#050810] border-[#e5c158] font-bold'
                            : 'border-white/15 text-[#c8d4e6]'
                        }`}
                      >
                        {`${deg}°`}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between p-3 rounded border border-white/10 bg-white/[0.02]">
                  <span className="text-xs text-[#dce4f0]">
                    {isRu ? 'Снижение движения' : 'Reduced Motion'}
                  </span>
                  <button
                    type="button"
                    onClick={() => hubPlayerState.toggleReducedMotion()}
                    className="px-3 py-1 rounded border border-white/20 font-mono text-xs text-white"
                  >
                    {hubState.comfort.reducedMotion ? 'ON' : 'OFF'}
                  </button>
                </div>

                <div className="flex items-center justify-between p-3 rounded border border-white/10 bg-white/[0.02]">
                  <span className="text-xs text-[#dce4f0]">
                    {isRu ? 'Субтитры звука' : 'Audio Captions'}
                  </span>
                  <button
                    type="button"
                    onClick={() => hubPlayerState.toggleCaptions()}
                    className="px-3 py-1 rounded border border-white/20 font-mono text-xs text-white"
                  >
                    {hubState.comfort.captions ? 'ON' : 'OFF'}
                  </button>
                </div>

                <div className="space-y-2">
                  <div className="font-mono text-[10px] text-[#9fb1c8]">
                    QUALITY TIER
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 font-mono text-[10px]">
                    {(
                      ['auto', 'quest', 'desktop-low', 'desktop-high'] as const
                    ).map((tier) => (
                      <button
                        key={tier}
                        type="button"
                        onClick={() => hubPlayerState.setQualityTier(tier)}
                        className={`py-1.5 rounded border uppercase ${
                          hubState.comfort.qualityTier === tier
                            ? 'bg-[#e5c158] text-[#050810] border-[#e5c158] font-bold'
                            : 'border-white/15 text-[#cfd9e6]'
                        }`}
                      >
                        {tier}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                <h3 className="font-display text-xl text-[#00d0ff]">
                  {isRu ? 'Астрономическое небо' : 'Sky Attribution & Epoch'}
                </h3>
                <div className="p-4 rounded border border-white/12 bg-white/[0.02] font-mono text-[11px] space-y-2 text-[#9fb1c8]">
                  <div className="text-[#e5c158]">
                    {`${telemetry.nebulaId} · ${telemetry.nebulaName}`}
                  </div>
                  <div>{`Credit: ${telemetry.nebulaCredit}`}</div>
                  <div>{`License: ${telemetry.nebulaLicense}`}</div>
                </div>

                <div className="p-4 rounded border border-white/12 bg-[#04070e] space-y-1.5 font-mono text-[11px]">
                  <div className="text-[#00d0ff]">{`EPOCH #${epoch.epochNumber}`}</div>
                  <div className="text-lg text-white font-bold tracking-widest">
                    {`${epoch.days}D : ${epoch.hours}H : ${epoch.minutes}M : ${epoch.seconds}S`}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
