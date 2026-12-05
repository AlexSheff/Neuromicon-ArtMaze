import React, { useEffect, useRef, useState } from 'react';
import { SpatialInteractiveTarget } from '../corridor/corridorBuilder';
import {
  CHANNEL_COLLECTION_BY_ID,
  NEUROMICON_NODE_BY_ROOM_ID,
  STANDALONE_WORLD_BY_ID,
  THRESHOLD_SPATIAL_ZONES,
  ThresholdSpatialZone,
} from '../data/neuromiconCatalog';
import { HubEngine, HubRenderTelemetry } from '../engine/hubEngine';
import { InputController } from '../engine/input/inputController';
import { webxrManager } from '../engine/xr/webxrManager';
import { eventBus } from '../events/eventBus';
import { Locale, t } from '../i18n/strings';
import { onboardingFSM } from '../onboarding/onboardingFSM';
import { OnboardingVisualState } from '../onboarding/types';
import { HubPlayerState, hubPlayerState } from '../state/playerState';
import { spatialAudioSystem } from '../systems/audio/spatialAudioSystem';
import { PlayerState } from '../types/artmaze';
import { getRoomV1Manifest } from '../world/roomStreamer';
import {
  ActiveObservatoryTab,
  ChannelArchiveModal,
} from './ChannelArchiveModal';
import { QuestTheatreModal, TheatreMediaMode } from './QuestTheatreModal';

interface LabyrinthViewportProps {
  lang?: Locale;
  playerState: PlayerState;
  initialObservatoryTab?: ActiveObservatoryTab;
  initialAutoplaySpatial?: boolean;
  onConsumedAutoplaySpatial?: () => void;
  onOpenStudioSection?: (
    section: 'protocol' | 'manifests' | 'registry' | 'validator'
  ) => void;
}

