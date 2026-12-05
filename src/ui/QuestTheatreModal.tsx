import React, { useEffect, useState } from 'react';
import { getBundledEssayText } from '../data/bundledEssays';
import {
  ALL_CHANNEL_TRACK_WORLDS,
  APPLE_MUSIC_ALBUM,
  CHANNEL_COLLECTIONS,
  getStandaloneWorldEmbedUrl,
  getTrackNeighborWorlds,
  getYoutubeEmbedUrl,
  getYoutubeWatchUrl,
  NEUROMICON_ALL_VIDEOS,
  NEUROMICON_LINKS,
  NEUROMICON_SECTORS,
  STANDALONE_WORLD_BY_ID,
  YOUTUBE_INTRO_ARCHIVE_ID,
  YOUTUBE_INTRO_HERO_ID,
} from '../data/neuromiconCatalog';
import { Locale, t } from '../i18n/strings';
import { HubPlayerState, hubPlayerState } from '../state/playerState';
import { spatialAudioSystem } from '../systems/audio/spatialAudioSystem';

export type TheatreMediaMode = 'artwork-audio' | 'youtube';

interface QuestTheatreModalProps {
  videoIndex: number | null;
  standaloneWorldId?: string | null;
  initialMediaMode?: TheatreMediaMode;
  hubState: HubPlayerState;
  engineIsPaused?: boolean;
  onSelectVideoIndex: (index: number) => void;
  onSelectStandaloneWorld?: (worldId: string) => void;
  onClose: () => void;
  onEnterRoom?: (roomId: string) => void;
  onEnterCollectionHall?: (collectionId: string) => void;
  onEnterMusicWorld?: (worldId: string) => void;
}

type TheatreTab = 'quest' | 'essay' | 'sound';

