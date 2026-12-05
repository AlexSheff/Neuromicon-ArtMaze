/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import {
  ALL_CHANNEL_TRACK_WORLDS,
  CHANNEL_COLLECTION_BY_ID,
  CHANNEL_COLLECTIONS,
  getCollectionTracks,
  getWeeklyEpochSnapshot,
  NEUROMICON_IDENTITY,
  NEUROMICON_LINKS,
  NEUROMICON_SECTORS,
} from './data/neuromiconCatalog';
import { webxrManager } from './engine/xr/webxrManager';
import { Locale, t } from './i18n/strings';
import { onboardingFSM } from './onboarding/onboardingFSM';
import { HubPlayerState, hubPlayerState } from './state/playerState';
import { spatialAudioSystem } from './systems/audio/spatialAudioSystem';
import { playerStateStore } from './systems/state/playerStateStore';
import { PlayerState, VoidType } from './types/artmaze';
import { ActiveObservatoryTab } from './ui/ChannelArchiveModal';
import { LabyrinthViewport } from './ui/LabyrinthViewport';
import { QuestTheatreModal } from './ui/QuestTheatreModal';
import { RoomManifestsExplorer } from './ui/RoomManifestsExplorer';
import { RoomValidatorPanel } from './ui/RoomValidatorPanel';
import { TransformationProtocolPanel } from './ui/TransformationProtocolPanel';
import { WorldRegistryPanel } from './ui/WorldRegistryPanel';

type ActiveSection =
  | 'labyrinth'
  | 'protocol'
  | 'manifests'
  | 'registry'
  | 'validator';

const ENTRY_ECOSYSTEM_LINKS = [
  { label: 'YouTube @Neuromicon', url: NEUROMICON_LINKS.youtube },
  { label: 'Spotify', url: NEUROMICON_LINKS.spotify },
  { label: 'Apple Music', url: NEUROMICON_LINKS.appleMusic },
  { label: 'Push.fm', url: NEUROMICON_LINKS.pushFm },
  { label: 'Portal', url: NEUROMICON_LINKS.portal },
  { label: 'Telegram', url: NEUROMICON_LINKS.telegram },
  { label: 'GitHub', url: NEUROMICON_LINKS.github },
  { label: 'Patreon', url: NEUROMICON_LINKS.patreon },
];