export const LabyrinthViewport: React.FC<LabyrinthViewportProps> = ({
  initialObservatoryTab = 'none',
  initialAutoplaySpatial = false,
  onConsumedAutoplaySpatial,
  onOpenStudioSection,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<HubEngine | null>(null);
  const inputRef = useRef<InputController>(new InputController());

  const [hubState, setHubState] = useState<HubPlayerState>(() =>
    hubPlayerState.getState()
  );
  const [hoveredTarget, setHoveredTarget] =
    useState<SpatialInteractiveTarget | null>(null);
  const [hasFloorTeleportTarget, setHasFloorTeleportTarget] =
    useState<boolean>(false);
  const [onboardingVisual, setOnboardingVisual] =
    useState<OnboardingVisualState | null>(null);
  const [telemetry, setTelemetry] = useState<HubRenderTelemetry>({
    fps: 72,
    frameTimeMs: 11.2,
    drawCalls: 16,
    triangles: 4100,
    geometries: 22,
    textures: 6,
    textureMemoryMB: 4.8,
    resolutionScale: 1.0,
    nebulaId: 'NEB_0001',
    nebulaName: 'Carina Nebula Cosmic Cliffs (NGC 3372)',
    nebulaCredit: 'NASA, ESA, CSA, and STScI',
    nebulaLicense: 'PD-NASA',
    nebulaPalette: ['#c46a3a', '#2b5f8c', '#e8d9b5'],
    skyDrawCalls: 3,
    skyTextureMemoryMB: 5.4,
    isPaused: false,
    gameTimeSec: 0,
  });
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [observatoryTab, setObservatoryTab] = useState<ActiveObservatoryTab>(
    initialObservatoryTab
  );
  const [theatreVideoIndex, setTheatreVideoIndex] = useState<number | null>(
    null
  );
  const [theatreWorldId, setTheatreWorldId] = useState<string | null>(null);
  const [theatreMediaMode, setTheatreMediaMode] =
    useState<TheatreMediaMode>('artwork-audio');
  const [xrActive, setXrActive] = useState<boolean>(() =>
    webxrManager.isSessionActive()
  );
  const [vrSupported, setVrSupported] = useState<boolean>(false);
  const [webglError, setWebglError] = useState<string | null>(null);
  const [whisperText, setWhisperText] = useState<string | null>(null);
  const [captionText, setCaptionText] = useState<string | null>(null);
  const [isTouchViewport, setIsTouchViewport] = useState<boolean>(false);
  const [spatialPlaying, setSpatialPlaying] = useState<boolean>(false);
  const [stickKnob, setStickKnob] = useState<{ x: number; y: number }>({
    x: 0,
    y: 0,
  });
  const stickPointerIdRef = useRef<number | null>(null);

  const observatoryTabRef = useRef<ActiveObservatoryTab>('none');
  observatoryTabRef.current = observatoryTab;
  const theatreVideoIndexRef = useRef<number | null>(null);
  theatreVideoIndexRef.current = theatreVideoIndex;
  const theatreWorldIdRef = useRef<string | null>(null);
  theatreWorldIdRef.current = theatreWorldId;
  const hoveredRef = useRef<SpatialInteractiveTarget | null>(null);
  const executeSpatialActionRef = useRef<
    (target: SpatialInteractiveTarget) => void
  >(() => {});

  const loc: Locale = hubState.locale ?? 'en';
  const isRu = loc === 'ru';

  useEffect(() => {
    void webxrManager.checkSupport().then((supported) => {
      setVrSupported(supported);
    });
    return hubPlayerState.subscribe((next) => {
      setHubState(next);
    });
  }, []);

  useEffect(() => {
    const checkViewport = () => {
      const coarse = Boolean(window.matchMedia?.('(pointer: coarse)')?.matches);
      setIsTouchViewport(coarse || window.innerWidth < 768);
    };
    checkViewport();
    window.addEventListener('resize', checkViewport);
    return () => window.removeEventListener('resize', checkViewport);
  }, []);

  // Automatically log soundtrack heard when entering a chamber
  useEffect(() => {
    if (hubState.location === 'room' && hubState.currentRoomId) {
      hubPlayerState.recordTrackHeard(hubState.currentRoomId);
    }
  }, [hubState.location, hubState.currentRoomId]);

  useEffect(() => {
    const unlockOnGesture = () => {
      spatialAudioSystem.unlockAudioAndResume();
    };
    window.addEventListener('pointerdown', unlockOnGesture, { passive: true });
    window.addEventListener('keydown', unlockOnGesture, { passive: true });
    window.addEventListener('touchstart', unlockOnGesture, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlockOnGesture);
      window.removeEventListener('keydown', unlockOnGesture);
      window.removeEventListener('touchstart', unlockOnGesture);
    };
  }, []);

  useEffect(() => {
    const offSession = webxrManager.onSessionChange((active) => {
      setXrActive(active);
      if (active) {
        spatialAudioSystem.unlockAudioAndResume();
      }
    });
    const offBlur = webxrManager.onVisibilityBlurred(() => {
      engineRef.current?.setPaused(true);
    });
    const onDocVisibility = () => {
      if (document.visibilityState === 'hidden') {
        engineRef.current?.setPaused(true);
      }
    };
    document.addEventListener('visibilitychange', onDocVisibility);
    return () => {
      offSession();
      offBlur();
      document.removeEventListener('visibilitychange', onDocVisibility);
    };
  }, []);

  useEffect(() => {
    const offStep = eventBus.on('onboarding:step', ({ to }) => {
      if (to === 'COMMITTED') {
        const curLoc = hubPlayerState.getState().locale ?? 'en';
        setWhisperText(t('onboarding.commit.memory', curLoc));
        window.setTimeout(() => setWhisperText(null), 4200);
      }
    });

    const offCaption = eventBus.on('audio:caption', ({ textId }) => {
      const st = hubPlayerState.getState();
      if (!st.comfort.captions) return;
      setCaptionText(t(textId, st.locale ?? 'en'));
      window.setTimeout(() => setCaptionText(null), 4500);
    });

    return () => {
      offStep();
      offCaption();
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.code === 'Escape') {
        e.preventDefault();
        if (
          theatreWorldIdRef.current !== null ||
          theatreVideoIndexRef.current !== null
        ) {
          setTheatreWorldId(null);
          setTheatreVideoIndex(null);
          engineRef.current?.clearFocusCameraTarget();
        } else if (observatoryTabRef.current !== 'none') {
          setObservatoryTab('none');
        } else {
          engineRef.current?.togglePause();
        }
      } else if (e.code === 'KeyP') {
        e.preventDefault();
        engineRef.current?.togglePause();
      } else if (e.code === 'KeyM') {
        e.preventDefault();
        hubPlayerState.revealControl('audio');
        hubPlayerState.toggleAudioMuted();
        if (engineRef.current?.isPaused()) {
          engineRef.current.mountWorldLockedPausePanel();
        }
      } else if (e.code === 'BracketLeft') {
        e.preventDefault();
        hubPlayerState.revealControl('audio');
        hubPlayerState.adjustMasterVolumeDelta(-0.05);
        if (engineRef.current?.isPaused()) {
          engineRef.current.mountWorldLockedPausePanel();
        }
      } else if (e.code === 'BracketRight') {
        e.preventDefault();
        hubPlayerState.revealControl('audio');
        hubPlayerState.adjustMasterVolumeDelta(0.05);
        if (engineRef.current?.isPaused()) {
          engineRef.current.mountWorldLockedPausePanel();
        }
      } else if (e.code === 'KeyR') {
        e.preventDefault();
        hubPlayerState.revealControl('codex');
        setObservatoryTab((prev) =>
          prev === 'journal' ? 'none' : 'journal'
        );
      } else if (e.code === 'KeyT') {
        e.preventDefault();
        hubPlayerState.revealControl('radio');
        setObservatoryTab((prev) =>
          prev === 'philosophy' ? 'none' : 'philosophy'
        );
      } else if (e.code === 'KeyC') {
        e.preventDefault();
        hubPlayerState.revealControl('zoom');
        const eng = engineRef.current;
        if (eng) {
          eng.setFovZoom(!eng.isFovZoom());
        }
      } else if (e.key === 'Alt') {
        e.preventDefault();
        hubPlayerState.revealControl('comfort');
        setObservatoryTab((prev) =>
          prev === 'comfort' ? 'none' : 'comfort'
        );
      } else if (e.code === 'KeyZ') {
        e.preventDefault();
        hubPlayerState.revealControl('audio');
        setObservatoryTab((prev) => (prev === 'audio' ? 'none' : 'audio'));
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const executeSpatialAction = (target: SpatialInteractiveTarget) => {
    const eng = engineRef.current;
    const st = hubPlayerState.getState();

    if (target.kind === 'pause-action' && target.pauseAction) {
      const act = target.pauseAction;
      if (act === 'resume') {
        eng?.setPaused(false);
      } else if (act === 'mute') {
        hubPlayerState.toggleAudioMuted();
        eng?.mountWorldLockedPausePanel();
      } else if (act === 'master-up') {
        hubPlayerState.adjustMasterVolumeDelta(0.1);
        eng?.mountWorldLockedPausePanel();
      } else if (act === 'master-down') {
        hubPlayerState.adjustMasterVolumeDelta(-0.1);
        eng?.mountWorldLockedPausePanel();
      } else if (act === 'music-up') {
        hubPlayerState.setAudioVolume('music', st.audio.music + 0.1);
        eng?.mountWorldLockedPausePanel();
      } else if (act === 'music-down') {
        hubPlayerState.setAudioVolume('music', st.audio.music - 0.1);
        eng?.mountWorldLockedPausePanel();
      } else if (act === 'ambient-up') {
        hubPlayerState.setAudioVolume('ambient', st.audio.ambient + 0.1);
        eng?.mountWorldLockedPausePanel();
      } else if (act === 'ambient-down') {
        hubPlayerState.setAudioVolume('ambient', st.audio.ambient - 0.1);
        eng?.mountWorldLockedPausePanel();
      } else if (act === 'sfx-up') {
        hubPlayerState.setAudioVolume('sfx', st.audio.sfx + 0.1);
        eng?.mountWorldLockedPausePanel();
      } else if (act === 'sfx-down') {
        hubPlayerState.setAudioVolume('sfx', st.audio.sfx - 0.1);
        eng?.mountWorldLockedPausePanel();
      } else if (act === 'voice-up') {
        hubPlayerState.setAudioVolume('voice', st.audio.voice + 0.1);
        eng?.mountWorldLockedPausePanel();
      } else if (act === 'voice-down') {
        hubPlayerState.setAudioVolume('voice', st.audio.voice - 0.1);
        eng?.mountWorldLockedPausePanel();
      } else if (act === 'return-corridor') {
        eng?.setPaused(false);
        eng?.transitionToDestination('CORRIDOR');
      } else if (act === 'open-codex') {
        eng?.setPaused(false);
        setObservatoryTab('journal');
      }
      return;
    }

    if (eng?.isPaused()) return;

    if (target.kind === 'onboarding-pedestal') {
      spatialAudioSystem.triggerChime(392);
      onboardingFSM.notifyPedestalInteracted();
      return;
    }

    if (target.kind === 'comfort-posture') {
      const isSeated = Boolean(target.seatedChoice);
      spatialAudioSystem.triggerChime(isSeated ? 330 : 440);
      hubPlayerState.setSeatedPosture(isSeated);
      return;
    }

    if (target.kind === 'locomotion-switch') {
      const nextMode =
        st.comfort.locomotion === 'teleport' ? 'smooth' : 'teleport';
      spatialAudioSystem.triggerChime(nextMode === 'smooth' ? 523.25 : 392);
      hubPlayerState.setComfortMode(nextMode);
      return;
    }

    if (target.kind === 'threshold-branch' && target.branch) {
      const chosen = target.branch;
      spatialAudioSystem.triggerChime(chosen === 'ascend' ? 523.25 : 293.66);
      eng?.transitionToThresholdBranch(chosen);
      return;
    }

    if (target.kind === 'segment-portal' && target.branch && target.segment) {
      const b = target.branch;
      const s = target.segment;
      spatialAudioSystem.triggerChime(440);
      eng?.transitionToCorridorSegment(b, s);
      return;
    }

    if (target.kind === 'gallery-portal') {
      spatialAudioSystem.triggerChime(523.25);
      eng?.transitionToDestination('GALLERY');
      return;
    }

    if (target.kind === 'collection-portal' && target.collectionId) {
      spatialAudioSystem.triggerChime(523.25);
      eng?.transitionToDestination(`COLLECTION_HALL:${target.collectionId}`);
      return;
    }

    if (target.kind === 'standalone-world-portal' && target.musicWorldId) {
      spatialAudioSystem.triggerChime(587.33);
      eng?.transitionToDestination(`MUSIC_WORLD:${target.musicWorldId}`);
      return;
    }

    if (target.kind === 'standalone-video' && target.musicWorldId) {
      spatialAudioSystem.triggerChime(523.25);
      if (eng) {
        eng.activateSpatialArtPlayer(!eng.spatialArtPlayer.isVideoPlaying());
      } else {
        setTheatreVideoIndex(null);
        setTheatreMediaMode('youtube');
        setTheatreWorldId(target.musicWorldId);
      }
      return;
    }

    if (target.kind === 'corridor-return') {
      spatialAudioSystem.triggerChime(392);
      eng?.transitionToDestination('THRESHOLD');
      return;
    }

    if (target.kind === 'corridor-door' && target.roomId) {
      spatialAudioSystem.triggerChime(
        target.status === 'planned' ? 220 : 523.25
      );
      eng?.transitionToDestination(target.roomId, {
        status: target.status,
        fromBranch: st.branch,
        fromSegment: st.segmentIndex,
      });
      return;
    }

    if (target.kind === 'room-door' && target.roomId) {
      spatialAudioSystem.triggerChime(
        target.status === 'planned' ? 220 : 587.33
      );
      eng?.transitionToDestination(target.roomId, {
        status: target.status,
      });
      return;
    }

    if (target.kind === 'room-object' && target.objectId) {
      const roomId = st.currentRoomId || 'ROOM_073';
      const manifest = getRoomV1Manifest(roomId);
      if (!manifest) return;
      const objDef = manifest.objects.find((o) => o.id === target.objectId);
      if (!objDef) return;

      spatialAudioSystem.triggerChime(objDef.onlyInMirror ? 659.25 : 440);
      hubPlayerState.recordObjectInspected(roomId, objDef.id);

      if (objDef.onlyInMirror) {
        const discoveryKey = `${roomId}:interactReflection:${objDef.id}`;
        hubPlayerState.unlockDiscovery(discoveryKey);
        hubPlayerState.unlockDiscovery('codex.entry.rabbit_hole');
        hubPlayerState.markQuestCompleted(roomId);
        return;
      }

      const inspectKey = `${roomId}:interact:${objDef.id}`;
      hubPlayerState.unlockDiscovery(inspectKey);
      if (manifest.quest.completion.target === objDef.id) {
        hubPlayerState.markQuestCompleted(roomId);
      }
      return;
    }

    if (target.kind === 'room-mirror' && target.mirrorChoice) {
      const roomId = st.currentRoomId || 'ROOM_073';
      const choice = target.mirrorChoice;

      if (choice === 'back') {
        spatialAudioSystem.triggerChime(392);
        eng?.transitionToDestination('CORRIDOR');
        return;
      }

      spatialAudioSystem.triggerChime(choice === 'accept' ? 523.25 : 349.23);
      hubPlayerState.recordMirrorChoice(roomId, choice);
      return;
    }

    if (target.kind === 'website-intro-cinema') {
      spatialAudioSystem.triggerChime(523.25);
      if (eng) {
        eng.activateSpatialArtPlayer(!eng.spatialArtPlayer.isVideoPlaying());
      } else {
        setTheatreWorldId(null);
        setTheatreMediaMode('youtube');
        setTheatreVideoIndex(0);
      }
      return;
    }
    if (target.kind === 'website-music-sanctuary') {
      spatialAudioSystem.triggerChime(440);
      setObservatoryTab('music');
      return;
    }
    if (
      target.kind === 'website-philosophy-pillar' ||
      target.kind === 'website-network-beacon'
    ) {
      spatialAudioSystem.triggerChime(493.88);
      setObservatoryTab('philosophy');
      return;
    }

    if (target.kind === 'artwork') {
      spatialAudioSystem.triggerChime(493.88);
      hubPlayerState.revealControl('zoom');
      const artRoomId = target.roomId || st.currentRoomId || 'ROOM_001';
      hubPlayerState.recordArtworkViewed(artRoomId);
      eng?.focusOnTargetId(target.id);
      const nodeEntry = NEUROMICON_NODE_BY_ROOM_ID[artRoomId];
      setTheatreWorldId(null);
      setTheatreMediaMode('artwork-audio');
      setTheatreVideoIndex(nodeEntry ? nodeEntry.index : 1);
      if (st.location === 'room' && st.currentRoomId) {
        hubPlayerState.markQuestCompleted(st.currentRoomId);
      }
    }
  };

  executeSpatialActionRef.current = executeSpatialAction;

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    let engine: HubEngine;
    try {
      engine = new HubEngine(canvas);
    } catch (err) {
      setWebglError(
        err instanceof Error ? err.message : 'WebGL2 context unavailable'
      );
      return;
    }
    engineRef.current = engine;
    engine.spatialArtPlayer.attachContainer(container);
    engine.spatialArtPlayer.setCallbacks({
      onPlayStateChange: (playing) => {
        setSpatialPlaying(playing);
        if (playing) {
          spatialAudioSystem.pauseGameAudio();
        } else if (!engine.isPaused()) {
          spatialAudioSystem.resumeGameAudio();
        }
      },
      onFocusRequested: () => {
        engine.focusOnSpatialArtScreen();
      },
      onPrevTrack: (cfg) => {
        const wasPlaying = engine.spatialArtPlayer.isVideoPlaying();
        if (cfg.mode === 'collection' && cfg.prevWorldId) {
          engine.setSpatialCollectionTrack(cfg.prevWorldId, wasPlaying);
        } else if (cfg.mode === 'track' && cfg.prevWorldId) {
          if (wasPlaying) engine.requestSpatialAutoplayOnNextTransition();
          engine.transitionToDestination(`MUSIC_WORLD:${cfg.prevWorldId}`);
        }
      },
      onNextTrack: (cfg) => {
        const wasPlaying = engine.spatialArtPlayer.isVideoPlaying();
        if (cfg.mode === 'collection' && cfg.nextWorldId) {
          engine.setSpatialCollectionTrack(cfg.nextWorldId, wasPlaying);
        } else if (cfg.mode === 'track' && cfg.nextWorldId) {
          if (wasPlaying) engine.requestSpatialAutoplayOnNextTransition();
          engine.transitionToDestination(`MUSIC_WORLD:${cfg.nextWorldId}`);
        }
      },
      onOpenTrackRoom: (worldId) => {
        if (engine.spatialArtPlayer.isVideoPlaying()) {
          engine.requestSpatialAutoplayOnNextTransition();
        }
        engine.transitionToDestination(`MUSIC_WORLD:${worldId}`);
      },
      onExpandModal: (cfg) => {
        engine.spatialArtPlayer.setPlaying(false);
        if (cfg.mode === 'intro') {
          setTheatreWorldId(null);
          setTheatreMediaMode('youtube');
          setTheatreVideoIndex(0);
        } else if (cfg.musicWorldId) {
          setTheatreVideoIndex(null);
          setTheatreMediaMode('youtube');
          setTheatreWorldId(cfg.musicWorldId);
        }
      },
    });
    if (initialAutoplaySpatial) {
      engine.requestSpatialAutoplayOnNextTransition();
      onConsumedAutoplaySpatial?.();
    }
    engine.setOnPortalProximityEnter((target) => {
      executeSpatialActionRef.current(target);
    });
    webxrManager.attachRenderer(engine.renderer);
    const offPause = engine.onPauseChange((p) => {
      setIsPaused(p);
    });

    const input = inputRef.current;
    input.attach(canvas);

    const handleResize = () => {
      if (!containerRef.current || !engineRef.current) return;
      engineRef.current.resize(
        containerRef.current.clientWidth,
        containerRef.current.clientHeight
      );
    };
    handleResize();
    window.addEventListener('resize', handleResize);

    let lastTime = performance.now();
    let uiSyncTimer = 0;

    let smoothedDt = 0.0166;
    let lastHoveredId: string | null = null;
    let lastFloorHit = false;
    let lastObKey = '';

    engine.renderer.setAnimationLoop((now) => {
      const rawDt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      smoothedDt = smoothedDt * 0.78 + rawDt * 0.22;

      const desktopInput = input.consumeState();
      const xrInput = webxrManager.pollControllerInput(smoothedDt);
      const curState = hubPlayerState.getState();

      if (xrInput.pauseJustPressed) {
        engine.togglePause();
      }

      const { hovered, telemetry: frameTelemetry, onboardingVisual: obVis } =
        engine.stepAndRender(
          smoothedDt,
          desktopInput,
          xrInput,
          curState,
          now / 1000
        );

      hoveredRef.current = hovered.target;

      if (desktopInput.interactPressed || xrInput.triggerJustPressed) {
        spatialAudioSystem.start();
        if (hovered.target) {
          executeSpatialAction(hovered.target);
        } else if (!engine.isPaused() && hovered.floorHitPoint) {
          engine.teleportTo(hovered.floorHitPoint.x, hovered.floorHitPoint.z);
        }
      }

      if (!engine.isPaused() && xrInput.squeezeJustPressed) {
        if (curState.location === 'room' || curState.location === 'void') {
          engine.transitionToDestination('CORRIDOR');
        } else if (
          curState.location === 'corridor' ||
          curState.location === 'gallery' ||
          curState.location === 'collection-hall' ||
          curState.location === 'music-world'
        ) {
          engine.transitionToDestination('THRESHOLD');
        }
      }

      const nextHoveredId = hovered.target?.id ?? null;
      if (nextHoveredId !== lastHoveredId) {
        lastHoveredId = nextHoveredId;
        setHoveredTarget(hovered.target);
      }

      const nextFloorHit = !hovered.target && Boolean(hovered.floorHitPoint);
      if (nextFloorHit !== lastFloorHit) {
        lastFloorHit = nextFloorHit;
        setHasFloorTeleportTarget(nextFloorHit);
      }

      const nextObKey = obVis
        ? `${obVis.step}|${obVis.hintRung}|${obVis.holdingBranch ?? ''}|${Math.round(
            obVis.branchHoldProgress * 25
          )}`
        : 'null';
      if (nextObKey !== lastObKey) {
        lastObKey = nextObKey;
        setOnboardingVisual(obVis);
      }

      uiSyncTimer += rawDt;
      if (uiSyncTimer >= 0.6) {
        uiSyncTimer = 0;
        setTelemetry(frameTelemetry);
      }
    });

    return () => {
      offPause();
      engine.setOnPortalProximityEnter(null);
      window.removeEventListener('resize', handleResize);
      input.detach();
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    const occluded =
      isPaused ||
      observatoryTab !== 'none' ||
      theatreVideoIndex !== null ||
      theatreWorldId !== null;
    engineRef.current?.spatialArtPlayer.setOverlayOccluded(occluded);
  }, [isPaused, observatoryTab, theatreVideoIndex, theatreWorldId]);

  const handleCanvasClick = () => {
    spatialAudioSystem.start();
  };

  const currentRoomNode =
    hubState.location === 'room' && hubState.currentRoomId
      ? NEUROMICON_NODE_BY_ROOM_ID[hubState.currentRoomId]
      : undefined;

  const currentCollectionMeta =
    hubState.location === 'collection-hall' && hubState.currentCollectionId
      ? CHANNEL_COLLECTION_BY_ID[hubState.currentCollectionId] ?? null
      : null;

  const currentMusicWorld =
    hubState.location === 'music-world' && hubState.currentMusicWorldId
      ? STANDALONE_WORLD_BY_ID[hubState.currentMusicWorldId] ?? null
      : null;

  const currentTrackCollectionMeta =
    currentMusicWorld?.collectionId
      ? CHANNEL_COLLECTION_BY_ID[currentMusicWorld.collectionId] ?? null
      : null;

  const channelLocationLabel =
    hubState.location === 'threshold'
      ? t('nav.nexus', loc)
      : hubState.location === 'gallery'
      ? t('nav.gallery', loc)
      : currentCollectionMeta
      ? `${currentCollectionMeta.symbol} ${
          isRu ? currentCollectionMeta.titleRu : currentCollectionMeta.title
        }`
      : currentMusicWorld
      ? `${currentMusicWorld.symbol} ${
          isRu ? currentMusicWorld.titleRu : currentMusicWorld.title
        }`
      : hubState.location === 'corridor'
      ? `${isRu ? 'Сектор' : 'Sector'} ${
          hubState.segmentIndex === 1
            ? 'A'
            : hubState.segmentIndex === 2
            ? 'B'
            : 'C'
        }`
      : currentRoomNode
      ? `${currentRoomNode.num} · ${currentRoomNode.title}`
      : hubState.currentRoomId || (isRu ? 'Зал' : 'Chamber');

  const activeChannel =
    hubState.location === 'room' && hubState.currentRoomId
      ? hubState.currentRoomId
      : currentCollectionMeta
      ? `COLLECTION_${currentCollectionMeta.id.toUpperCase()}`
      : currentMusicWorld
      ? `WORLD_${currentMusicWorld.id.toUpperCase()}`
      : hubState.location === 'corridor'
      ? `CORRIDOR_${hubState.branch.toUpperCase()}`
      : hubState.location === 'gallery'
      ? 'GALLERY'
      : 'THRESHOLD';

  const isOnboardingActive =
    hubState.location === 'threshold' &&
    onboardingVisual &&
    onboardingVisual.step !== 'COMMITTED';

  const handleGoToZone = (zoneId: ThresholdSpatialZone['id']) => {
    const zone = THRESHOLD_SPATIAL_ZONES.find((z) => z.id === zoneId);
    if (!zone) return;
    spatialAudioSystem.start();
    if (engineRef.current) {
      engineRef.current.goToThresholdAndTeleport(zone.x, zone.z, zone.yaw);
    } else {
      hubPlayerState.returnToThreshold();
    }
  };

  const stopUiPointerProp = (e: React.SyntheticEvent) => {
    e.stopPropagation();
  };

  const updateStickFromEvent = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    const maxR = rect.width * 0.38;
    const dx = e.clientX - cx;
    const dy = e.clientY - cy;
    const dist = Math.hypot(dx, dy);
    const clampedDist = Math.min(dist, maxR);
    const scale = dist > 0.001 ? clampedDist / dist : 0;
    const kx = dx * scale;
    const ky = dy * scale;
    setStickKnob({ x: kx, y: ky });
    inputRef.current.setAnalogMove(-ky / maxR, kx / maxR);
  };

  const resetStick = () => {
    stickPointerIdRef.current = null;
    setStickKnob({ x: 0, y: 0 });
    inputRef.current.setAnalogMove(0, 0);
  };

  const primaryFilmIndex = currentRoomNode ? currentRoomNode.index : 0;
  const showMobileHud =
    isTouchViewport &&
    !isPaused &&
    observatoryTab === 'none' &&
    theatreVideoIndex === null &&
    theatreWorldId === null &&
    !xrActive;

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full overflow-hidden select-none bg-[#03050a]"
    >
      <canvas
        ref={canvasRef}
        onClick={handleCanvasClick}
        className="block w-full h-full cursor-crosshair outline-none touch-none"
      />

      {/* Minimal Center Reticle */}
      <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
        <div className="relative flex items-center justify-center">
          <div
            className={`w-2 h-2 rounded-full transition-all duration-150 ${
              hoveredTarget
                ? 'bg-[#00d0ff] scale-125 shadow-[0_0_10px_#00d0ff]'
                : hasFloorTeleportTarget
                ? 'bg-[#e5c158]/75'
                : 'bg-white/25'
            }`}
          />
          {onboardingVisual && onboardingVisual.branchHoldProgress > 0 && (
            <svg
              className="absolute w-12 h-12 -rotate-90"
              viewBox="0 0 48 48"
            >
              <circle
                cx="24"
                cy="24"
                r="20"
                fill="none"
                stroke="rgba(255,255,255,0.12)"
                strokeWidth="2.5"
              />
              <circle
                cx="24"
                cy="24"
                r="20"
                fill="none"
                stroke="#00d0ff"
                strokeWidth="3"
                strokeDasharray={125.6}
                strokeDashoffset={
                  125.6 * (1 - onboardingVisual.branchHoldProgress)
                }
              />
            </svg>
          )}
        </div>
      </div>

      {/* Single Clean Bottom Target Readout or Room Return Bar */}
      {hoveredTarget &&
      !(
        spatialPlaying &&
        (hoveredTarget.kind === 'standalone-video' ||
          hoveredTarget.kind === 'website-intro-cinema')
      ) ? (
        <div className="pointer-events-none absolute bottom-6 left-1/2 -translate-x-1/2 z-10 max-w-[88vw] bg-[#040710]/94 border border-[#00d0ff]/60 px-4 py-2 rounded-md text-center shadow-[0_10px_28px_rgba(0,0,0,0.85)]">
          <div className="font-display text-sm font-semibold text-white tracking-wide truncate">
            {isOnboardingActive &&
            hoveredTarget.kind === 'onboarding-pedestal'
              ? t('onboarding.glyph.interact', loc)
              : isRu
              ? hoveredTarget.titleRu || hoveredTarget.title
              : hoveredTarget.title}
          </div>
          {(isRu ? hoveredTarget.subtitleRu : hoveredTarget.subtitle) && (
            <div className="text-[11px] font-mono text-[#9adfff] mt-0.5 truncate">
              {isRu ? hoveredTarget.subtitleRu : hoveredTarget.subtitle}
            </div>
          )}
        </div>
      ) : (
        hubState.location !== 'threshold' &&
        !captionText && (
          <div
            onPointerDown={stopUiPointerProp}
            onPointerUp={stopUiPointerProp}
            onClick={stopUiPointerProp}
            className="pointer-events-auto absolute bottom-6 left-1/2 -translate-x-1/2 z-10 flex items-center gap-2 rounded-md border border-white/15 bg-[#050812]/94 px-2.5 py-1.5 shadow-[0_10px_28px_rgba(0,0,0,0.8)] font-mono text-[10px]"
          >
            {hubState.location === 'room' && currentRoomNode ? (
              <>
                <button
                  onClick={() =>
                    engineRef.current?.transitionToDestination('CORRIDOR')
                  }
                  className="px-2.5 py-1 rounded text-[#d2dce8] hover:text-white"
                >
                  {`↺ ${t('nav.back_sector', loc)}`}
                </button>
                <span className="h-3 w-px bg-white/15" />
                <button
                  onClick={() => {
                    setTheatreWorldId(null);
                    setTheatreMediaMode('artwork-audio');
                    setTheatreVideoIndex(currentRoomNode.index);
                  }}
                  className="px-3 py-1 rounded bg-[#00d0ff] text-[#03070e] font-bold"
                >
                  {`◈ ${currentRoomNode.num} ${
                    isRu ? 'Картина и квест' : 'Art & Quest'
                  }`}
                </button>
              </>
            ) : currentCollectionMeta ? (
              <>
                <button
                  onClick={() => handleGoToZone('nexus')}
                  className="px-2.5 py-1 rounded text-[#d2dce8] hover:text-[#00d0ff]"
                >
                  {`← ${t('nav.nexus', loc)}`}
                </button>
                <span className="h-3 w-px bg-white/15" />
                <button
                  onClick={() => setObservatoryTab('archive')}
                  className="px-2.5 py-1 rounded text-[#e5c158] hover:text-white"
                >
                  {t('nav.albums', loc)}
                </button>
                <span className="h-3 w-px bg-white/15" />
                <button
                  onClick={() =>
                    engineRef.current?.activateSpatialArtPlayer(!spatialPlaying)
                  }
                  className={`px-3 py-1 rounded font-bold ${
                    spatialPlaying
                      ? 'bg-[#e5c158] text-[#070a12]'
                      : 'bg-[#00d0ff] text-[#03070e]'
                  }`}
                >
                  {spatialPlaying
                    ? `■ ${t('artplayer.stop', loc)}`
                    : `▶ ${t('artplayer.play', loc)}`}
                </button>
                <button
                  onClick={() => {
                    engineRef.current?.spatialArtPlayer.setPlaying(false);
                    const activeId =
                      engineRef.current?.spatialArtPlayer.getActiveConfig()
                        ?.musicWorldId ?? currentCollectionMeta.featuredWorldId;
                    setTheatreVideoIndex(null);
                    setTheatreMediaMode('youtube');
                    setTheatreWorldId(activeId);
                  }}
                  title={t('artplayer.expand', loc)}
                  className="px-2 py-1 rounded border border-white/15 text-[#dce6f5] hover:border-white/40"
                >
                  ⤢
                </button>
              </>
            ) : currentMusicWorld ? (
              <>
                {currentTrackCollectionMeta && (
                  <>
                    <button
                      onClick={() => {
                        spatialAudioSystem.start();
                        engineRef.current?.transitionToDestination(
                          `COLLECTION_HALL:${currentTrackCollectionMeta.id}`
                        );
                      }}
                      className="px-2.5 py-1 rounded text-[#e5c158] hover:text-white"
                    >
                      {`← ${t('worlds.back_album', loc)}`}
                    </button>
                    <span className="h-3 w-px bg-white/15" />
                  </>
                )}
                <button
                  onClick={() => handleGoToZone('nexus')}
                  className="px-2.5 py-1 rounded text-[#d2dce8] hover:text-[#00d0ff]"
                >
                  {`← ${t('nav.nexus', loc)}`}
                </button>
                <span className="h-3 w-px bg-white/15" />
                <button
                  onClick={() =>
                    engineRef.current?.activateSpatialArtPlayer(!spatialPlaying)
                  }
                  className={`px-3 py-1 rounded font-bold ${
                    spatialPlaying
                      ? 'bg-[#e5c158] text-[#070a12]'
                      : 'bg-[#00d0ff] text-[#03070e]'
                  }`}
                >
                  {spatialPlaying
                    ? `■ ${t('artplayer.stop', loc)}`
                    : `▶ ${t('artplayer.play', loc)}`}
                </button>
                <button
                  onClick={() => {
                    engineRef.current?.spatialArtPlayer.setPlaying(false);
                    setTheatreVideoIndex(null);
                    setTheatreMediaMode('youtube');
                    setTheatreWorldId(currentMusicWorld.id);
                  }}
                  title={t('artplayer.expand', loc)}
                  className="px-2 py-1 rounded border border-white/15 text-[#dce6f5] hover:border-white/40"
                >
                  ⤢
                </button>
              </>
            ) : (
              <button
                onClick={() => handleGoToZone('nexus')}
                className="px-3 py-1 rounded text-[#d2dce8] hover:text-[#00d0ff]"
              >
                {`← ${t('nav.nexus', loc)}`}
              </button>
            )}
          </div>
        )
      )}

      {/* Mobile Touch Thumbpad & Interact Button (Visible only on touch/narrow viewports) */}
      {showMobileHud && (
        <>
          <div
            onPointerDown={(e) => {
              e.stopPropagation();
              e.currentTarget.setPointerCapture(e.pointerId);
              stickPointerIdRef.current = e.pointerId;
              updateStickFromEvent(e);
            }}
            onPointerMove={(e) => {
              if (stickPointerIdRef.current !== e.pointerId) return;
              e.stopPropagation();
              updateStickFromEvent(e);
            }}
            onPointerUp={(e) => {
              if (stickPointerIdRef.current !== e.pointerId) return;
              e.stopPropagation();
              resetStick();
            }}
            onPointerCancel={resetStick}
            style={{ touchAction: 'none' }}
            className="absolute bottom-5 left-5 z-20 w-24 h-24 rounded-full border border-white/25 bg-[#040710]/70 flex items-center justify-center"
            aria-label="Movement thumbstick"
          >
            <div
              className="w-9 h-9 rounded-full bg-[#00d0ff]/80 border border-white/60 pointer-events-none"
              style={{
                transform: `translate(${stickKnob.x}px, ${stickKnob.y}px)`,
              }}
            />
          </div>

          {(hoveredTarget || hasFloorTeleportTarget) && (
            <button
              type="button"
              onPointerDown={stopUiPointerProp}
              onClick={(e) => {
                e.stopPropagation();
                spatialAudioSystem.start();
                inputRef.current.queueInteract();
              }}
              className="absolute bottom-7 right-5 z-20 px-4 py-3 rounded-full bg-[#e5c158] text-[#070a12] font-mono text-xs font-bold shadow-xl border border-white/30"
            >
              {hoveredTarget
                ? `◈ ${t('mobile.interact', loc)}`
                : isRu
                ? 'Шаги ↗'
                : 'Step ↗'}
            </button>
          )}
        </>
      )}

      {/* Subtle Whisper / Audio Captions */}
      {whisperText && (
        <div className="pointer-events-none absolute top-20 left-1/2 -translate-x-1/2 z-10 bg-[#050811]/95 border border-[#e5c158]/60 px-5 py-2.5 rounded-md shadow-xl">
          <p className="font-display text-sm tracking-[0.16em] text-white">
            {whisperText}
          </p>
        </div>
      )}

      {captionText && (
        <div className="pointer-events-none absolute bottom-6 left-1/2 -translate-x-1/2 z-10 bg-[#050811]/95 border border-white/25 px-4 py-2 rounded-md text-xs font-mono text-white shadow-xl">
          {captionText}
        </div>
      )}

      {webglError && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#04060c] text-[#f3ede2] p-6 z-30">
          <div className="max-w-md border border-[#c8a464]/40 bg-[#0b0e18] p-6 rounded text-center space-y-3">
            <div className="font-display text-base text-[#e5c158] tracking-widest uppercase">
              {t('entry.title', loc)}
            </div>
            <p className="font-mono text-xs text-[#a89f91]">{webglError}</p>
          </div>
        </div>
      )}

      {/* Minimal Top HUD (Single unobstructed row, zero overlap) */}
      <header
        onPointerDown={stopUiPointerProp}
        onPointerUp={stopUiPointerProp}
        onClick={stopUiPointerProp}
        className="pointer-events-none absolute inset-x-3 sm:inset-x-6 top-3 sm:top-4 z-10 flex items-center justify-between gap-2"
      >
        {/* Left: Current Location */}
        <button
          onClick={() => handleGoToZone('nexus')}
          className="pointer-events-auto flex items-center gap-2 rounded-md border border-white/15 bg-[#050812]/92 px-2.5 sm:px-3 py-1.5 text-left hover:border-[#00d0ff]/60 transition-colors min-w-0"
        >
          <span className="text-sm text-[#00d0ff] shrink-0">◈</span>
          <span className="font-mono text-[10px] font-semibold tracking-[0.14em] text-[#eef2f7] truncate max-w-[130px] sm:max-w-[220px]">
            {channelLocationLabel}
          </span>
        </button>

        {/* Center: Gallery, Collection Map, Journal, Focus */}
        <nav
          aria-label="Primary Controls"
          className="pointer-events-auto flex items-center gap-1 rounded-md border border-white/15 bg-[#050812]/92 p-1 font-mono text-[10px]"
        >
          <button
            onClick={() => {
              spatialAudioSystem.start();
              if (hubState.location === 'gallery') {
                engineRef.current?.transitionToDestination('THRESHOLD');
              } else {
                engineRef.current?.transitionToDestination('GALLERY');
              }
            }}
            className={`px-2.5 sm:px-3 py-1.5 rounded transition-colors ${
              hubState.location === 'gallery'
                ? 'bg-[#e5c158] text-[#070a12] font-bold'
                : 'text-[#e5c158] hover:bg-white/[0.06]'
            }`}
          >
            {t('nav.gallery', loc)}
          </button>

          <button
            onClick={() =>
              setObservatoryTab((prev) =>
                prev === 'archive' ? 'none' : 'archive'
              )
            }
            className={`px-2.5 sm:px-3 py-1.5 rounded transition-colors ${
              observatoryTab === 'archive'
                ? 'bg-white text-[#050812] font-bold'
                : 'text-[#d2dae6] hover:text-white'
            }`}
          >
            {t('nav.map', loc)}
          </button>

          <button
            onClick={() =>
              setObservatoryTab((prev) =>
                prev === 'journal' ? 'none' : 'journal'
              )
            }
            className={`hidden md:inline-block px-3 py-1.5 rounded transition-colors ${
              observatoryTab === 'journal'
                ? 'bg-white text-[#050812] font-bold'
                : 'text-[#d2dae6] hover:text-white'
            }`}
          >
            {t('nav.journal', loc)}
          </button>

          <button
            onClick={() => {
              if (currentMusicWorld || currentCollectionMeta || hubState.location === 'threshold') {
                engineRef.current?.activateSpatialArtPlayer(!spatialPlaying);
              } else {
                setTheatreWorldId(null);
                setTheatreMediaMode(currentRoomNode ? 'artwork-audio' : 'youtube');
                setTheatreVideoIndex(primaryFilmIndex);
              }
            }}
            aria-label={
              currentMusicWorld
                ? `${t('artplayer.play', loc)}: ${isRu ? currentMusicWorld.titleRu : currentMusicWorld.title}`
                : currentCollectionMeta
                ? `${t('artplayer.play', loc)}: ${isRu ? currentCollectionMeta.titleRu : currentCollectionMeta.title}`
                : currentRoomNode
                ? `${t('nav.watch_in_game', loc)}: ${currentRoomNode.num}`
                : `${t('artplayer.play', loc)}: 00`
            }
            title={t('artplayer.play', loc)}
            className={`hidden sm:inline-block px-3 py-1.5 rounded font-bold transition-colors ${
              spatialPlaying
                ? 'bg-[#e5c158] text-[#070a12] hover:bg-[#f2d681]'
                : 'bg-[#00d0ff] text-[#03070e] hover:bg-[#5ce0ff]'
            }`}
          >
            {currentMusicWorld
              ? `${spatialPlaying ? '■' : '▶'} ${currentMusicWorld.symbol}`
              : currentCollectionMeta
              ? `${spatialPlaying ? '■' : '▶'} ${currentCollectionMeta.symbol}`
              : currentRoomNode
              ? `◈ ${currentRoomNode.num}`
              : `${spatialPlaying ? '■' : '▶'} 00`}
          </button>
        </nav>

        {/* Right: Locale, VR, Sound, Menu */}
        <div className="pointer-events-auto flex items-center gap-1 rounded-md border border-white/15 bg-[#050812]/92 p-1 font-mono text-[10px]">
          <button
            onClick={() =>
              hubPlayerState.setLocale(loc === 'en' ? 'ru' : 'en')
            }
            className="hidden sm:inline-block px-2 py-1.5 rounded text-[#9fb1c8] hover:text-white"
            aria-label="Toggle language"
          >
            {loc.toUpperCase()}
          </button>

          {vrSupported && (
            <button
              onClick={() => {
                spatialAudioSystem.start();
                void webxrManager.toggleVRSession();
              }}
              className={`px-2.5 py-1.5 rounded transition-colors ${
                xrActive
                  ? 'bg-[#e5c158] text-[#0b0a09] font-bold'
                  : 'text-[#e5c158] hover:bg-white/[0.06]'
              }`}
            >
              {xrActive ? 'Exit VR' : 'VR'}
            </button>
          )}

          <button
            onClick={() => {
              hubPlayerState.toggleAudioMuted();
              if (engineRef.current?.isPaused()) {
                engineRef.current.mountWorldLockedPausePanel();
              }
            }}
            className={`px-2 sm:px-2.5 py-1.5 rounded transition-colors ${
              hubState.audio.muted
                ? 'text-[#ff7676] bg-[#ff6b6b]/15'
                : 'text-[#d8cfc0] hover:text-white'
            }`}
          >
            {hubState.audio.muted
              ? isRu
                ? 'Тихо'
                : 'Muted'
              : isRu
              ? 'Звук'
              : 'Sound'}
          </button>

          <button
            onClick={() => engineRef.current?.togglePause()}
            className={`px-2.5 sm:px-3 py-1.5 rounded transition-colors ${
              isPaused
                ? 'bg-[#e5c158] text-[#0b0a09] font-bold'
                : 'text-[#d8cfc0] hover:bg-white/[0.06] hover:text-white'
            }`}
          >
            {isPaused ? `▶ ${t('nav.resume', loc)}` : t('nav.menu', loc)}
          </button>
        </div>
      </header>

      {/* Clean Menu & Pause Overlay */}
      {isPaused && (
        <div
          onPointerDown={stopUiPointerProp}
          onPointerUp={stopUiPointerProp}
          onClick={stopUiPointerProp}
          className="absolute top-16 right-4 sm:right-6 w-[340px] max-w-[calc(100vw-2rem)] bg-[#060912]/96 border border-white/15 rounded-lg p-5 text-xs text-[#e8e2d5] shadow-2xl z-20 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <span className="font-display text-sm font-semibold text-[#00d0ff] tracking-wider truncate pr-2">
              {channelLocationLabel}
            </span>
            <button
              onClick={() => engineRef.current?.setPaused(false)}
              className="px-3 py-1.5 rounded bg-[#00d0ff] text-[#03070e] font-mono font-bold text-[10px] shrink-0"
            >
              {t('nav.resume', loc)}
            </button>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between font-mono text-[10px] text-[#b4c0d2]">
              <span>{isRu ? 'Громкость' : 'Master Volume'}</span>
              <span>
                {hubState.audio.muted
                  ? 'MUTED'
                  : `${Math.round(hubState.audio.master * 100)}%`}
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.02}
              value={hubState.audio.master}
              onChange={(e) => {
                hubPlayerState.setAudioVolume('master', parseFloat(e.target.value));
                engineRef.current?.mountWorldLockedPausePanel();
              }}
              className="w-full accent-[#00d0ff] h-1.5"
            />
          </div>

          <div className="grid grid-cols-2 gap-2 font-mono text-[10px]">
            <button
              onClick={() => {
                engineRef.current?.setPaused(false);
                setObservatoryTab('journal');
              }}
              className="py-2 px-3 rounded border border-white/15 bg-white/[0.04] text-[#dce5f2] hover:border-[#00d0ff]"
            >
              {t('nav.journal', loc)}
            </button>
            <button
              onClick={() => {
                engineRef.current?.setPaused(false);
                setObservatoryTab('music');
              }}
              className="py-2 px-3 rounded border border-white/15 bg-white/[0.04] text-[#dce5f2] hover:border-[#00d0ff]"
            >
              {t('nav.music', loc)}
            </button>
            <button
              onClick={() => {
                engineRef.current?.setPaused(false);
                setObservatoryTab('audio');
              }}
              className="py-2 px-3 rounded border border-white/15 bg-white/[0.04] text-[#dce5f2] hover:border-[#00d0ff]"
            >
              {isRu ? 'Микшер' : 'Audio Mixer'}
            </button>
            <button
              onClick={() => {
                engineRef.current?.setPaused(false);
                setObservatoryTab('comfort');
              }}
              className="py-2 px-3 rounded border border-white/15 bg-white/[0.04] text-[#dce5f2] hover:border-[#00d0ff]"
            >
              {isRu ? 'Комфорт VR' : 'VR Comfort'}
            </button>
            <button
              onClick={() =>
                hubPlayerState.setLocale(loc === 'en' ? 'ru' : 'en')
              }
              className="py-2 px-3 rounded border border-white/15 bg-white/[0.04] text-[#e5c158]"
            >
              {loc === 'en' ? 'Language: EN' : 'Язык: RU'}
            </button>
            <button
              onClick={() =>
                hubPlayerState.setComfortMode(
                  hubState.comfort.locomotion === 'teleport'
                    ? 'smooth'
                    : 'teleport'
                )
              }
              className="py-2 px-3 rounded border border-white/15 bg-white/[0.04] text-[#e5c158]"
            >
              {hubState.comfort.locomotion.toUpperCase()}
            </button>
          </div>

          {(hubState.location !== 'threshold' || onOpenStudioSection) && (
            <div className="border-t border-white/10 pt-3 flex flex-wrap gap-2 font-mono text-[10px]">
              {hubState.location !== 'threshold' && (
                <button
                  onClick={() => handleGoToZone('nexus')}
                  className="w-full py-2 rounded bg-white/10 hover:bg-white/15 text-white"
                >
                  {`↺ ${t('nav.nexus', loc)}`}
                </button>
              )}
              {onOpenStudioSection && (
                <>
                  <button
                    onClick={() => {
                      engineRef.current?.setPaused(false);
                      onOpenStudioSection('registry');
                    }}
                    className="flex-1 py-1.5 rounded border border-white/12 text-[#b4c0d2] hover:text-white"
                  >
                    {isRu ? 'Граф мира' : 'World Graph'}
                  </button>
                  <button
                    onClick={() => {
                      engineRef.current?.setPaused(false);
                      onOpenStudioSection('manifests');
                    }}
                    className="flex-1 py-1.5 rounded border border-white/12 text-[#b4c0d2] hover:text-white"
                  >
                    {isRu ? 'Манифесты' : 'Room Bible'}
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      )}

      {/* Observatory Modal (Collection Map, Discovery Journal, Soundtracks, Links, Mixer, Comfort) */}
      <ChannelArchiveModal
        activeTab={observatoryTab}
        onSelectTab={(tab) => setObservatoryTab(tab)}
        onClose={() => setObservatoryTab('none')}
        hubState={hubState}
        telemetry={telemetry}
        activeChannel={activeChannel}
        onOpenTheatre={(idx, mode = 'artwork-audio') => {
          setObservatoryTab('none');
          setTheatreWorldId(null);
          setTheatreMediaMode(mode);
          setTheatreVideoIndex(idx);
        }}
        onOpenStandaloneVideo={(worldId) => {
          setObservatoryTab('none');
          spatialAudioSystem.start();
          const st = hubPlayerState.getState();
          const targetWorld = STANDALONE_WORLD_BY_ID[worldId];
          if (
            st.location === 'collection-hall' &&
            targetWorld?.collectionId === st.currentCollectionId &&
            engineRef.current
          ) {
            engineRef.current.setSpatialCollectionTrack(worldId, true);
            return;
          }
          if (engineRef.current) {
            engineRef.current.requestSpatialAutoplayOnNextTransition();
            engineRef.current.transitionToDestination(`MUSIC_WORLD:${worldId}`);
          } else {
            hubPlayerState.enterMusicWorld(worldId);
          }
        }}
        onEnterRoom={(roomId) => {
          spatialAudioSystem.start();
          if (engineRef.current) {
            engineRef.current.transitionToDestination(roomId, {
              status: 'ready',
            });
          } else {
            hubPlayerState.enterRoom(roomId);
          }
        }}
        onEnterSector={(seg) => {
          const targetBranch = seg === 2 ? 'descend' : 'ascend';
          spatialAudioSystem.start();
          if (engineRef.current) {
            engineRef.current.transitionToCorridorSegment(targetBranch, seg);
          } else {
            hubPlayerState.setCorridorSegment(targetBranch, seg);
          }
        }}
        onEnterGallery={() => {
          spatialAudioSystem.start();
          if (engineRef.current) {
            engineRef.current.transitionToDestination('GALLERY');
          } else {
            hubPlayerState.enterGallery();
          }
        }}
        onEnterCollectionHall={(collectionId) => {
          spatialAudioSystem.start();
          if (engineRef.current) {
            engineRef.current.transitionToDestination(
              `COLLECTION_HALL:${collectionId}`
            );
          } else {
            hubPlayerState.enterCollectionHall(collectionId);
          }
        }}
        onEnterMusicWorld={(worldId) => {
          spatialAudioSystem.start();
          if (engineRef.current) {
            engineRef.current.transitionToDestination(`MUSIC_WORLD:${worldId}`);
          } else {
            hubPlayerState.enterMusicWorld(worldId);
          }
        }}
        onSyncPausePanel={() => {
          if (engineRef.current?.isPaused()) {
            engineRef.current.mountWorldLockedPausePanel();
          }
        }}
        onReplayAwakening={() => {
          hubPlayerState.replayOnboarding();
        }}
      />

      {/* Focus Mode: Artwork + Audio + Unabridged Essay + In-Game YouTube Player */}
      <QuestTheatreModal
        videoIndex={theatreVideoIndex}
        standaloneWorldId={theatreWorldId}
        initialMediaMode={theatreMediaMode}
        hubState={hubState}
        engineIsPaused={isPaused}
        onSelectVideoIndex={(idx) => {
          setTheatreWorldId(null);
          setTheatreVideoIndex(idx);
        }}
        onSelectStandaloneWorld={(worldId) => {
          setTheatreVideoIndex(null);
          setTheatreMediaMode('youtube');
          setTheatreWorldId(worldId);
        }}
        onClose={() => {
          setTheatreVideoIndex(null);
          setTheatreWorldId(null);
          engineRef.current?.clearFocusCameraTarget();
        }}
        onEnterRoom={(roomId) => {
          spatialAudioSystem.start();
          if (engineRef.current) {
            engineRef.current.transitionToDestination(roomId, {
              status: 'ready',
            });
          } else {
            hubPlayerState.enterRoom(roomId);
          }
        }}
        onEnterCollectionHall={(collectionId) => {
          spatialAudioSystem.start();
          if (engineRef.current) {
            engineRef.current.transitionToDestination(
              `COLLECTION_HALL:${collectionId}`
            );
          } else {
            hubPlayerState.enterCollectionHall(collectionId);
          }
        }}
        onEnterMusicWorld={(worldId) => {
          spatialAudioSystem.start();
          if (engineRef.current) {
            engineRef.current.transitionToDestination(`MUSIC_WORLD:${worldId}`);
          } else {
            hubPlayerState.enterMusicWorld(worldId);
          }
        }}
      />
    </div>
  );
};