export const QuestTheatreModal: React.FC<QuestTheatreModalProps> = ({
  videoIndex,
  standaloneWorldId = null,
  initialMediaMode = 'artwork-audio',
  hubState,
  engineIsPaused = false,
  onSelectVideoIndex,
  onSelectStandaloneWorld,
  onClose,
  onEnterRoom,
  onEnterCollectionHall,
  onEnterMusicWorld,
}) => {
  const [activeTab, setActiveTab] = useState<TheatreTab>('quest');
  const [mediaMode, setMediaMode] = useState<TheatreMediaMode>(initialMediaMode);
  const [useAltIntro, setUseAltIntro] = useState<boolean>(false);
  const [answerDraft, setAnswerDraft] = useState<string>('');
  const [valueDraft, setValueDraft] = useState<string>('');
  const [savedNotice, setSavedNotice] = useState<boolean>(false);

  const loc: Locale = hubState.locale ?? 'en';
  const isRu = loc === 'ru';

  const standaloneWorld = standaloneWorldId
    ? STANDALONE_WORLD_BY_ID[standaloneWorldId] ?? ALL_CHANNEL_TRACK_WORLDS[0]
    : null;

  const node =
    !standaloneWorld && videoIndex !== null
      ? NEUROMICON_ALL_VIDEOS.find((n) => n.index === videoIndex) ??
        NEUROMICON_ALL_VIDEOS[0]
      : null;

  const isOpen = standaloneWorld !== null || node !== null;

  useEffect(() => {
    if (isOpen) {
      setMediaMode(initialMediaMode);
    }
  }, [isOpen, initialMediaMode, videoIndex, standaloneWorldId]);

  // Sync in-world audio when in artwork-audio mode (paused cleanly when watching YouTube)
  useEffect(() => {
    if (!isOpen) return;
    if (standaloneWorld) {
      if (mediaMode === 'artwork-audio' && !engineIsPaused) {
        spatialAudioSystem.resumeGameAudio();
        if (
          spatialAudioSystem.getCurrentMp3Url() !==
          standaloneWorld.audioFallbackUrl
        ) {
          spatialAudioSystem.start();
          spatialAudioSystem.playRoomSoundtrack(
            standaloneWorld.audioFallbackUrl,
            standaloneWorld.baseHz,
            `${standaloneWorld.symbol} ${standaloneWorld.title}`
          );
        }
        hubPlayerState.recordTrackHeard(`WORLD_${standaloneWorld.id}`);
      }
      return;
    }

    if (!node) return;
    if (node.index > 0) {
      hubPlayerState.recordArtworkViewed(node.roomId);
    }
    if (mediaMode === 'artwork-audio' && !engineIsPaused) {
      spatialAudioSystem.resumeGameAudio();
      if (spatialAudioSystem.getCurrentMp3Url() !== node.audioUrl) {
        spatialAudioSystem.start();
        spatialAudioSystem.playRoomSoundtrack(
          node.audioUrl,
          108 + node.index * 4,
          `${node.num} · ${node.title}`
        );
      }
      hubPlayerState.recordTrackHeard(node.index === 0 ? 'INTRO' : node.roomId);
    }
  }, [
    isOpen,
    standaloneWorld?.id,
    node?.index,
    node?.roomId,
    mediaMode,
    engineIsPaused,
  ]);

  // Pause in-world Three.js audio while watching YouTube iframe so audio never clashes
  useEffect(() => {
    if (!isOpen) return;
    if (mediaMode === 'youtube') {
      spatialAudioSystem.pauseGameAudio();
    } else if (!engineIsPaused) {
      spatialAudioSystem.resumeGameAudio();
    }
  }, [isOpen, mediaMode, engineIsPaused]);

  // Resume world audio cleanly when Theatre modal closes
  useEffect(() => {
    if (!isOpen) return;
    return () => {
      if (!engineIsPaused) {
        spatialAudioSystem.resumeGameAudio();
      }
    };
  }, [isOpen, engineIsPaused]);

  // Sync saved reflection when switching between nodes
  useEffect(() => {
    if (!node) return;
    const existing = hubState.nodeReflections?.[node.roomId];
    setAnswerDraft(existing?.answer ?? '');
    setValueDraft(existing?.declaredValue ?? '');
    setSavedNotice(false);
    setUseAltIntro(false);
  }, [node?.index, node?.roomId]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      } else if (e.key === 'ArrowRight') {
        if (standaloneWorld && onSelectStandaloneWorld) {
          const { next } = getTrackNeighborWorlds(standaloneWorld.id);
          onSelectStandaloneWorld(next.id);
        } else if (node) {
          const nextIdx = (node.index + 1) % NEUROMICON_ALL_VIDEOS.length;
          onSelectVideoIndex(nextIdx);
        }
      } else if (e.key === 'ArrowLeft') {
        if (standaloneWorld && onSelectStandaloneWorld) {
          const { prev } = getTrackNeighborWorlds(standaloneWorld.id);
          onSelectStandaloneWorld(prev.id);
        } else if (node) {
          const prevIdx =
            (node.index - 1 + NEUROMICON_ALL_VIDEOS.length) %
            NEUROMICON_ALL_VIDEOS.length;
          onSelectVideoIndex(prevIdx);
        }
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [
    isOpen,
    node,
    standaloneWorld,
    onClose,
    onSelectVideoIndex,
    onSelectStandaloneWorld,
  ]);

  const stopProp = (e: React.SyntheticEvent) => {
    e.stopPropagation();
  };

  // =========================================================================
  // STANDALONE MUSICAL WORLD IN-GAME VIDEO STAGE (ALL 14 ALBUMS / 221 TRACKS)
  // =========================================================================
  if (standaloneWorld) {
    const {
      prev: prevW,
      next: nextW,
      collection,
      siblings,
      indexInCollection,
    } = getTrackNeighborWorlds(standaloneWorld.id);
    const accentHex = standaloneWorld.palette[0];
    const embedUrl = getStandaloneWorldEmbedUrl(standaloneWorld, true);

    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Musical World: ${standaloneWorld.title}`}
        onPointerDown={stopProp}
        onPointerUp={stopProp}
        onClick={onClose}
        className="fixed inset-0 z-50 flex items-center justify-center bg-[#02040a]/96 p-3 sm:p-6 overflow-y-auto"
      >
        <div
          onClick={stopProp}
          className="w-full max-w-[1160px] rounded-lg border border-white/15 bg-[#070b14] text-[#eef2f7] shadow-[0_32px_100px_rgba(0,0,0,0.95)] overflow-hidden flex flex-col"
        >
          {/* Top Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-white/10 bg-[#04070e]">
            <div className="flex items-center gap-2 font-mono text-[10px]">
              <button
                type="button"
                onClick={() => setMediaMode('youtube')}
                className={`px-3 py-1.5 rounded border transition-colors ${
                  mediaMode === 'youtube'
                    ? 'bg-[#00d0ff] text-[#04070e] border-[#00d0ff] font-bold'
                    : 'bg-white/[0.04] text-[#b8c4d6] border-white/15 hover:text-white'
                }`}
              >
                {t('focus.youtube_film', loc)}
              </button>
              <button
                type="button"
                onClick={() => setMediaMode('artwork-audio')}
                className={`px-3 py-1.5 rounded border transition-colors ${
                  mediaMode === 'artwork-audio'
                    ? 'bg-[#e5c158] text-[#07090e] border-[#e5c158] font-bold'
                    : 'bg-white/[0.04] text-[#b8c4d6] border-white/15 hover:text-white'
                }`}
              >
                {isRu ? 'Атмосфера мира' : 'World Ambient'}
              </button>
            </div>

            <div className="flex items-center gap-2 font-mono text-[10px]">
              {onSelectStandaloneWorld && (
                <>
                  <button
                    type="button"
                    onClick={() => onSelectStandaloneWorld(prevW.id)}
                    className="px-2.5 py-1.5 rounded border border-white/15 bg-white/[0.03] text-[#d2dce8] hover:border-[#00d0ff]"
                    title={prevW.title}
                  >
                    {`← ${String(prevW.trackNumber ?? 1).padStart(2, '0')}`}
                  </button>
                  <span className="px-1 text-[#8fa1b8]">
                    {`${indexInCollection + 1} / ${siblings.length}`}
                  </span>
                  <button
                    type="button"
                    onClick={() => onSelectStandaloneWorld(nextW.id)}
                    className="px-2.5 py-1.5 rounded border border-white/15 bg-white/[0.03] text-[#d2dce8] hover:border-[#00d0ff]"
                    title={nextW.title}
                  >
                    {`${String(nextW.trackNumber ?? 1).padStart(2, '0')} →`}
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={onClose}
                className="px-3 py-1.5 rounded border border-white/20 bg-white/[0.04] text-[#dce5f0] hover:border-[#00d0ff] hover:text-white"
              >
                {`← ${t('nav.back_world', loc)}`}
              </button>
            </div>
          </div>

          {/* Main Video Stage + Collection/Track Details */}
          <div className="grid grid-cols-1 lg:grid-cols-[1.4fr_1fr]">
            <div className="bg-black border-b lg:border-b-0 lg:border-r border-white/10">
              {mediaMode === 'youtube' ? (
                <div className="relative w-full aspect-video bg-black">
                  <iframe
                    key={standaloneWorld.youtubeId}
                    src={embedUrl}
                    title={`Neuromicon — ${standaloneWorld.title}`}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                    allowFullScreen
                    className="absolute inset-0 w-full h-full border-0"
                  />
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center p-8 min-h-[340px] bg-[#04060d] text-center space-y-4">
                  <div
                    className="w-20 h-20 rounded-full border-2 flex items-center justify-center text-3xl"
                    style={{
                      borderColor: accentHex,
                      color: accentHex,
                      boxShadow: `0 0 36px ${accentHex}44`,
                    }}
                  >
                    {standaloneWorld.symbol}
                  </div>
                  <div className="font-mono text-xs text-[#cfd9e6]">
                    {isRu ? standaloneWorld.subtitleRu : standaloneWorld.subtitle}
                  </div>
                  <button
                    type="button"
                    onClick={() => setMediaMode('youtube')}
                    className="px-4 py-2 rounded bg-[#00d0ff] text-[#040812] font-mono text-xs font-bold hover:bg-[#5ce0ff]"
                  >
                    {`▶ ${t('nav.watch_in_game', loc)}`}
                  </button>
                </div>
              )}
            </div>

            <div className="p-5 flex flex-col justify-between gap-4 max-h-[80vh] overflow-y-auto">
              <div className="space-y-2.5">
                <div
                  className="font-mono text-[10px] font-bold tracking-[0.2em]"
                  style={{ color: accentHex }}
                >
                  {`${collection.symbol} ${
                    isRu ? collection.titleRu : collection.title
                  } · @NEUROMICON`}
                </div>
                <h2 className="font-display text-2xl font-semibold text-white">
                  {`${String(standaloneWorld.trackNumber ?? indexInCollection + 1).padStart(2, '0')} · ${
                    isRu ? standaloneWorld.titleRu : standaloneWorld.title
                  }`}
                </h2>
                <div className="font-mono text-xs text-[#9adfff]">
                  {isRu ? standaloneWorld.subtitleRu : standaloneWorld.subtitle}
                </div>
                <p className="text-xs text-[#ced8e8] leading-relaxed">
                  {isRu
                    ? standaloneWorld.descriptionRu
                    : standaloneWorld.description}
                </p>

                <div className="flex flex-wrap items-center gap-2 pt-2 font-mono text-[10px]">
                  {onEnterMusicWorld && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onEnterMusicWorld(standaloneWorld.id);
                      }}
                      className="px-3.5 py-2 rounded bg-[#e5c158] text-[#070a12] font-bold hover:bg-[#f2d681]"
                    >
                      {isRu ? 'Войти в 3D-комнату ↗' : 'Enter 3D Track Room ↗'}
                    </button>
                  )}
                  {onEnterCollectionHall && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onEnterCollectionHall(collection.id);
                      }}
                      className="px-3 py-2 rounded border border-[#00d0ff]/45 text-[#9adfff] hover:bg-[#00d0ff]/10"
                    >
                      {isRu ? 'Зал альбома ↗' : 'Album Hall ↗'}
                    </button>
                  )}
                  <a
                    href={standaloneWorld.youtubeWatchUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-2 rounded border border-white/20 bg-white/[0.04] text-[#dce5f0] hover:border-[#00d0ff]"
                  >
                    YouTube ↗
                  </a>
                </div>
              </div>

              {/* 14-Collection Switcher & Sibling Tracks in Collection */}
              {onSelectStandaloneWorld && (
                <div className="space-y-2.5 pt-3 border-t border-white/10">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="theatre-collection-select"
                      className="font-mono text-[10px] tracking-[0.14em] text-[#8fa1b8]"
                    >
                      {isRu ? 'АЛЬБОМ (14 / 221)' : 'ALBUM (14 / 221)'}
                    </label>
                    <select
                      id="theatre-collection-select"
                      value={collection.id}
                      onChange={(e) => {
                        const targetCol = CHANNEL_COLLECTIONS.find(
                          (c) => c.id === e.target.value
                        );
                        if (targetCol) {
                          onSelectStandaloneWorld(targetCol.featuredWorldId);
                        }
                      }}
                      className="rounded border border-white/15 bg-[#03050b] px-2.5 py-1 font-mono text-[11px] text-white focus:border-[#00d0ff] focus:outline-none max-w-[240px]"
                    >
                      {CHANNEL_COLLECTIONS.map((c) => (
                        <option key={c.id} value={c.id}>
                          {`${c.symbol} ${isRu ? c.titleRu : c.title} (${c.trackCount})`}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-[210px] overflow-y-auto pr-1">
                    {siblings.map((w, idx) => {
                      const active = w.id === standaloneWorld.id;
                      return (
                        <button
                          key={w.id}
                          type="button"
                          onClick={() => onSelectStandaloneWorld(w.id)}
                          title={w.title}
                          className={`px-2.5 py-1.5 rounded border font-mono text-[10px] text-left truncate transition-colors ${
                            active
                              ? 'bg-[#00d0ff] text-[#03060c] border-[#00d0ff] font-bold'
                              : 'bg-white/[0.03] text-[#b4c0d2] border-white/10 hover:border-white/30 hover:text-white'
                          }`}
                        >
                          {`${String(idx + 1).padStart(2, '0')} · ${
                            isRu ? w.titleRu : w.title
                          }`}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!node) return null;

  const sectorMeta =
    NEUROMICON_SECTORS.find((s) => s.id === node.sectorId) ??
    NEUROMICON_SECTORS[0];
  const accentHex = node.index === 0 ? '#00d0ff' : sectorMeta.accentHex;
  const effectiveYoutubeId =
    node.index === 0 && useAltIntro
      ? YOUTUBE_INTRO_ARCHIVE_ID
      : node.index === 0
      ? YOUTUBE_INTRO_HERO_ID
      : node.youtubeId;
  const embedUrl = getYoutubeEmbedUrl(node.index, true, effectiveYoutubeId);
  const watchUrl = getYoutubeWatchUrl(node.index, effectiveYoutubeId);
  const essayText =
    getBundledEssayText(node.essayFile) ||
    `${node.num} · ${node.title}\n\n${node.question}`;

  const matchedAlbumTrack =
    node.index > 0
      ? APPLE_MUSIC_ALBUM[(node.index - 1) % APPLE_MUSIC_ALBUM.length]
      : APPLE_MUSIC_ALBUM[0];

  const isCompleted =
    node.index > 0 && hubState.completedRooms.includes(node.roomId);
  const existingReflection = hubState.nodeReflections?.[node.roomId];
  const mirrorChoice =
    node.index > 0 ? hubState.identityChoices[node.roomId] : undefined;

  const prevIndex =
    (node.index - 1 + NEUROMICON_ALL_VIDEOS.length) %
    NEUROMICON_ALL_VIDEOS.length;
  const nextIndex = (node.index + 1) % NEUROMICON_ALL_VIDEOS.length;

  const handleSaveReflection = (e: React.FormEvent) => {
    e.preventDefault();
    if (!answerDraft.trim()) return;
    hubPlayerState.recordNodeReflection(node.roomId, answerDraft, valueDraft);
    setSavedNotice(true);
  };

  const handlePlayStudioAudio = () => {
    setMediaMode('artwork-audio');
    if (!engineIsPaused) {
      spatialAudioSystem.resumeGameAudio();
    }
    spatialAudioSystem.start();
    spatialAudioSystem.playRoomSoundtrack(
      node.audioUrl,
      108 + node.index * 4,
      `${node.num} · ${node.title}`
    );
    hubPlayerState.recordTrackHeard(node.index === 0 ? 'INTRO' : node.roomId);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Transmission ${node.num}: ${node.title}`}
      onPointerDown={stopProp}
      onPointerUp={stopProp}
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#02040a]/96 p-3 sm:p-6 overflow-y-auto"
    >
      <div
        onClick={stopProp}
        className="w-full max-w-[1200px] rounded-lg border border-white/15 bg-[#070b14] text-[#eef2f7] shadow-[0_32px_100px_rgba(0,0,0,0.95)] overflow-hidden grid grid-cols-1 lg:grid-cols-[1.25fr_1fr]"
      >
        {/* LEFT COLUMN: Uncropped Gallery Focus Stage or YouTube Film */}
        <div className="flex flex-col bg-[#03050b] border-b lg:border-b-0 lg:border-r border-white/10">
          {/* Top Mode & Stepper Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-white/10">
            <div className="flex items-center gap-1.5 font-mono text-[10px]">
              <button
                type="button"
                onClick={handlePlayStudioAudio}
                className={`px-3 py-1.5 rounded border transition-colors ${
                  mediaMode === 'artwork-audio'
                    ? 'bg-[#e5c158] text-[#07090e] border-[#e5c158] font-bold'
                    : 'bg-white/[0.04] text-[#b8c4d6] border-white/15 hover:text-white'
                }`}
              >
                {t('focus.artwork_audio', loc)}
              </button>
              <button
                type="button"
                onClick={() => setMediaMode('youtube')}
                className={`px-3 py-1.5 rounded border transition-colors ${
                  mediaMode === 'youtube'
                    ? 'bg-[#00d0ff] text-[#04070e] border-[#00d0ff] font-bold'
                    : 'bg-white/[0.04] text-[#b8c4d6] border-white/15 hover:text-white'
                }`}
              >
                {t('focus.youtube_film', loc)}
              </button>
              {node.index === 0 && mediaMode === 'youtube' && (
                <button
                  type="button"
                  onClick={() => setUseAltIntro((prev) => !prev)}
                  className="px-2.5 py-1.5 rounded border border-white/15 bg-white/[0.03] text-[#9fb1c8] hover:text-white"
                >
                  {useAltIntro ? 'Cut B · Gallery' : 'Cut A · Portal'}
                </button>
              )}
            </div>

            <div className="flex items-center gap-1.5 font-mono text-[10px]">
              <button
                type="button"
                onClick={() => onSelectVideoIndex(prevIndex)}
                className="px-2.5 py-1.5 rounded border border-white/15 bg-white/[0.03] text-[#d2dce8] hover:border-[#00d0ff]/60 hover:text-white"
                aria-label="Previous node"
              >
                ← {String(prevIndex).padStart(2, '0')}
              </button>
              <span className="px-2 text-[#8fa1b8]">
                {`${node.num} / 25`}
              </span>
              <button
                type="button"
                onClick={() => onSelectVideoIndex(nextIndex)}
                className="px-2.5 py-1.5 rounded border border-white/15 bg-white/[0.03] text-[#d2dce8] hover:border-[#00d0ff]/60 hover:text-white"
                aria-label="Next node"
              >
                {String(nextIndex).padStart(2, '0')} →
              </button>
            </div>
          </div>

          {/* Primary Visual Stage: Uncropped Artwork OR 16:9 YouTube */}
          {mediaMode === 'youtube' ? (
            <div className="relative w-full aspect-video bg-black">
              <iframe
                key={effectiveYoutubeId}
                src={embedUrl}
                title={`Neuromicon ${node.youtubeTitle}`}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
                className="absolute inset-0 w-full h-full border-0"
              />
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center p-4 sm:p-6 bg-[#04060d] min-h-[320px] sm:min-h-[420px]">
              <div className="w-full flex items-center justify-center">
                <img
                  src={node.imageUrl}
                  alt={node.title}
                  className="max-h-[48vh] w-auto max-w-full object-contain rounded border border-white/15 shadow-[0_20px_60px_rgba(0,0,0,0.85)] bg-[#020308]"
                />
              </div>
              <div className="mt-4 w-full flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-3">
                <div className="min-w-0">
                  <div
                    className="font-mono text-[10px] tracking-[0.18em]"
                    style={{ color: accentHex }}
                  >
                    {isRu ? 'ЗВУКОВАЯ ДОРОЖКА ЗАЛА' : 'SYNCED CHAMBER SOUNDTRACK'}
                  </div>
                  <div className="text-xs font-mono text-[#cfd9e6] truncate mt-0.5">
                    {node.audioUrl.split('/').pop()}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handlePlayStudioAudio}
                  className="shrink-0 px-3.5 py-1.5 rounded bg-[#e5c158] text-[#080b12] font-mono text-[11px] font-bold hover:bg-[#f1d47b]"
                >
                  {isRu ? '▶ Воспроизвести трек' : '▶ Play Studio Track'}
                </button>
              </div>
            </div>
          )}

          {/* Transport Actions & 00..25 Strip */}
          <div className="px-4 py-3 border-t border-white/10 space-y-2.5 mt-auto">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2 font-mono text-[10px]">
                {onEnterRoom && node.index > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onEnterRoom(node.roomId);
                    }}
                    className="px-3.5 py-1.5 rounded bg-[#e5c158] text-[#070a12] font-bold tracking-wider hover:bg-[#f2d681] transition-colors"
                  >
                    {`${t('focus.enter_chamber', loc)} ${node.num} ↗`}
                  </button>
                )}
                <a
                  href={watchUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 rounded border border-white/20 bg-white/[0.04] hover:border-[#00d0ff] text-[#dce5f0] font-bold tracking-wider transition-colors"
                >
                  ▶ YouTube ↗
                </a>
              </div>

              <span className="font-mono text-[10px] text-[#8fa1b8]">
                {`${hubState.completedRooms.length} / 25`}
              </span>
            </div>

            <div className="flex items-center gap-1 overflow-x-auto pb-1">
              {NEUROMICON_ALL_VIDEOS.map((item) => {
                const active = item.index === node.index;
                const done =
                  item.index > 0 &&
                  hubState.completedRooms.includes(item.roomId);
                return (
                  <button
                    key={item.num}
                    type="button"
                    onClick={() => onSelectVideoIndex(item.index)}
                    title={item.youtubeTitle}
                    className={`shrink-0 px-2 py-1 rounded font-mono text-[10px] border transition-colors ${
                      active
                        ? 'bg-[#00d0ff] text-[#03060d] border-[#00d0ff] font-bold'
                        : done
                        ? 'bg-[#27e08a]/12 text-[#8df2c2] border-[#27e08a]/40 hover:border-[#27e08a]'
                        : 'bg-white/[0.03] text-[#9fb1c8] border-white/10 hover:border-white/30 hover:text-white'
                    }`}
                  >
                    {item.num}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: Question, Unabridged Essay, Reflection & Sound */}
        <div className="flex flex-col max-h-[82vh] overflow-y-auto p-5 sm:p-6 space-y-5">
          <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-4">
            <div className="space-y-1">
              <div
                className="font-mono text-[10px] font-bold tracking-[0.22em]"
                style={{ color: accentHex }}
              >
                {node.index === 0
                  ? isRu
                    ? 'ВВЕДЕНИЕ · ТРАНСЛЯЦИЯ 00'
                    : 'CHANNEL INTRODUCTION · TRANSMISSION 00'
                  : `${sectorMeta.code} · ${sectorMeta.name.toUpperCase()}`}
              </div>
              <h2 className="font-display text-2xl font-semibold tracking-wide text-white">
                {`${node.num} — ${node.title}`}
              </h2>
              <p className="text-sm text-[#c8d4e6] leading-relaxed pt-1">
                {node.question}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="shrink-0 px-3 py-1.5 rounded border border-white/20 bg-white/[0.04] font-mono text-[10px] text-[#dce5f0] hover:border-[#00d0ff] hover:text-white"
            >
              {`← ${t('nav.back_world', loc)}`}
            </button>
          </div>

          {/* Sub-navigation Tabs */}
          <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
            {(
              [
                { id: 'quest', label: t('focus.tab_quest', loc) },
                { id: 'essay', label: t('focus.tab_essay', loc) },
                { id: 'sound', label: t('focus.tab_sound', loc) },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3 py-1.5 rounded border transition-colors ${
                  activeTab === tab.id
                    ? 'bg-white text-[#060912] border-white font-bold'
                    : 'bg-white/[0.04] text-[#b4c0d2] border-white/15 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {activeTab === 'quest' && (
            <div className="space-y-4">
              <div className="p-4 rounded border border-white/12 bg-white/[0.025] space-y-2">
                <div className="flex items-center justify-between font-mono text-[10px]">
                  <span style={{ color: accentHex }}>
                    {isCompleted
                      ? isRu
                        ? 'ОТВЕТ ЗАПИСАН'
                        : 'TRANSMISSION ANSWERED'
                      : isRu
                      ? 'ВОПРОС УЗЛА'
                      : 'CHAMBER INQUIRY'}
                  </span>
                  {hubState.travelerCallsign && (
                    <span className="text-[#9fb1c8]">
                      {`${hubState.travelerCallsign.toUpperCase()}`}
                    </span>
                  )}
                </div>
                <p className="text-sm text-[#eef3fa] leading-relaxed">
                  {isRu
                    ? 'Посмотрите картину, послушайте композицию и запишите ваш ответ. Каждый ответ сохраняется в личном Дневнике открытий.'
                    : 'Contemplate the artwork, listen to the chamber track, and record what shifts in your thinking inside your local Discovery Journal.'}
                </p>
              </div>

              <form onSubmit={handleSaveReflection} className="space-y-3">
                <div>
                  <label
                    htmlFor="quest-reflection-input"
                    className="block font-mono text-[10px] tracking-[0.16em] text-[#9adfff] mb-1.5"
                  >
                    {isRu ? 'ВАШ ОТВЕТ ИЛИ МЫСЛЬ' : 'YOUR ANSWER OR INSIGHT'}
                  </label>
                  <textarea
                    id="quest-reflection-input"
                    rows={4}
                    value={answerDraft}
                    onChange={(e) => {
                      setAnswerDraft(e.target.value);
                      setSavedNotice(false);
                    }}
                    placeholder={
                      isRu
                        ? 'Запишите своё размышление...'
                        : 'Record your reflection on this question...'
                    }
                    className="w-full rounded border border-white/15 bg-[#03050b] px-3.5 py-2.5 text-sm text-white placeholder-[#566378] focus:border-[#00d0ff] focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="quest-value-input"
                    className="block font-mono text-[10px] tracking-[0.16em] text-[#9adfff] mb-1.5"
                  >
                    {isRu
                      ? 'КЛЮЧЕВОЕ СЛОВО ИЛИ НАМЕРЕНИЕ (НЕОБЯЗАТЕЛЬНО)'
                      : 'INTENT OR RESONANCE NOTE (OPTIONAL)'}
                  </label>
                  <input
                    id="quest-value-input"
                    type="text"
                    value={valueDraft}
                    onChange={(e) => {
                      setValueDraft(e.target.value);
                      setSavedNotice(false);
                    }}
                    placeholder={
                      isRu
                        ? 'Слово или намерение...'
                        : 'A word, commitment, or symbolic value...'
                    }
                    className="w-full rounded border border-white/15 bg-[#03050b] px-3.5 py-2 text-sm text-white placeholder-[#566378] focus:border-[#00d0ff] focus:outline-none"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="submit"
                    className="px-5 py-2.5 rounded bg-[#00d0ff] text-[#03070f] font-mono text-xs font-bold tracking-[0.12em] hover:bg-[#5ce0ff] transition-colors"
                  >
                    {isRu ? 'Сохранить в дневник' : 'Save Signal to Journal'}
                  </button>

                  {node.index === 25 && (
                    <div className="flex items-center gap-1.5 font-mono text-[10px]">
                      <button
                        type="button"
                        onClick={() =>
                          hubPlayerState.recordMirrorChoice(node.roomId, 'accept')
                        }
                        className={`px-3 py-2 rounded border ${
                          mirrorChoice === 'accept'
                            ? 'bg-[#27e08a] text-[#040907] border-[#27e08a] font-bold'
                            : 'border-[#27e08a]/50 text-[#8df2c2]'
                        }`}
                      >
                        {isRu ? 'Принять Зеркало' : 'Accept Mirror'}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          hubPlayerState.recordMirrorChoice(node.roomId, 'reject')
                        }
                        className={`px-3 py-2 rounded border ${
                          mirrorChoice === 'reject'
                            ? 'bg-[#ff7676] text-[#090304] border-[#ff7676] font-bold'
                            : 'border-white/20 text-[#b8c4d6]'
                        }`}
                      >
                        {isRu ? 'Отклонить' : 'Reject'}
                      </button>
                    </div>
                  )}
                </div>

                {(savedNotice || existingReflection) && (
                  <div className="p-3 rounded border border-[#27e08a]/35 bg-[#27e08a]/10 font-mono text-[11px] text-[#aef5d3]">
                    {savedNotice
                      ? isRu
                        ? 'Сигнал сохранён локально. Запись добавлена в Дневник.'
                        : 'Signal recorded locally. Chamber unlocked in your Discovery Journal.'
                      : `${isRu ? 'Запись:' : 'Logged:'} "${existingReflection?.answer.slice(0, 120)}${
                          (existingReflection?.answer.length ?? 0) > 120 ? '…' : ''
                        }"`}
                  </div>
                )}
              </form>
            </div>
          )}

          {activeTab === 'essay' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between font-mono text-[10px] text-[#9fb1c8]">
                <span>{`content/art/${node.essayFile}`}</span>
                <button
                  type="button"
                  onClick={handlePlayStudioAudio}
                  className="text-[#e5c158] hover:underline"
                >
                  {isRu ? '▶ Слушать трек при чтении' : '▶ Play Paired MP3 While Reading'}
                </button>
              </div>
              <div className="p-4 rounded border border-white/12 bg-[#04060d] whitespace-pre-wrap font-sans text-sm leading-7 text-[#e9eef6]">
                {essayText}
              </div>
            </div>
          )}

          {activeTab === 'sound' && (
            <div className="space-y-4">
              <div className="p-4 rounded border border-white/12 bg-white/[0.025] space-y-2.5">
                <div className="font-mono text-[10px] text-[#e5c158] tracking-[0.18em]">
                  {isRu ? 'ЗВУКОВАЯ ДОРОЖКА ЗАЛА' : 'IN-WORLD CHAMBER SOUNDTRACK'}
                </div>
                <div className="font-display text-base text-white">
                  {node.audioUrl.split('/').pop()}
                </div>
                <button
                  type="button"
                  onClick={handlePlayStudioAudio}
                  className="px-4 py-2 rounded bg-[#e5c158] text-[#07090e] font-mono text-xs font-bold hover:bg-[#f2d681]"
                >
                  {isRu ? '▶ Включить картину и звук' : '▶ Switch to Artwork + Studio Track'}
                </button>
              </div>

              <div className="p-4 rounded border border-white/12 bg-white/[0.025] space-y-3">
                <div className="font-mono text-[10px] text-[#00d0ff] tracking-[0.18em]">
                  NEUROMICON ALBUM (2025 · 22 TRACKS)
                </div>
                <div className="text-sm text-[#e8eef7]">
                  {`${String(matchedAlbumTrack.index).padStart(
                    2,
                    '0'
                  )} · ${matchedAlbumTrack.title} (${matchedAlbumTrack.duration})`}
                </div>
                <div className="flex flex-wrap gap-2 font-mono text-[10px]">
                  <a
                    href={matchedAlbumTrack.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-1.5 rounded border border-[#e5c158]/50 text-[#f5d98a] hover:bg-[#e5c158]/10"
                  >
                    Apple Music ↗
                  </a>
                  <a
                    href={NEUROMICON_LINKS.spotify}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-1.5 rounded border border-[#27e08a]/50 text-[#8df2c2] hover:bg-[#27e08a]/10"
                  >
                    Spotify ↗
                  </a>
                  <a
                    href={NEUROMICON_LINKS.pushFm}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-1.5 rounded border border-[#00d0ff]/50 text-[#9adfff] hover:bg-[#00d0ff]/10"
                  >
                    Push.fm ↗
                  </a>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