export default function App() {
  const [hasEnteredWorld, setHasEnteredWorld] = useState<boolean>(false);
  const [initialObservatoryTab, setInitialObservatoryTab] =
    useState<ActiveObservatoryTab>('none');
  const [entryTheatreIndex, setEntryTheatreIndex] = useState<number | null>(
    null
  );
  const [entryWorldVideoId, setEntryWorldVideoId] = useState<string | null>(
    null
  );
  const [initialAutoplaySpatial, setInitialAutoplaySpatial] =
    useState<boolean>(false);
  const [entryAsideTab, setEntryAsideTab] = useState<'worlds' | 'sectors'>(
    'worlds'
  );
  const [selectedEntryCollectionId, setSelectedEntryCollectionId] = useState<string>(
    CHANNEL_COLLECTIONS[0]?.id ?? 'quantum-reunion'
  );
  const [vrSupported, setVrSupported] = useState<boolean>(false);
  const [activeSection, setActiveSection] =
    useState<ActiveSection>('labyrinth');
  const [playerState, setPlayerState] = useState<PlayerState>(() =>
    playerStateStore.getState()
  );
  const [hubState, setHubState] = useState<HubPlayerState>(() =>
    hubPlayerState.getState()
  );
  const [epoch, setEpoch] = useState(() => getWeeklyEpochSnapshot());
  const [showIdentityForm, setShowIdentityForm] = useState<boolean>(false);
  const [callsignDraft, setCallsignDraft] = useState<string>(
    () => hubPlayerState.getState().travelerCallsign ?? ''
  );
  const [stateDraft, setStateDraft] = useState<string>(
    () => hubPlayerState.getState().travelerState ?? ''
  );

  const loc: Locale = hubState.locale ?? 'en';
  const isRu = loc === 'ru';

  useEffect(() => {
    void webxrManager.checkSupport().then((supported) => {
      setVrSupported(supported);
    });
    const offPlayer = playerStateStore.subscribe((next) => {
      setPlayerState(next);
    });
    const offHub = hubPlayerState.subscribe((next) => {
      setHubState(next);
    });
    return () => {
      offPlayer();
      offHub();
    };
  }, []);

  useEffect(() => {
    if (hasEnteredWorld) return;
    const id = window.setInterval(() => {
      setEpoch(getWeeklyEpochSnapshot());
    }, 1000);
    return () => window.clearInterval(id);
  }, [hasEnteredWorld]);

  const handleEnterWorld = async (
    startVR: boolean,
    openTab: ActiveObservatoryTab = 'none'
  ) => {
    spatialAudioSystem.start();
    onboardingFSM.startFromEntryGesture();
    setInitialObservatoryTab(openTab);
    setHasEnteredWorld(true);
    if (startVR) {
      await webxrManager.toggleVRSession();
    }
  };

  const handleEnterGallery = () => {
    spatialAudioSystem.start();
    onboardingFSM.startFromEntryGesture();
    hubPlayerState.enterGallery();
    setInitialObservatoryTab('none');
    setHasEnteredWorld(true);
    setActiveSection('labyrinth');
  };

  const handleEnterRoom = (roomId: string) => {
    spatialAudioSystem.start();
    onboardingFSM.startFromEntryGesture();
    hubPlayerState.enterRoom(roomId);
    setInitialObservatoryTab('none');
    setHasEnteredWorld(true);
    setActiveSection('labyrinth');
  };

  const handleEnterSectorFromLanding = (
    sector: (typeof NEUROMICON_SECTORS)[number]
  ) => {
    spatialAudioSystem.start();
    onboardingFSM.startFromEntryGesture();
    if (sector.directRoomId) {
      hubPlayerState.enterRoom(sector.directRoomId);
    } else {
      hubPlayerState.setCorridorSegment(sector.branch, sector.segment);
    }
    setInitialObservatoryTab('none');
    setHasEnteredWorld(true);
    setActiveSection('labyrinth');
  };

  const handleEnterCollectionHall = (collectionId: string) => {
    spatialAudioSystem.start();
    onboardingFSM.startFromEntryGesture();
    hubPlayerState.enterCollectionHall(collectionId);
    setInitialObservatoryTab('none');
    setHasEnteredWorld(true);
    setActiveSection('labyrinth');
  };

  const handleEnterMusicWorldFromLanding = (
    worldId: string,
    autoplayIn3D = false
  ) => {
    spatialAudioSystem.start();
    onboardingFSM.startFromEntryGesture();
    hubPlayerState.enterMusicWorld(worldId);
    setInitialObservatoryTab('none');
    setInitialAutoplaySpatial(autoplayIn3D);
    setHasEnteredWorld(true);
    setActiveSection('labyrinth');
  };

  const handleEnterVoid = (voidType: VoidType) => {
    hubPlayerState.enterVoidFallback(`VOID_${voidType.toUpperCase()}`);
    setActiveSection('labyrinth');
  };

  const handleBindIdentity = (e: React.FormEvent) => {
    e.preventDefault();
    hubPlayerState.setTravelerIdentity(callsignDraft, stateDraft);
    setShowIdentityForm(false);
  };

  return (
    <div className="fixed inset-0 w-screen h-screen overflow-hidden bg-[#03050a] text-[#e8e2d5] flex flex-col">
      {!hasEnteredWorld && (
        <div className="artmaze-entry fixed inset-0 z-50 text-[#f3ede2] select-none overflow-y-auto">
          <div className="artmaze-entry__grid pointer-events-none absolute inset-0" />
          <div className="artmaze-entry__glow artmaze-entry__glow--gold pointer-events-none absolute" />
          <div className="artmaze-entry__glow artmaze-entry__glow--blue pointer-events-none absolute" />

          <div className="relative z-10 mx-auto flex min-h-full w-full max-w-[1360px] flex-col px-5 py-5 sm:px-10 sm:py-7 lg:px-16">
            {/* Minimal Top Header */}
            <header className="space-y-3 border-b border-white/10 pb-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3.5">
                  <span className="artmaze-entry__sigil grid size-10 place-items-center rounded-full border border-[#00d0ff]/50 text-lg text-[#00d0ff]">
                    ◈
                  </span>
                  <div>
                    <div className="font-mono text-[11px] font-semibold tracking-[0.24em] text-[#f0e9dc]">
                      {NEUROMICON_IDENTITY.brand}
                    </div>
                    <div className="mt-0.5 font-mono text-[10px] tracking-[0.18em] text-[#9fb1c8]">
                      {`${NEUROMICON_IDENTITY.equation} · ${NEUROMICON_IDENTITY.signature}`}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 font-mono text-[10px]">
                  <div className="hidden sm:flex items-center gap-2 rounded border border-white/12 bg-[#040812] px-3 py-1.5">
                    <span className="text-[#00d0ff]">{`EPOCH #${epoch.epochNumber}`}</span>
                    <span className="text-white/25">·</span>
                    <span className="text-[#e6edf7]">
                      {`${epoch.days}D ${epoch.hours}:${epoch.minutes}:${epoch.seconds}`}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      hubPlayerState.setLocale(loc === 'en' ? 'ru' : 'en')
                    }
                    className="rounded border border-white/15 bg-[#040812] px-3 py-1.5 text-[#e5c158] hover:border-[#e5c158]"
                  >
                    {loc === 'en' ? 'EN / RU' : 'RU / EN'}
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowIdentityForm((prev) => !prev)}
                    className="rounded border border-[#e5c158]/45 bg-[#040812] px-3 py-1.5 text-[#f5d98a] hover:border-[#e5c158] transition-colors"
                  >
                    {hubState.travelerCallsign
                      ? hubState.travelerCallsign.toUpperCase()
                      : isRu
                      ? 'КТО ВЫ?'
                      : 'CARRIER ID'}
                  </button>
                </div>
              </div>

              {showIdentityForm && (
                <form
                  onSubmit={handleBindIdentity}
                  className="flex flex-wrap items-center gap-2 rounded border border-[#00d0ff]/35 bg-[#040812] p-3"
                >
                  <input
                    type="text"
                    value={callsignDraft}
                    onChange={(e) => setCallsignDraft(e.target.value)}
                    placeholder={
                      isRu ? 'Имя или позывной...' : 'Callsign or name...'
                    }
                    className="min-w-[160px] flex-1 rounded border border-white/15 bg-black/60 px-3 py-1.5 text-xs text-white focus:border-[#00d0ff] focus:outline-none"
                  />
                  <input
                    type="text"
                    value={stateDraft}
                    onChange={(e) => setStateDraft(e.target.value)}
                    placeholder={
                      isRu ? 'Текущее состояние...' : 'Current state...'
                    }
                    className="min-w-[160px] flex-1 rounded border border-white/15 bg-black/60 px-3 py-1.5 text-xs text-white focus:border-[#00d0ff] focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="rounded bg-[#00d0ff] px-4 py-1.5 font-mono text-[10px] font-bold tracking-wider text-[#03070e]"
                  >
                    {isRu ? 'СОХРАНИТЬ' : 'BIND CARRIER'}
                  </button>
                  {hubState.travelerCallsign && (
                    <button
                      type="button"
                      onClick={() => {
                        hubPlayerState.resetTravelerIdentity();
                        setCallsignDraft('');
                        setStateDraft('');
                        setShowIdentityForm(false);
                      }}
                      className="rounded border border-white/15 px-3 py-1.5 font-mono text-[10px] text-[#9fb1c8] hover:text-white"
                    >
                      {isRu ? 'СБРОСИТЬ' : 'RESET'}
                    </button>
                  )}
                </form>
              )}
            </header>

            {/* Main Hero + Compact Sector Card */}
            <div className="grid flex-1 items-center gap-10 py-8 lg:grid-cols-[minmax(0,1fr)_minmax(300px,400px)] lg:gap-14">
              <section className="max-w-2xl">
                <p className="mb-4 font-mono text-[10px] font-semibold tracking-[0.24em] text-[#00d0ff]">
                  PROTOCOL 24+1 · WEBXR &amp; 3D UNIVERSE
                </p>
                <h1 className="font-display text-[clamp(2.8rem,8vw,6.2rem)] font-medium leading-[0.88] tracking-[0.035em] text-[#f7f2e9]">
                  NEURO<span className="text-[#00d0ff]">MICON</span>
                </h1>
                <p className="mt-5 max-w-lg text-base leading-7 text-[#c6cedb]">
                  {t('entry.subtitle', loc)}
                </p>

                <div className="mt-8 flex flex-wrap items-center gap-3">
                  <button
                    onClick={() => void handleEnterWorld(false, 'none')}
                    className="group inline-flex min-h-12 items-center gap-4 rounded-md bg-[#00d0ff] px-6 font-mono text-xs font-bold tracking-[0.12em] text-[#03070e] shadow-[0_8px_32px_rgba(0,208,255,0.2)] transition hover:-translate-y-0.5 hover:bg-[#5ce0ff]"
                  >
                    {t('entry.enter_world', loc).toUpperCase()}
                    <span aria-hidden="true">↗</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleEnterGallery}
                    className="inline-flex min-h-12 items-center gap-2 rounded-md border border-[#e5c158]/55 bg-[#070b14] px-5 font-mono text-xs font-semibold tracking-[0.1em] text-[#f5d98a] transition hover:border-[#e5c158]"
                  >
                    {`◈ ${t('entry.enter_gallery', loc).toUpperCase()}`}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setInitialAutoplaySpatial(true);
                      void handleEnterWorld(false, 'none');
                    }}
                    className="inline-flex min-h-12 items-center gap-2 rounded-md border border-white/20 bg-[#070b14] px-4 font-mono text-xs font-semibold text-white transition hover:border-[#00d0ff]"
                  >
                    {`▶ ${t('entry.watch_intro', loc)}`}
                  </button>

                  {vrSupported && (
                    <button
                      onClick={() => void handleEnterWorld(true, 'none')}
                      className="inline-flex min-h-12 items-center gap-2 rounded-md border border-[#27e08a]/50 px-4 font-mono text-xs font-semibold text-[#8df2c2] transition hover:border-[#27e08a]"
                    >
                      {`VR`}
                    </button>
                  )}
                </div>

                <div className="mt-7 flex flex-wrap gap-x-5 gap-y-1 font-mono text-[10px] text-[#8fa1b8]">
                  <span>{isRu ? 'WASD · Шаг' : 'WASD · Walk'}</span>
                  <span>{isRu ? 'Мышь / свайп · Обзор' : 'Drag · Look'}</span>
                  <span>
                    {isRu
                      ? 'Клик · Картина или портал'
                      : 'Click · Artwork or Portal'}
                  </span>
                </div>
              </section>

              <aside
                className="relative mx-auto w-full max-w-[420px] rounded-lg border border-white/12 bg-[#060913]/92 p-5"
                aria-label="Neuromicon universe portals"
              >
                <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setEntryAsideTab('worlds')}
                      className={`px-2.5 py-1 rounded border transition-colors ${
                        entryAsideTab === 'worlds'
                          ? 'bg-[#00d0ff] text-[#03070e] border-[#00d0ff] font-bold'
                          : 'border-white/15 text-[#9fb1c8] hover:text-white'
                      }`}
                    >
                      {isRu
                        ? `Альбомы · ${CHANNEL_COLLECTIONS.length}`
                        : `Albums · ${CHANNEL_COLLECTIONS.length}`}
                    </button>
                    <button
                      type="button"
                      onClick={() => setEntryAsideTab('sectors')}
                      className={`px-2.5 py-1 rounded border transition-colors ${
                        entryAsideTab === 'sectors'
                          ? 'bg-[#e5c158] text-[#070a12] border-[#e5c158] font-bold'
                          : 'border-white/15 text-[#9fb1c8] hover:text-white'
                      }`}
                    >
                      {isRu ? 'Neuromicon 25' : 'Neuromicon 25'}
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleEnterWorld(false, 'archive')}
                    className="text-[#00d0ff] hover:underline"
                  >
                    {`${t('nav.map', loc)} →`}
                  </button>
                </div>

                {entryAsideTab === 'worlds' ? (
                  (() => {
                    const activeCol =
                      CHANNEL_COLLECTION_BY_ID[selectedEntryCollectionId] ??
                      CHANNEL_COLLECTIONS[0];
                    const colTracks = getCollectionTracks(activeCol.id);
                    return (
                      <div className="mt-3.5 space-y-2.5 border-t border-white/10 pt-3.5">
                        <div className="flex items-center gap-2">
                          <select
                            aria-label={
                              isRu ? 'Выбрать альбом' : 'Select @Neuromicon album'
                            }
                            value={activeCol.id}
                            onChange={(e) =>
                              setSelectedEntryCollectionId(e.target.value)
                            }
                            className="min-w-0 flex-1 rounded border border-white/15 bg-[#03050b] px-2.5 py-1.5 font-mono text-[11px] text-white focus:border-[#00d0ff] focus:outline-none"
                          >
                            {CHANNEL_COLLECTIONS.map((c) => (
                              <option key={c.id} value={c.id}>
                                {`${c.symbol} ${isRu ? c.titleRu : c.title} (${c.trackCount})`}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => handleEnterCollectionHall(activeCol.id)}
                            className="shrink-0 rounded bg-[#e5c158] px-3 py-1.5 font-mono text-[10px] font-bold text-[#070a12] hover:bg-[#f2d681]"
                          >
                            {isRu ? '3D-зал ↗' : '3D Hall ↗'}
                          </button>
                        </div>

                        <div className="space-y-1.5 max-h-[252px] overflow-y-auto pr-1">
                          {colTracks.map((w, idx) => (
                            <div
                              key={w.id}
                              className="w-full flex items-center justify-between gap-2 rounded border border-white/10 bg-[#04070e] px-3 py-1.5 hover:border-white/30 transition-colors"
                            >
                              <button
                                type="button"
                                onClick={() =>
                                  handleEnterMusicWorldFromLanding(w.id)
                                }
                                className="min-w-0 flex-1 text-left"
                              >
                                <div className="flex items-center gap-1.5 text-sm text-[#edf2f8] truncate">
                                  <span
                                    className="font-mono text-[10px] shrink-0"
                                    style={{ color: w.palette[0] }}
                                  >
                                    {String(idx + 1).padStart(2, '0')}
                                  </span>
                                  <span className="truncate">
                                    {isRu ? w.titleRu : w.title}
                                  </span>
                                </div>
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  handleEnterMusicWorldFromLanding(w.id, true)
                                }
                                className="shrink-0 px-2 py-1 rounded border border-[#00d0ff]/40 font-mono text-[9px] text-[#00d0ff] hover:bg-[#00d0ff] hover:text-[#03070e] transition-colors"
                                title={
                                  isRu
                                    ? 'Смотреть видео в плеере'
                                    : 'Play In-Game Video'
                                }
                              >
                                ▶
                              </button>
                            </div>
                          ))}
                        </div>

                        <div className="flex items-center justify-between font-mono text-[10px] text-[#8fa1b8] pt-1">
                          <span>
                            {isRu
                              ? `${CHANNEL_COLLECTIONS.length} альбомов · ${ALL_CHANNEL_TRACK_WORLDS.length} комнат`
                              : `${CHANNEL_COLLECTIONS.length} albums · ${ALL_CHANNEL_TRACK_WORLDS.length} rooms`}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              void handleEnterWorld(false, 'archive')
                            }
                            className="text-[#00d0ff] hover:underline"
                          >
                            {isRu ? 'Весь каталог ↗' : 'All 221 ↗'}
                          </button>
                        </div>
                      </div>
                    );
                  })()
                ) : (
                  <div className="mt-3.5 space-y-2 border-t border-white/10 pt-3.5">
                    {NEUROMICON_SECTORS.map((sec) => (
                      <button
                        key={sec.id}
                        type="button"
                        onClick={() => handleEnterSectorFromLanding(sec)}
                        className="w-full flex items-center justify-between gap-3 rounded border border-white/10 bg-[#04070e] px-3.5 py-2.5 text-left hover:border-white/30 transition-colors"
                      >
                        <div>
                          <div
                            className="font-mono text-[10px] font-bold tracking-[0.14em]"
                            style={{ color: sec.accentHex }}
                          >
                            {`${sec.code} · ${sec.rangeLabel}`}
                          </div>
                          <div className="text-sm text-[#edf2f8] mt-0.5">
                            {sec.name}
                          </div>
                        </div>
                        <span className="font-mono text-xs text-[#8fa1b8]">↗</span>
                      </button>
                    ))}
                  </div>
                )}
              </aside>
            </div>

            <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-4">
              <nav
                aria-label="Official Neuromicon Ecosystem"
                className="flex flex-wrap items-center gap-x-4 gap-y-1.5 font-mono text-[10px] tracking-[0.08em]"
              >
                {ENTRY_ECOSYSTEM_LINKS.map((item) => (
                  <a
                    key={item.label}
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[#9fb1c8] transition-colors hover:text-[#00d0ff]"
                  >
                    {item.label}
                  </a>
                ))}
              </nav>
              <span className="font-mono text-[10px] text-[#7c8ca3]">
                {`${NEUROMICON_IDENTITY.equation} · ${NEUROMICON_IDENTITY.signature}`}
              </span>
            </footer>
          </div>
        </div>
      )}

      {!hasEnteredWorld &&
        (entryTheatreIndex !== null || entryWorldVideoId !== null) && (
          <QuestTheatreModal
            videoIndex={entryTheatreIndex}
            standaloneWorldId={entryWorldVideoId}
            initialMediaMode="youtube"
            hubState={hubState}
            onSelectVideoIndex={(idx) => {
              setEntryWorldVideoId(null);
              setEntryTheatreIndex(idx);
            }}
            onSelectStandaloneWorld={(worldId) => {
              setEntryTheatreIndex(null);
              setEntryWorldVideoId(worldId);
            }}
            onClose={() => {
              setEntryTheatreIndex(null);
              setEntryWorldVideoId(null);
            }}
            onEnterRoom={(roomId) => {
              setEntryTheatreIndex(null);
              setEntryWorldVideoId(null);
              handleEnterRoom(roomId);
            }}
            onEnterCollectionHall={(collectionId) => {
              setEntryTheatreIndex(null);
              setEntryWorldVideoId(null);
              handleEnterCollectionHall(collectionId);
            }}
            onEnterMusicWorld={(worldId) => {
              setEntryTheatreIndex(null);
              setEntryWorldVideoId(null);
              handleEnterMusicWorldFromLanding(worldId);
            }}
          />
        )}

      {activeSection !== 'labyrinth' && (
        <header className="h-[54px] flex items-center justify-between px-6 border-b border-white/10 bg-[#050811] shrink-0">
          <button
            onClick={() => setActiveSection('labyrinth')}
            className="font-display text-sm font-semibold tracking-wider text-[#00d0ff] hover:text-[#f3ede2]"
          >
            {`← ${t('nav.back_world', loc)}`}
          </button>

          <nav className="flex items-center gap-5 text-xs font-mono text-[#a89f91]">
            <button
              onClick={() => setActiveSection('registry')}
              className={
                activeSection === 'registry' ? 'text-[#f3ede2]' : undefined
              }
            >
              World Graph
            </button>
            <button
              onClick={() => setActiveSection('manifests')}
              className={
                activeSection === 'manifests' ? 'text-[#f3ede2]' : undefined
              }
            >
              Room Bible
            </button>
            <button
              onClick={() => setActiveSection('validator')}
              className={
                activeSection === 'validator' ? 'text-[#f3ede2]' : undefined
              }
            >
              Validator
            </button>
            <button
              onClick={() => setActiveSection('protocol')}
              className={
                activeSection === 'protocol' ? 'text-[#f3ede2]' : undefined
              }
            >
              Protocol
            </button>
          </nav>

          <button
            type="button"
            onClick={() =>
              hubPlayerState.setLocale(loc === 'en' ? 'ru' : 'en')
            }
            className="px-2.5 py-1 text-xs font-mono text-[#d8cfc0] bg-white/5 border border-white/10 rounded"
          >
            {loc.toUpperCase()}
          </button>
        </header>
      )}

      <main className="flex-1 relative w-full h-full overflow-hidden">
        {activeSection === 'labyrinth' && hasEnteredWorld && (
          <LabyrinthViewport
            lang={loc}
            playerState={playerState}
            initialObservatoryTab={initialObservatoryTab}
            initialAutoplaySpatial={initialAutoplaySpatial}
            onConsumedAutoplaySpatial={() => setInitialAutoplaySpatial(false)}
            onOpenStudioSection={(sec) => setActiveSection(sec)}
          />
        )}
        {activeSection === 'protocol' && (
          <TransformationProtocolPanel
            lang={loc}
            playerState={playerState}
            onEnterRoom={handleEnterRoom}
          />
        )}
        {activeSection === 'manifests' && (
          <RoomManifestsExplorer
            lang={loc}
            currentRoomId={playerState.currentRoomId}
            onSelectRoom={handleEnterRoom}
          />
        )}
        {activeSection === 'registry' && (
          <WorldRegistryPanel
            lang={loc}
            playerState={playerState}
            onTeleportToRoom={handleEnterRoom}
            onEnterVoid={handleEnterVoid}
          />
        )}
        {activeSection === 'validator' && (
          <RoomValidatorPanel
            lang={loc}
            onEnterValidatedRoom={handleEnterRoom}
          />
        )}
      </main>
    </div>
  );
}
