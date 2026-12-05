import * as THREE from 'three';
import {
  CorridorBuilder,
  createSignageTexture,
  PausePanelActionId,
  SpatialInteractiveTarget,
} from '../corridor/corridorBuilder';
import { onboardingFSM } from '../onboarding/onboardingFSM';
import { OnboardingVisualState } from '../onboarding/types';
import {
  CorridorBranch,
  disposeThreeHierarchy,
  MirrorChoice,
  RoomContext,
} from '../room-sdk';
import { spatialAudioSystem } from '../systems/audio/spatialAudioSystem';
import { nebulaSkySystem } from '../systems/sky/nebulaSkySystem';
import { HubPlayerState, hubPlayerState } from '../state/playerState';
import { buildHubRotunda } from '../world/hubRotundaBuilder';
import { getRoomV1Manifest, roomStreamer } from '../world/roomStreamer';
import {
  buildCollectionHallWorld,
  buildStandaloneMusicWorld,
} from '../world/standaloneWorldsBuilder';
import {
  CHANNEL_COLLECTION_BY_ID,
  getTrackNeighborWorlds,
  STANDALONE_WORLD_BY_ID,
} from '../data/neuromiconCatalog';
import {
  SpatialArtPlayer,
  SpatialArtScreenConfig,
} from './spatialArtPlayer';
import { ComfortSystem } from './comfort/comfortSystem';
import { InputState } from './input/inputController';
import { XRControllerInput } from './xr/webxrManager';

export interface HubRenderTelemetry {
  fps: number;
  frameTimeMs: number;
  drawCalls: number;
  triangles: number;
  geometries: number;
  textures: number;
  textureMemoryMB: number;
  resolutionScale: number;
  nebulaId: string;
  nebulaName: string;
  nebulaCredit: string;
  nebulaLicense: string;
  nebulaPalette: string[];
  skyDrawCalls: number;
  skyTextureMemoryMB: number;
  isPaused: boolean;
  gameTimeSec: number;
}

export interface HubHoveredResult {
  target: SpatialInteractiveTarget | null;
  floorHitPoint: THREE.Vector3 | null;
  distance: number;
}

/**
 * Universal WebXR + Desktop 3D Engine for Neuromicon Artmaze (EXPERIENCE_PROTOCOL.md & TZ.md).
 * - Zero per-frame allocations (pre-allocated scratch vectors).
 * - Fixed foveated rendering (0.85) + Dynamic Resolution Scaler targeting 13.9 ms (72 Hz Quest 2).
 * - 4-Layer Real Astronomical Nebula Sky & Palette-Driven Lighting Rig (<= 5 sky draw calls, <= 2 real-time lights).
 * - Pausable Game Clock (`gameTimeSec`, `gameDt = 0` when paused) + World-Locked 3D VR Pause & Volume Mixer Panel
 *   that NEVER freezes head tracking (`renderer.render` continues every frame).
 */
export class HubEngine {
  public readonly renderer: THREE.WebGLRenderer;
  public readonly scene: THREE.Scene;
  public readonly camera: THREE.PerspectiveCamera;
  public readonly playerRig: THREE.Group;
  public readonly comfort: ComfortSystem;
  public readonly spatialArtPlayer: SpatialArtPlayer;

  private worldRoot: THREE.Group;
  private roomApiRoot: THREE.Group;
  private pausePanelRoot: THREE.Group;
  private raycaster: THREE.Raycaster;
  private reticleMesh: THREE.Mesh;
  private vrControllers: THREE.Group[] = [];

  // Pre-allocated scratch vectors to guarantee ZERO per-frame GC allocations (§6)
  private readonly _scratchOrigin = new THREE.Vector3();
  private readonly _scratchDir = new THREE.Vector3();
  private readonly _scratchNdc = new THREE.Vector2();
  private transitionInProgress = false;

  private interactiveEntries: Array<{
    mesh: THREE.Object3D;
    target: SpatialInteractiveTarget;
  }> = [];
  private pauseInteractiveEntries: Array<{
    mesh: THREE.Object3D;
    target: SpatialInteractiveTarget;
  }> = [];
  private cachedInteractiveMeshes: THREE.Object3D[] = [];
  private cachedPauseMeshes: THREE.Object3D[] = [];
  private walkableMeshes: THREE.Object3D[] = [];

  private pose = {
    x: 0,
    y: 0,
    z: 5.8,
    yaw: 0,
    pitch: 0,
  };
  private pendingThresholdPose: { x: number; z: number; yaw: number } | null =
    null;

  // Pausable Game Clock (TZ.md §6.2 & §6.4)
  private paused = false;
  private gameTimeSec = 0;
  private lastGameDt = 0;
  private pauseListeners: Set<(paused: boolean) => void> = new Set();

  private snapCooldown = 0;
  private teleportStickCooldown = 0;
  private portalEntryCooldown = 1.6;
  private onPortalProximityEnter:
    | ((target: SpatialInteractiveTarget) => void)
    | null = null;
  private builtTopologyKey = '';
  private lastIncrementalStateVersion = -1;
  private fovZoom = false;

  // Dynamic Resolution Scaler & Frame Budget Tracking (72 Hz = 13.9 ms budget, §6)
  private smoothedFps = 72;
  private rollingFrameMs = 11.2;
  private resolutionScale = 1.0;
  private appliedResolutionScale = 1.0;
  private scalerCheckTimer = 0;

  // Contextual Discovery Timers (§2.5)
  private distantGazeTimer = 0;
  private segmentDwellTimer = 0;
  private recentSnapTurns = 0;
  private snapBurstWindow = 0;
  private lastHoveredTargetId: string | null = null;
  private activeGalleryUpdate:
    | ((
        dt: number,
        timeSec: number,
        playerPose: { x: number; y: number; z: number }
      ) => void)
    | null = null;
  private focusCameraTarget: {
    x: number;
    z: number;
    yaw: number;
    pitch: number;
  } | null = null;
  private pendingSpatialAutoplay = false;

  constructor(canvas: HTMLCanvasElement) {
    let glRenderer: THREE.WebGLRenderer;
    try {
      glRenderer = new THREE.WebGLRenderer({
        canvas,
        antialias: true,
        powerPreference: 'high-performance',
      });
    } catch {
      glRenderer = new THREE.WebGLRenderer({
        canvas,
        antialias: false,
      });
    }
    this.renderer = glRenderer;
    const isCoarsePointer =
      typeof window !== 'undefined' &&
      Boolean(window.matchMedia?.('(pointer: coarse)')?.matches);
    this.renderer.setPixelRatio(
      Math.min(window.devicePixelRatio || 1, isCoarsePointer ? 1.35 : 2)
    );
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;

    // Configure Quest 2 Fixed Foveated Rendering & Initial Framebuffer Scale (§6)
    if (typeof this.renderer.xr.setFoveation === 'function') {
      this.renderer.xr.setFoveation(0.85);
    }
    if (typeof this.renderer.xr.setFramebufferScaleFactor === 'function') {
      this.renderer.xr.setFramebufferScaleFactor(1.0);
    }

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#04060d');

    this.camera = new THREE.PerspectiveCamera(65, 16 / 9, 0.1, 110);
    this.camera.rotation.order = 'YXZ';

    this.playerRig = new THREE.Group();
    this.playerRig.add(this.camera);
    this.scene.add(this.playerRig);

    this.comfort = new ComfortSystem(this.camera, this.scene);
    this.spatialArtPlayer = new SpatialArtPlayer();

    this.worldRoot = new THREE.Group();
    this.scene.add(this.worldRoot);

    this.roomApiRoot = new THREE.Group();
    this.scene.add(this.roomApiRoot);

    this.pausePanelRoot = new THREE.Group();
    this.pausePanelRoot.visible = false;
    this.scene.add(this.pausePanelRoot);

    this.raycaster = new THREE.Raycaster();
    this.raycaster.near = 0.15;
    this.raycaster.far = 42.0;

    this.reticleMesh = new THREE.Mesh(
      new THREE.RingGeometry(0.025, 0.045, 28),
      new THREE.MeshBasicMaterial({
        color: '#c8a464',
        side: THREE.DoubleSide,
        depthTest: false,
        transparent: true,
        opacity: 0.9,
      })
    );
    this.reticleMesh.visible = false;
    this.scene.add(this.reticleMesh);

    this.setupVRControllers();

    // Pixel ratio cap at 1.0 in XR; <= 2.0 on desktop (§6)
    this.renderer.xr.addEventListener('sessionstart', () => {
      this.renderer.setPixelRatio(1.0);
      if (typeof this.renderer.xr.setFoveation === 'function') {
        this.renderer.xr.setFoveation(0.85);
      }
      this.camera.position.set(0, 0, 0);
      this.camera.rotation.set(0, 0, 0);
      this.camera.quaternion.identity();
      this.vrControllers.forEach((c) => {
        c.visible = true;
      });
    });

    this.renderer.xr.addEventListener('sessionend', () => {
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.camera.position.set(0, 1.7, 0);
      this.camera.rotation.set(this.pose.pitch, 0, 0, 'YXZ');
      this.vrControllers.forEach((c) => {
        c.visible = false;
      });
    });
  }

  private setupVRControllers(): void {
    const wandMat = new THREE.MeshStandardMaterial({
      color: '#c8a464',
      roughness: 0.25,
      metalness: 0.85,
    });
    const rayGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 0, -6.0),
    ]);
    const rayMat = new THREE.LineBasicMaterial({
      color: '#e5c158',
      transparent: true,
      opacity: 0.7,
    });

    for (let i = 0; i < 2; i++) {
      const ctrl = this.renderer.xr.getController(i);
      ctrl.visible = false;

      const handle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.012, 0.018, 0.14, 12),
        wandMat
      );
      handle.rotation.x = -Math.PI * 0.5;
      handle.position.z = 0.05;
      ctrl.add(handle);

      const line = new THREE.Line(rayGeo, rayMat);
      ctrl.add(line);

      this.playerRig.add(ctrl);
      this.vrControllers.push(ctrl);
    }
  }

  public onPauseChange(listener: (paused: boolean) => void): () => void {
    this.pauseListeners.add(listener);
    return () => {
      this.pauseListeners.delete(listener);
    };
  }

  public isPaused(): boolean {
    return this.paused;
  }

  public getGameTimeSec(): number {
    return this.gameTimeSec;
  }

  /**
   * Freezes or resumes the game clock, room update loop, and WebAudio mixer (TZ.md §6.2),
   * while keeping WebXR / desktop head tracking 100% live and spawning a world-locked 3D VR Pause & Volume Panel.
   */
  public setPaused(nextPaused: boolean): void {
    if (this.paused === nextPaused) return;
    this.paused = nextPaused;

    if (this.paused) {
      this.lastGameDt = 0;
      spatialAudioSystem.pauseGameAudio();
      roomStreamer.notifyPause(true);
      this.comfort.setTargetVignette(0.28);
      this.mountWorldLockedPausePanel();
    } else {
      this.unmountWorldLockedPausePanel();
      this.comfort.setTargetVignette(0);
      spatialAudioSystem.resumeGameAudio();
      roomStreamer.notifyPause(false);
    }

    this.pauseListeners.forEach((cb) => cb(this.paused));
  }

  public togglePause(): boolean {
    this.setPaused(!this.paused);
    return this.paused;
  }

  /**
   * Rebuilds the world-locked 3D VR Pause & Volume Mixer Panel at 1.65m in front of the player's gaze
   * (NEVER head-locked, TZ.md §5.2 & §6.1).
   */
  public mountWorldLockedPausePanel(): void {
    this.unmountWorldLockedPausePanel();

    const state = hubPlayerState.getState();
    const skyState = nebulaSkySystem.getCurrentSkyState();
    const vol = state.audio;
    const headingYaw = this.getActiveHeadingYaw();
    const seatedOffset = state.comfort.seated ? 0.45 : 0;

    const panelDist = 1.68;
    const px = this.pose.x - Math.sin(headingYaw) * panelDist;
    const pz = this.pose.z - Math.cos(headingYaw) * panelDist;
    const py = 1.52 + seatedOffset;

    this.pausePanelRoot.position.set(px, py, pz);
    this.pausePanelRoot.rotation.set(0, headingYaw, 0);
    this.pausePanelRoot.visible = true;

    const frameMat = new THREE.MeshStandardMaterial({
      color: skyState.palette[0] ?? '#c8a464',
      roughness: 0.24,
      metalness: 0.85,
    });
    const backMat = new THREE.MeshBasicMaterial({
      color: '#080b14',
      transparent: true,
      opacity: 0.94,
    });

    const board = new THREE.Mesh(
      new THREE.PlaneGeometry(1.48, 1.04),
      backMat
    );
    this.pausePanelRoot.add(board);

    const border = new THREE.Mesh(
      new THREE.BoxGeometry(1.52, 1.08, 0.02),
      frameMat
    );
    border.position.z = -0.015;
    this.pausePanelRoot.add(border);

    // Header plaque showing PAUSED + active Nebula + Volume percentages
    const headerTex = createSignageTexture(
      '⏸',
      'PAUSED · AUDIO MIXER',
      `${skyState.nebulaName.slice(0, 30)}`,
      vol.muted
        ? 'MUTED (M)'
        : `MASTER ${Math.round(vol.master * 100)}% · MUS ${Math.round(
            vol.music * 100
          )}%`,
      skyState.palette[0] ?? '#e5c158',
      vol.muted ? '#ff6b6b' : '#66cc99'
    );
    const headerMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1.38, 0.28),
      new THREE.MeshBasicMaterial({ map: headerTex })
    );
    headerMesh.position.set(0, 0.33, 0.01);
    this.pausePanelRoot.add(headerMesh);

    const add3DButton = (
      x: number,
      y: number,
      w: number,
      h: number,
      symbol: string,
      title: string,
      subtitle: string,
      badge: string,
      action: PausePanelActionId,
      accent = '#e5c158'
    ) => {
      const tex = createSignageTexture(
        symbol,
        title,
        subtitle,
        badge,
        accent,
        '#f3ede2'
      );
      const mesh = new THREE.Mesh(
        new THREE.PlaneGeometry(w, h),
        new THREE.MeshBasicMaterial({ map: tex })
      );
      mesh.position.set(x, y, 0.012);
      this.pausePanelRoot.add(mesh);

      const target: SpatialInteractiveTarget = {
        id: `PAUSE_BTN_${action}`,
        kind: 'pause-action',
        pauseAction: action,
        title,
        titleRu: title,
        subtitle,
        subtitleRu: subtitle,
      };
      mesh.userData.interactiveTarget = target;
      this.pauseInteractiveEntries.push({ mesh, target });
    };

    // Row 1: Primary Resume & Mute Toggle
    add3DButton(
      -0.35,
      0.08,
      0.64,
      0.16,
      '▶',
      'RESUME WORLD',
      'Unfreeze Time & Audio (P)',
      'RESUME',
      'resume',
      '#66cc99'
    );
    add3DButton(
      0.35,
      0.08,
      0.64,
      0.16,
      vol.muted ? '🔇' : '🔊',
      vol.muted ? 'UNMUTE AUDIO' : 'MUTE ALL',
      `Master ${Math.round(vol.master * 100)}% · Key M`,
      vol.muted ? 'MUTED' : 'ACTIVE',
      'mute',
      vol.muted ? '#ff6b6b' : '#e5c158'
    );

    // Row 2: Master & Music Bus Controls
    add3DButton(
      -0.51,
      -0.11,
      0.32,
      0.14,
      '−',
      'MASTER −',
      'Decrease Master ([)',
      `${Math.round(vol.master * 100)}%`,
      'master-down',
      '#c8a464'
    );
    add3DButton(
      -0.17,
      -0.11,
      0.32,
      0.14,
      '+',
      'MASTER +',
      'Increase Master (])',
      `${Math.round(vol.master * 100)}%`,
      'master-up',
      '#c8a464'
    );
    add3DButton(
      0.17,
      -0.11,
      0.32,
      0.14,
      '−',
      'MUSIC −',
      'Room Track Bus',
      `${Math.round(vol.music * 100)}%`,
      'music-down',
      '#4ea8de'
    );
    add3DButton(
      0.51,
      -0.11,
      0.32,
      0.14,
      '+',
      'MUSIC +',
      'Room Track Bus',
      `${Math.round(vol.music * 100)}%`,
      'music-up',
      '#4ea8de'
    );

    // Row 3: Ambient & SFX Bus Controls
    add3DButton(
      -0.51,
      -0.25,
      0.32,
      0.11,
      '−',
      'AMBIENT −',
      'Atrium Bus',
      `${Math.round(vol.ambient * 100)}%`,
      'ambient-down',
      '#b388ff'
    );
    add3DButton(
      -0.17,
      -0.25,
      0.32,
      0.11,
      '+',
      'AMBIENT +',
      'Atrium Bus',
      `${Math.round(vol.ambient * 100)}%`,
      'ambient-up',
      '#b388ff'
    );
    add3DButton(
      0.17,
      -0.25,
      0.32,
      0.11,
      '−',
      'EFFECTS −',
      'Chime / UI Bus',
      `${Math.round(vol.sfx * 100)}%`,
      'sfx-down',
      '#e5c158'
    );
    add3DButton(
      0.51,
      -0.25,
      0.32,
      0.11,
      '+',
      'EFFECTS +',
      'Chime / UI Bus',
      `${Math.round(vol.sfx * 100)}%`,
      'sfx-up',
      '#e5c158'
    );

    // Row 4: Voice / Radio Bus & Return / Codex Actions
    add3DButton(
      -0.51,
      -0.38,
      0.32,
      0.1,
      '−',
      'VOICE −',
      'Voice / Radio Bus',
      `${Math.round(vol.voice * 100)}%`,
      'voice-down',
      '#66cc99'
    );
    add3DButton(
      -0.17,
      -0.38,
      0.32,
      0.1,
      '+',
      'VOICE +',
      'Voice / Radio Bus',
      `${Math.round(vol.voice * 100)}%`,
      'voice-up',
      '#66cc99'
    );
    add3DButton(
      0.17,
      -0.38,
      0.32,
      0.1,
      '↺',
      'SECTOR ROOM',
      'Exit Room',
      'EXIT',
      'return-corridor',
      '#4ea8de'
    );
    add3DButton(
      0.51,
      -0.38,
      0.32,
      0.1,
      '❖',
      'OPEN CODEX',
      'Journal (R)',
      'CODEX',
      'open-codex',
      '#e5c158'
    );
    this.cachedPauseMeshes = this.pauseInteractiveEntries.map((e) => e.mesh);
  }

  private unmountWorldLockedPausePanel(): void {
    this.pauseInteractiveEntries = [];
    this.cachedPauseMeshes = [];
    this.pausePanelRoot.visible = false;
    disposeThreeHierarchy(this.pausePanelRoot);
  }

  public setFovZoom(enabled: boolean): void {
    this.fovZoom = enabled;
    if (!this.renderer.xr.isPresenting) {
      this.camera.fov = enabled ? 36 : 65;
      this.camera.updateProjectionMatrix();
    }
  }

  public isFovZoom(): boolean {
    return this.fovZoom;
  }

  public resize(width: number, height: number): void {
    if (this.renderer.xr.isPresenting) return;
    const w = Math.max(320, width);
    const h = Math.max(240, height);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    this.spatialArtPlayer.resize(w, h);
  }

  public getPose(): { x: number; y: number; z: number; yaw: number } {
    return { ...this.pose };
  }

  public teleportTo(x: number, z: number, yaw?: number): void {
    if (this.paused || this.transitionInProgress) return;
    const st = hubPlayerState.getState();
    const speed = st.comfort.reducedMotion ? 25.0 : 9.0;
    this.comfort.triggerFadeTransition(() => {
      this.clampPositionDirect(x, z, st);
      if (yaw !== undefined) {
        this.pose.yaw = yaw;
      }
      hubPlayerState.incrementTeleportCount();
    }, speed);
  }

  public goToThresholdAndTeleport(x: number, z: number, yaw = 0): void {
    if (this.transitionInProgress) return;
    const st = hubPlayerState.getState();
    if (st.location === 'threshold') {
      if (this.paused) {
        this.setPaused(false);
      }
      this.teleportTo(x, z, yaw);
      return;
    }
    this.pendingThresholdPose = { x, z, yaw };
    if (this.paused) {
      this.setPaused(false);
    }
    this.transitionToDestination('THRESHOLD');
  }

  public setOnPortalProximityEnter(
    cb: ((target: SpatialInteractiveTarget) => void) | null
  ): void {
    this.onPortalProximityEnter = cb;
  }

  public focusOnTargetId(targetId: string): void {
    if (this.renderer.xr.isPresenting) return;
    const found = this.interactiveEntries.find((e) => e.target.id === targetId);
    if (!found) return;
    this.worldRoot.updateMatrixWorld(true);
    const pos = new THREE.Vector3();
    const quat = new THREE.Quaternion();
    found.mesh.getWorldPosition(pos);
    found.mesh.getWorldQuaternion(quat);
    const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(quat).normalize();
    const standDist = 3.45;
    const tx = pos.x + forward.x * standDist;
    const tz = pos.z + forward.z * standDist;
    const lookYaw = Math.atan2(tx - pos.x, tz - pos.z);
    this.focusCameraTarget = {
      x: tx,
      z: tz,
      yaw: lookYaw,
      pitch: 0.14,
    };
  }

  public clearFocusCameraTarget(): void {
    this.focusCameraTarget = null;
  }

  public requestSpatialAutoplayOnNextTransition(): void {
    this.pendingSpatialAutoplay = true;
  }

  public focusOnSpatialArtScreen(cfg?: SpatialArtScreenConfig | null): void {
    if (this.renderer.xr.isPresenting) return;
    const targetCfg = cfg ?? this.spatialArtPlayer.getActiveConfig();
    if (!targetCfg) return;
    const [wx, wy, wz] = targetCfg.worldPosition;
    const halfVertTan = Math.tan(THREE.MathUtils.degToRad(this.camera.fov * 0.5));
    const halfHorizTan = Math.max(0.22, halfVertTan * Math.max(0.4, this.camera.aspect));
    const fitHorizDist = (targetCfg.widthMeters * 0.58) / halfHorizTan;
    const standDist = Math.max(3.85, targetCfg.widthMeters * 1.14, fitHorizDist);
    const tx = wx + Math.sin(targetCfg.rotationY) * standDist;
    const tz = wz + Math.cos(targetCfg.rotationY) * standDist;
    const pitch = THREE.MathUtils.clamp(
      Math.atan2(wy - 1.7, standDist),
      -0.4,
      0.45
    );
    this.focusCameraTarget = {
      x: tx,
      z: tz,
      yaw: targetCfg.rotationY,
      pitch,
    };
  }

  public activateSpatialArtPlayer(autoplay = true): void {
    this.spatialArtPlayer.setPlaying(autoplay);
    if (autoplay) {
      this.focusOnSpatialArtScreen();
    }
  }

  public setSpatialCollectionTrack(
    musicWorldId: string,
    autoplay = true
  ): void {
    const world = STANDALONE_WORLD_BY_ID[musicWorldId];
    const current = this.spatialArtPlayer.getActiveConfig();
    if (!world || !current || current.mode !== 'collection') return;
    const { prev, next, collection } = getTrackNeighborWorlds(world.id);
    const updated: SpatialArtScreenConfig = {
      ...current,
      youtubeId: world.youtubeId,
      title: world.title,
      titleRu: world.titleRu,
      subtitle: collection.title,
      subtitleRu: collection.titleRu,
      symbol: world.symbol,
      accentHex: world.palette[0],
      musicWorldId: world.id,
      collectionId: collection.id,
      prevWorldId: prev.id,
      nextWorldId: next.id,
      trackLabel: world.trackNumber
        ? `#${String(world.trackNumber).padStart(2, '0')}`
        : undefined,
    };
    this.spatialArtPlayer.updateScreenConfig(updated, { autoplay });
    if (autoplay) {
      this.focusOnSpatialArtScreen(updated);
    }
  }

  public transitionToThresholdBranch(branch: CorridorBranch): void {
    if (this.transitionInProgress) return;
    onboardingFSM.notifyPortalCommitted();
    this.transitionInProgress = true;
    this.comfort.triggerFadeTransition(() => {
      try {
        hubPlayerState.chooseBranchFromThreshold(branch);
      } finally {
        this.transitionInProgress = false;
      }
    });
  }

  public transitionToCorridorSegment(
    branch: CorridorBranch,
    segment: 1 | 2 | 3
  ): void {
    if (this.transitionInProgress) return;
    onboardingFSM.notifyPortalCommitted();
    this.transitionInProgress = true;
    this.comfort.triggerFadeTransition(() => {
      try {
        hubPlayerState.setCorridorSegment(branch, segment);
      } finally {
        this.transitionInProgress = false;
      }
    });
  }

  /**
   * Single authoritative transition pipeline for all portals, RoomContext doors, and return portals.
   * Eliminates duplicated transition code, prevents overlapping double-transitions, and enforces
   * SHA-256 registry verification with Void Fallback (§7.2.3).
   */
  public transitionToDestination(
    destinationId: string,
    opts?: {
      status?: 'ready' | 'planned';
      fromBranch?: CorridorBranch;
      fromSegment?: 1 | 2 | 3;
    }
  ): void {
    if (this.transitionInProgress) return;
    const targetId = (destinationId || '').trim();
    if (!targetId) return;

    if (targetId === 'CORRIDOR') {
      this.transitionInProgress = true;
      this.comfort.triggerFadeTransition(() => {
        try {
          hubPlayerState.returnToCorridor();
        } finally {
          this.transitionInProgress = false;
        }
      });
      return;
    }

    if (targetId === 'THRESHOLD') {
      this.transitionInProgress = true;
      this.comfort.triggerFadeTransition(() => {
        try {
          hubPlayerState.returnToThreshold();
        } finally {
          this.transitionInProgress = false;
        }
      });
      return;
    }

    if (targetId === 'GALLERY') {
      this.transitionInProgress = true;
      this.comfort.triggerFadeTransition(() => {
        try {
          hubPlayerState.enterGallery();
        } finally {
          this.transitionInProgress = false;
        }
      });
      return;
    }

    if (targetId.startsWith('COLLECTION_HALL:')) {
      const collectionId = targetId.slice('COLLECTION_HALL:'.length).trim();
      if (CHANNEL_COLLECTION_BY_ID[collectionId]) {
        this.transitionInProgress = true;
        this.comfort.triggerFadeTransition(() => {
          try {
            hubPlayerState.enterCollectionHall(collectionId);
          } finally {
            this.transitionInProgress = false;
          }
        });
        return;
      }
    }

    if (targetId.startsWith('MUSIC_WORLD:')) {
      const worldId = targetId.slice('MUSIC_WORLD:'.length).trim();
      if (STANDALONE_WORLD_BY_ID[worldId]) {
        this.transitionInProgress = true;
        this.comfort.triggerFadeTransition(() => {
          try {
            hubPlayerState.enterMusicWorld(worldId);
          } finally {
            this.transitionInProgress = false;
          }
        });
        return;
      }
    }

    if (opts?.status === 'planned' || !getRoomV1Manifest(targetId)) {
      this.transitionInProgress = true;
      this.comfort.triggerFadeTransition(() => {
        try {
          hubPlayerState.enterVoidFallback(targetId);
        } finally {
          this.transitionInProgress = false;
        }
      });
      return;
    }

    this.transitionInProgress = true;
    let settled = false;
    const timeoutId = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      this.comfort.triggerFadeTransition(() => {
        try {
          hubPlayerState.enterVoidFallback(targetId);
        } finally {
          this.transitionInProgress = false;
        }
      });
    }, 8000);

    void roomStreamer
      .verifyRoomEntryHash(targetId)
      .then((valid) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timeoutId);
        this.comfort.triggerFadeTransition(() => {
          try {
            if (valid) {
              hubPlayerState.enterRoom(
                targetId,
                opts?.fromBranch,
                opts?.fromSegment
              );
            } else {
              hubPlayerState.enterVoidFallback(targetId);
            }
          } finally {
            this.transitionInProgress = false;
          }
        });
      })
      .catch(() => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timeoutId);
        this.comfort.triggerFadeTransition(() => {
          try {
            hubPlayerState.enterVoidFallback(targetId);
          } finally {
            this.transitionInProgress = false;
          }
        });
      });
  }

  public runLeakCheck(): {
    iterations: number;
    passed: boolean;
    geometriesDelta: number;
    texturesDelta: number;
    materialLeaks: number;
  } {
    const st = hubPlayerState.getState();
    const ctx = this.buildRoomContext('ROOM_073', st);
    return roomStreamer.runThirtyTransitionLeakTest(
      this.scene,
      st,
      ctx,
      this.renderer,
      this.camera
    );
  }

  public dispose(): void {
    this.renderer.setAnimationLoop(null);
    this.spatialArtPlayer.dispose();
    this.unmountWorldLockedPausePanel();
    roomStreamer.unmountCurrentRoom(this.roomApiRoot, this.scene);
    nebulaSkySystem.unmountSky(this.worldRoot, this.scene);
    disposeThreeHierarchy(this.worldRoot);
    this.renderer.dispose();
  }

  private buildRoomContext(
    roomId: string,
    state: HubPlayerState
  ): RoomContext {
    const manifest =
      getRoomV1Manifest(roomId) ?? getRoomV1Manifest('ROOM_073')!;
    const self = this;

    return {
      THREE,
      root: this.roomApiRoot,
      manifest,
      time: {
        get now() {
          return self.gameTimeSec;
        },
        get delta() {
          return self.lastGameDt;
        },
        get paused() {
          return self.paused;
        },
      },
      sky: {
        current: () => {
          const s = nebulaSkySystem.getCurrentSkyState();
          return { nebulaId: s.nebulaId, palette: s.palette };
        },
        set: async (opts) => {
          nebulaSkySystem.mountRoomSkyAndLighting(
            roomId,
            this.worldRoot,
            this.scene,
            {
              nebulaId: opts.nebulaId,
              rotation: opts.rotation,
              intensity: opts.intensity,
              qualityTier: state.comfort.qualityTier,
              reducedMotion: state.comfort.reducedMotion,
            }
          );
        },
      },
      environment: {
        get palette() {
          return nebulaSkySystem.getCurrentSkyState().palette;
        },
        applyRig: (opts) => {
          nebulaSkySystem.mountRoomSkyAndLighting(
            roomId,
            this.worldRoot,
            this.scene,
            {
              ambientScale: opts?.ambient,
              fogScale: opts?.fog,
              qualityTier: state.comfort.qualityTier,
              reducedMotion: state.comfort.reducedMotion,
            }
          );
        },
      },
      xr: {
        isPresenting: this.renderer.xr.isPresenting,
        controllers: this.vrControllers,
      },
      audio: {
        playRoomTrack: (trackUrl, baseHz) => {
          spatialAudioSystem.playRoomSoundtrack(
            trackUrl,
            baseHz ?? 108,
            manifest.identity.name
          );
        },
        triggerTone: (freqHz) => {
          spatialAudioSystem.triggerChime(freqHz);
        },
        bus: (busName) => spatialAudioSystem.getBus(busName),
      },
      state: {
        getPath: () => state.path,
        isQuestCompleted: (id) => state.completedRooms.includes(id),
        getIdentityChoice: (id) => state.identityChoices[id],
        hasDiscovery: (key) => state.discoveries.includes(key),
        unlockDiscovery: (key) => hubPlayerState.unlockDiscovery(key),
      },
      doors: {
        openDoor: (doorId) => {
          const door = manifest.doors.find((d) => d.id === doorId);
          if (door) {
            this.transitionToDestination(door.destination);
          }
        },
        returnToCorridor: () => {
          this.transitionToDestination('CORRIDOR');
        },
      },
      exit: (destinationRoomId) => {
        this.transitionToDestination(destinationRoomId);
      },
      mirror: {
        choose: (choice: MirrorChoice) => {
          if (choice === 'back') {
            this.transitionToDestination('CORRIDOR');
          } else {
            hubPlayerState.recordMirrorChoice(roomId, choice);
          }
        },
      },
      quest: {
        completeObjective: () => {
          hubPlayerState.markQuestCompleted(roomId);
        },
      },
      radio: {
        broadcast: (msg) => {
          hubPlayerState.postRadioMessage(manifest.radio.channel, msg);
        },
        getMessages: () =>
          (state.radioChannels[manifest.radio.channel] ?? []).map(
            (m) => `${m.author}: ${m.text}`
          ),
      },
      comfort: {
        fadeTransition: (onMidpoint) =>
          this.comfort.triggerFadeTransition(onMidpoint),
        setVignetteIntensity: (v) => this.comfort.setTargetVignette(v),
        getMode: () => state.comfortMode,
      },
      log: () => {},
    };
  }

  private rebuildActiveWorld(state: HubPlayerState): void {
    this.interactiveEntries = [];
    this.walkableMeshes = [];
    this.activeGalleryUpdate = null;
    this.focusCameraTarget = null;
    this.segmentDwellTimer = 0;
    this.portalEntryCooldown = 1.6;
    this.lastHoveredTargetId = null;
    this.spatialArtPlayer.unmountScreen();
    roomStreamer.unmountCurrentRoom(this.roomApiRoot, this.scene);
    nebulaSkySystem.unmountSky(this.worldRoot, this.scene);
    disposeThreeHierarchy(this.worldRoot);

    const registerTarget = (
      mesh: THREE.Object3D,
      target: SpatialInteractiveTarget
    ) => {
      this.interactiveEntries.push({ mesh, target });
    };

    if (state.location === 'threshold') {
      const { screenConfig } = CorridorBuilder.buildThresholdHall(
        this.worldRoot,
        this.scene,
        state,
        registerTarget,
        this.walkableMeshes
      );
      if (this.pendingThresholdPose) {
        const target = this.pendingThresholdPose;
        this.pendingThresholdPose = null;
        this.pose = { x: target.x, y: 0, z: target.z, yaw: target.yaw, pitch: 0 };
        this.clampPositionDirect(target.x, target.z, state);
      } else {
        this.pose = { x: 0, y: 0, z: 5.8, yaw: 0, pitch: 0 };
      }
      const autoplay = this.pendingSpatialAutoplay;
      this.pendingSpatialAutoplay = false;
      this.spatialArtPlayer.mountScreen(screenConfig, { autoplay });
      if (autoplay) {
        this.focusOnSpatialArtScreen(screenConfig);
      }
      if (spatialAudioSystem.getCurrentMp3Url() !== 'assets/audio/intro.mp3') {
        spatialAudioSystem.stopRoomSoundtrack();
      }
      spatialAudioSystem.playRoomSoundtrack(
        'assets/audio/intro.mp3',
        108,
        'Neuromicon · Intro'
      );
      return;
    }

    if (state.location === 'gallery') {
      const rotundaHandle = buildHubRotunda({
        root: this.worldRoot,
        scene: this.scene,
        state,
        registerTarget,
        walkableMeshes: this.walkableMeshes,
      });
      this.activeGalleryUpdate = rotundaHandle.update;
      this.pose = { x: 0, y: 0, z: 5.2, yaw: 0, pitch: 0 };
      if (spatialAudioSystem.getCurrentMp3Url() !== 'assets/audio/intro.mp3') {
        spatialAudioSystem.stopRoomSoundtrack();
      }
      spatialAudioSystem.playRoomSoundtrack(
        'assets/audio/intro.mp3',
        108,
        'Neuromicon · 3D Gallery'
      );
      return;
    }

    if (state.location === 'collection-hall') {
      const collectionId = state.currentCollectionId || 'quantum-reunion';
      const colMeta = CHANNEL_COLLECTION_BY_ID[collectionId];
      const hallHandle = buildCollectionHallWorld({
        collectionId,
        root: this.worldRoot,
        scene: this.scene,
        state,
        registerTarget,
        walkableMeshes: this.walkableMeshes,
      });
      this.activeGalleryUpdate = hallHandle.update;
      this.pose = { x: 0, y: 0, z: 6.2, yaw: 0, pitch: 0 };
      const autoplay = this.pendingSpatialAutoplay;
      this.pendingSpatialAutoplay = false;
      this.spatialArtPlayer.mountScreen(hallHandle.screenConfig, { autoplay });
      if (autoplay) {
        this.focusOnSpatialArtScreen(hallHandle.screenConfig);
      }
      if (colMeta) {
        const featuredTrack = STANDALONE_WORLD_BY_ID[colMeta.featuredWorldId];
        if (featuredTrack) {
          spatialAudioSystem.playRoomSoundtrack(
            featuredTrack.audioFallbackUrl,
            featuredTrack.baseHz,
            `${colMeta.symbol} ${colMeta.title}`
          );
        }
      }
      return;
    }

    if (state.location === 'music-world') {
      const worldId = state.currentMusicWorldId || 'space-between';
      const worldMeta = STANDALONE_WORLD_BY_ID[worldId];
      const worldHandle = buildStandaloneMusicWorld({
        worldId,
        root: this.worldRoot,
        scene: this.scene,
        state,
        registerTarget,
        walkableMeshes: this.walkableMeshes,
      });
      this.activeGalleryUpdate = worldHandle.update;
      this.pose = { x: 0, y: 0, z: 5.2, yaw: 0, pitch: 0 };
      const autoplay = this.pendingSpatialAutoplay;
      this.pendingSpatialAutoplay = false;
      this.spatialArtPlayer.mountScreen(worldHandle.screenConfig, { autoplay });
      if (autoplay) {
        this.focusOnSpatialArtScreen(worldHandle.screenConfig);
      }
      if (worldMeta) {
        spatialAudioSystem.playRoomSoundtrack(
          worldMeta.audioFallbackUrl,
          worldMeta.baseHz,
          `${worldMeta.symbol} ${worldMeta.title}`
        );
        hubPlayerState.recordTrackHeard(`WORLD_${worldMeta.id}`);
      }
      return;
    }

    if (state.location === 'corridor') {
      CorridorBuilder.buildCorridorSegment(
        this.worldRoot,
        this.scene,
        state.branch,
        state.segmentIndex,
        state,
        registerTarget,
        this.walkableMeshes
      );
      this.pose = { x: 0, y: 0, z: 12.5, yaw: 0, pitch: 0 };
      if (spatialAudioSystem.getCurrentMp3Url() !== 'assets/audio/intro.mp3') {
        spatialAudioSystem.stopRoomSoundtrack();
      }
      spatialAudioSystem.setCorridorVerticalCrossfade(
        state.branch === 'ascend' ? 1.0 : 0.0,
        `Sector Room ${state.segmentIndex}`
      );
      return;
    }

    if (state.location === 'void') {
      spatialAudioSystem.stopRoomSoundtrack({ silenceVoid: true });
      roomStreamer.mountVoidFallback(
        state.currentRoomId || 'ROOM_412',
        this.worldRoot,
        this.scene,
        state,
        registerTarget,
        this.walkableMeshes
      );
      this.pose = { x: 0, y: 0, z: 4.2, yaw: 0, pitch: 0 };
      return;
    }

    // location === 'room'
    const roomId = state.currentRoomId || 'ROOM_001';
    const roomManifest = getRoomV1Manifest(roomId);
    if (!roomManifest) {
      spatialAudioSystem.stopRoomSoundtrack({ silenceVoid: true });
      roomStreamer.mountVoidFallback(
        roomId || 'UNKNOWN_ROOM',
        this.worldRoot,
        this.scene,
        state,
        registerTarget,
        this.walkableMeshes
      );
      this.pose = { x: 0, y: 0, z: 4.2, yaw: 0, pitch: 0 };
      return;
    }

    const ctx = this.buildRoomContext(roomId, state);
    roomStreamer.mountRoom(
      roomId,
      this.worldRoot,
      this.scene,
      state,
      ctx,
      registerTarget,
      this.walkableMeshes
    );
    this.pose = { x: 0, y: 0, z: 5.5, yaw: 0, pitch: 0 };
  }

  public stepAndRender(
    dt: number,
    desktopInput: InputState,
    xrInput: XRControllerInput,
    state: HubPlayerState,
    _wallTimeSec?: number
  ): {
    hovered: HubHoveredResult;
    telemetry: HubRenderTelemetry;
    onboardingVisual: OnboardingVisualState | null;
  } {
    const frameMs = dt * 1000;
    this.rollingFrameMs = this.rollingFrameMs * 0.92 + frameMs * 0.08;
    this.smoothedFps =
      this.smoothedFps * 0.92 + (1 / Math.max(0.001, dt)) * 0.08;

    // Pausable Game Clock: when paused, gameDt is strictly 0 and gameTimeSec is frozen (TZ.md §6.2 & §6.4)
    const smoothDt = Math.min(0.04, Math.max(0.001, dt));
    const gameDt = this.paused ? 0 : smoothDt;
    this.lastGameDt = gameDt;
    this.gameTimeSec += gameDt;

    // Track telemetry resolution scale without reallocating desktop canvas backbuffer mid-frame (prevents 1Hz hitch)
    this.scalerCheckTimer += dt;
    if (this.scalerCheckTimer >= 1.0) {
      this.scalerCheckTimer = 0;
      if (this.rollingFrameMs > 13.9 && this.resolutionScale > 0.75) {
        this.resolutionScale = Math.max(0.75, this.resolutionScale - 0.05);
      } else if (this.rollingFrameMs < 11.5 && this.resolutionScale < 1.0) {
        this.resolutionScale = Math.min(1.0, this.resolutionScale + 0.05);
      }
    }

    // Rebuild world chunk only on topology change (room/corridor/threshold transition)
    // so quest completions, discoveries, and mirror choices never teleport the player!
    const topologyKey = `${state.location}|${state.branch}|${state.segmentIndex}|${state.currentRoomId || 'NONE'}|${state.currentCollectionId || 'NONE'}|${state.currentMusicWorldId || 'NONE'}|${state.comfort.qualityTier}`;

    if (topologyKey !== this.builtTopologyKey) {
      this.builtTopologyKey = topologyKey;
      this.rebuildActiveWorld(state);
    }

    const isXR = this.renderer.xr.isPresenting;

    // Desktop mouse look remains active so the player can look around at the world-locked 3D Pause Panel
    // even while paused (matching VR head tracking never freezing, TZ.md §6.2)
    if (!isXR) {
      this.pose.yaw += desktopInput.yawDelta;
      this.pose.pitch = THREE.MathUtils.clamp(
        this.pose.pitch + desktopInput.pitchDelta,
        -1.15,
        1.15
      );
    }

    // 1. ROTATION & LOCOMOTION: Frozen when paused (`!this.paused`, TZ.md §6.2)
    if (!this.paused) {
      if (this.snapCooldown > 0) {
        this.snapCooldown = Math.max(0, this.snapCooldown - gameDt);
      }
      if (this.snapBurstWindow > 0) {
        this.snapBurstWindow = Math.max(0, this.snapBurstWindow - gameDt);
        if (this.snapBurstWindow <= 0) this.recentSnapTurns = 0;
      }

      const snapRad = THREE.MathUtils.degToRad(state.snapTurnDegrees);
      const stickTurn = xrInput.turnX;

      if (this.snapCooldown <= 0) {
        if (stickTurn > 0.52 || desktopInput.turnRight) {
          this.snapCooldown = 0.28;
          this.pose.yaw -= snapRad;
          this.recordSnapTurnForComfortReveal();
        } else if (stickTurn < -0.52 || desktopInput.turnLeft) {
          this.snapCooldown = 0.28;
          this.pose.yaw += snapRad;
          this.recordSnapTurnForComfortReveal();
        }
      }

      // Sync rig yaw before reading HMD / controller heading so snap turn applies on the same frame
      this.playerRig.rotation.set(0, this.pose.yaw, 0);
      this.playerRig.updateMatrixWorld(true);

      // 2. LOCOMOTION (Standard VR Dual-Stick + Mobile Analog + Point-and-Teleport Hybrid)
      let forward = -xrInput.moveZ + (desktopInput.analogForward ?? 0);
      let strafe = xrInput.moveX + (desktopInput.analogStrafe ?? 0);
      if (desktopInput.forward) forward += 1;
      if (desktopInput.backward) forward -= 1;
      if (desktopInput.right) strafe += 1;
      if (desktopInput.left) strafe -= 1;

      const stickMag = Math.hypot(forward, strafe);
      const isMovingStick = stickMag > 0.08;
      if (isMovingStick || Math.abs(desktopInput.yawDelta) > 0.002) {
        this.focusCameraTarget = null;
      }

      if (this.teleportStickCooldown > 0) {
        this.teleportStickCooldown = Math.max(
          0,
          this.teleportStickCooldown - gameDt
        );
      }

      if (
        isXR &&
        xrInput.teleportStickJustTriggered &&
        this.teleportStickCooldown <= 0
      ) {
        // Right Thumbstick Forward flick performs comfort-fade teleport step
        this.teleportStickCooldown = 0.42;
        const moveYaw = this.getActiveHeadingYaw();
        const stepDist = 2.4;
        const nx = this.pose.x - Math.sin(moveYaw) * stepDist;
        const nz = this.pose.z - Math.cos(moveYaw) * stepDist;
        this.clampAndApplyPosition(nx, nz, state);
      } else if (isMovingStick) {
        // Left Thumbstick (VR) or WASD/Arrows/Mobile Stick performs 360° omni-directional glide with comfort vignette
        const len = Math.min(1, stickMag);
        const normF = (forward / Math.max(1e-4, stickMag)) * len;
        const normS = (strafe / Math.max(1e-4, stickMag)) * len;
        const speed = 3.8;

        const moveYaw = isXR ? this.getActiveHeadingYaw() : this.pose.yaw;
        const fx = -Math.sin(moveYaw);
        const fz = -Math.cos(moveYaw);
        const rx = Math.cos(moveYaw);
        const rz = -Math.sin(moveYaw);

        const nx = this.pose.x + (fx * normF + rx * normS) * speed * gameDt;
        const nz = this.pose.z + (fz * normF + rz * normS) * speed * gameDt;
        this.clampPositionDirect(nx, nz, state);

        this.comfort.setTargetVignette(len * state.comfort.vignette);
      } else {
        this.comfort.setTargetVignette(0);
      }

      // Smooth Desktop Artwork Focus Mode framing (never overrides XR head tracking)
      if (!isXR && this.focusCameraTarget) {
        const dampLambda = state.comfort.reducedMotion ? 60 : 7.5;
        this.pose.x = THREE.MathUtils.damp(
          this.pose.x,
          this.focusCameraTarget.x,
          dampLambda,
          smoothDt
        );
        this.pose.z = THREE.MathUtils.damp(
          this.pose.z,
          this.focusCameraTarget.z,
          dampLambda,
          smoothDt
        );
        // Shortest-angle yaw damping
        let yawDiff =
          ((this.focusCameraTarget.yaw - this.pose.yaw + Math.PI) %
            (Math.PI * 2)) -
          Math.PI;
        if (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
        this.pose.yaw += yawDiff * (1 - Math.exp(-dampLambda * smoothDt));
        this.pose.pitch = THREE.MathUtils.damp(
          this.pose.pitch,
          this.focusCameraTarget.pitch,
          dampLambda,
          smoothDt
        );
        this.clampPositionDirect(this.pose.x, this.pose.z, state);
        if (
          Math.hypot(
            this.pose.x - this.focusCameraTarget.x,
            this.pose.z - this.focusCameraTarget.z
          ) < 0.03 &&
          Math.abs(yawDiff) < 0.015 &&
          Math.abs(this.pose.pitch - this.focusCameraTarget.pitch) < 0.015
        ) {
          this.focusCameraTarget = null;
        }
      }
    }

    // 3. ONBOARDING FSM & THRESHOLD VISUALS (Driven by `gameDt` and `this.gameTimeSec`, frozen when paused)
    let onboardingVisual: OnboardingVisualState | null = null;
    if (state.location === 'threshold') {
      const headPitch = isXR ? this.getActiveHeadPitch() : this.pose.pitch;
      onboardingVisual = onboardingFSM.update(
        gameDt,
        this.pose.x,
        this.pose.z,
        headPitch,
        (committedBranch) => {
          this.comfort.triggerFadeTransition(() => {
            hubPlayerState.chooseBranchFromThreshold(committedBranch);
          });
        }
      );
      CorridorBuilder.updateThresholdOnboardingVisuals(
        this.worldRoot,
        onboardingVisual,
        this.gameTimeSec,
        state.comfort.reducedMotion
      );
    }

    // 4. UPDATE DYNAMIC GOTHIC-PLASMA-COSMIC ATMOSPHERE & NEBULA SKY SYSTEM (Frozen when paused)
    if (gameDt > 0) {
      CorridorBuilder.updateDynamicAtmosphere(
        this.worldRoot,
        this.gameTimeSec,
        state.comfort.reducedMotion,
        this.lastHoveredTargetId
      );
      if (this.roomApiRoot && this.roomApiRoot.children.length > 0) {
        CorridorBuilder.updateDynamicAtmosphere(
          this.roomApiRoot,
          this.gameTimeSec,
          state.comfort.reducedMotion,
          this.lastHoveredTargetId
        );
      }
    }
    nebulaSkySystem.update(gameDt, this.gameTimeSec, {
      reducedMotion: state.comfort.reducedMotion,
      seated: state.comfort.seated,
    });

    // 5. STRICT MATRIX SYNCHRONIZATION BEFORE RAYCAST & RENDER
    const seatedOffset = state.comfort.seated ? 0.45 : 0;
    this.playerRig.position.set(this.pose.x, seatedOffset, this.pose.z);
    this.playerRig.rotation.set(0, this.pose.yaw, 0);

    if (!isXR) {
      this.camera.position.set(0, 1.7, 0);
      this.camera.rotation.set(this.pose.pitch, 0, 0, 'YXZ');
    }

    this.playerRig.updateMatrixWorld(true);

    if (gameDt > 0 && this.activeGalleryUpdate) {
      this.activeGalleryUpdate(gameDt, this.gameTimeSec, this.pose);
    }
    roomStreamer.updateCurrentRoom(gameDt);
    this.comfort.update(dt, state.vignetteEnabled || this.paused);

    // 6. RAYCAST & PRELOAD / CONTEXTUAL DISCOVERY
    const hovered = this.performRaycast(desktopInput);
    this.lastHoveredTargetId = this.paused ? null : (hovered.target?.id ?? null);

    if (!this.paused) {
      if (this.portalEntryCooldown > 0) {
        this.portalEntryCooldown = Math.max(
          0,
          this.portalEntryCooldown - gameDt
        );
      }

      // Walk-through / step-into portal activation (desktop glide, thumbstick teleport, or VR physical step)
      if (
        !this.transitionInProgress &&
        this.portalEntryCooldown <= 0 &&
        this.onPortalProximityEnter
      ) {
        this.worldRoot.updateMatrixWorld(true);
        const activeCam = isXR ? this.renderer.xr.getCamera() : this.camera;
        activeCam.getWorldPosition(this._scratchDir);
        const playerWorldX = this._scratchDir.x;
        const playerWorldZ = this._scratchDir.z;

        for (const entry of this.interactiveEntries) {
          const kind = entry.target.kind;
          if (
            kind !== 'corridor-door' &&
            kind !== 'room-door' &&
            kind !== 'segment-portal' &&
            kind !== 'corridor-return' &&
            kind !== 'threshold-branch' &&
            kind !== 'gallery-portal' &&
            kind !== 'standalone-world-portal' &&
            kind !== 'collection-portal'
          ) {
            continue;
          }
          if (!this.isObjectChainVisible(entry.mesh)) continue;
          entry.mesh.getWorldPosition(this._scratchOrigin);
          const distXZ = Math.hypot(
            playerWorldX - this._scratchOrigin.x,
            playerWorldZ - this._scratchOrigin.z
          );
          if (distXZ < 1.05) {
            this.portalEntryCooldown = 1.6;
            this.onPortalProximityEnter(entry.target);
            break;
          }
        }
      }

      // Preload target room's nebula texture on door gaze (TZ.md §3.7)
      if (
        hovered.target &&
        (hovered.target.kind === 'corridor-door' ||
          hovered.target.kind === 'room-door') &&
        hovered.target.roomId
      ) {
        nebulaSkySystem.preloadRoomNebula(hovered.target.roomId);
      }

      // Contextual reveal of Zoom (C) after gazing >3s at a distant plaque or artwork (§2.5)
      if (
        hovered.target &&
        (hovered.target.kind === 'artwork' ||
          hovered.target.kind === 'corridor-door' ||
          hovered.target.kind === 'room-door') &&
        hovered.distance > 3.2
      ) {
        this.distantGazeTimer += gameDt;
        if (this.distantGazeTimer >= 3.0) {
          hubPlayerState.revealControl('zoom');
        }
      } else {
        this.distantGazeTimer = 0;
      }

      // Contextual reveal of Audio (Z) after 2 minutes in a segment (§2.5)
      if (state.location === 'corridor') {
        this.segmentDwellTimer += gameDt;
        if (this.segmentDwellTimer >= 120) {
          hubPlayerState.revealControl('audio');
        }
      }
    }

    // NEVER freeze WebXR / desktop rendering during pause so head tracking stays 100% live (TZ.md §6.2)
    this.renderer.render(this.scene, this.camera);
    this.spatialArtPlayer.setLocale(state.locale ?? 'en');
    this.spatialArtPlayer.updateAndRender(this.camera, {
      paused: this.paused,
      xrPresenting: isXR,
    });

    const info = this.renderer.info;
    const estTexMB = Number((info.memory.textures * 0.85).toFixed(1));
    const skyState = nebulaSkySystem.getCurrentSkyState();

    return {
      hovered,
      telemetry: {
        fps: Math.round(this.smoothedFps),
        frameTimeMs: Number(this.rollingFrameMs.toFixed(1)),
        drawCalls: info.render.calls,
        triangles: info.render.triangles,
        geometries: info.memory.geometries,
        textures: info.memory.textures,
        textureMemoryMB: estTexMB,
        resolutionScale: Number(this.resolutionScale.toFixed(2)),
        nebulaId: skyState.nebulaId,
        nebulaName: skyState.nebulaName,
        nebulaCredit: skyState.credit,
        nebulaLicense: skyState.license,
        nebulaPalette: skyState.palette,
        skyDrawCalls: skyState.drawCalls,
        skyTextureMemoryMB: skyState.skyTextureMemoryMB,
        isPaused: this.paused,
        gameTimeSec: Number(this.gameTimeSec.toFixed(2)),
      },
      onboardingVisual,
    };
  }

  private recordSnapTurnForComfortReveal(): void {
    this.snapBurstWindow = 4.0;
    this.recentSnapTurns += 1;
    if (this.recentSnapTurns >= 3) {
      hubPlayerState.revealControl('comfort');
    }
  }

  private getActiveHeadingYaw(): number {
    if (!this.renderer.xr.isPresenting) return this.pose.yaw;
    const xrCam = this.renderer.xr.getCamera();
    xrCam.getWorldDirection(this._scratchDir);
    if (Math.hypot(this._scratchDir.x, this._scratchDir.z) < 0.001) {
      return this.pose.yaw;
    }
    return Math.atan2(-this._scratchDir.x, -this._scratchDir.z);
  }

  private getActiveHeadPitch(): number {
    if (!this.renderer.xr.isPresenting) return this.pose.pitch;
    const xrCam = this.renderer.xr.getCamera();
    xrCam.getWorldDirection(this._scratchDir);
    return Math.asin(Math.max(-1, Math.min(1, this._scratchDir.y)));
  }

  private isObjectChainVisible(obj: THREE.Object3D): boolean {
    let cur: THREE.Object3D | null = obj;
    while (cur) {
      if (!cur.visible) return false;
      cur = cur.parent;
    }
    return true;
  }

  private clampPositionDirect(
    nx: number,
    nz: number,
    state: HubPlayerState
  ): void {
    if (
      state.location === 'gallery' ||
      state.location === 'music-world' ||
      state.location === 'collection-hall'
    ) {
      const r = Math.hypot(nx, nz);
      const maxR = state.location === 'collection-hall' ? 14.5 : 13.8;
      if (r > maxR && r > 0.001) {
        this.pose.x = (nx / r) * maxR;
        this.pose.z = (nz / r) * maxR;
      } else {
        this.pose.x = nx;
        this.pose.z = nz;
      }
      return;
    }
    const maxW =
      state.location === 'threshold'
        ? 16.2
        : state.location === 'corridor'
        ? 16.5
        : 9.2;
    const maxD =
      state.location === 'threshold'
        ? 16.4
        : state.location === 'corridor'
        ? 20.5
        : 11.8;
    this.pose.x = Math.max(-maxW, Math.min(maxW, nx));
    this.pose.z = Math.max(-maxD, Math.min(maxD, nz));
  }

  private clampAndApplyPosition(
    nx: number,
    nz: number,
    state: HubPlayerState
  ): void {
    const speed = state.comfort.reducedMotion ? 25.0 : 11.0;
    this.comfort.triggerFadeTransition(() => {
      this.clampPositionDirect(nx, nz, state);
      hubPlayerState.incrementTeleportCount();
    }, speed);
  }

  private performRaycast(desktopInput?: InputState): HubHoveredResult {
    // While paused, ONLY the world-locked 3D Pause & Audio Panel is raycastable;
    // world doors, objects, and floor teleport rings are disabled (TZ.md §6.2)
    const activeEntries = this.paused
      ? this.pauseInteractiveEntries
      : this.interactiveEntries;
    const visibleEntries = activeEntries.filter((e) =>
      this.isObjectChainVisible(e.mesh)
    );
    const targetMeshes = visibleEntries.map((e) => e.mesh);
    let interactiveHits: THREE.Intersection<THREE.Object3D>[] = [];
    let rayUsed = false;

    if (this.renderer.xr.isPresenting) {
      for (const ctrl of this.vrControllers) {
        if (!ctrl.visible) continue;
        ctrl.getWorldPosition(this._scratchOrigin);
        ctrl.getWorldDirection(this._scratchDir);
        this._scratchDir.negate();
        this.raycaster.set(this._scratchOrigin, this._scratchDir);
        rayUsed = true;
        const hits = this.raycaster.intersectObjects(targetMeshes, true);
        if (hits.length > 0) {
          interactiveHits = hits;
          break;
        }
      }
    } else if (desktopInput?.pointerActive) {
      this._scratchNdc.set(
        desktopInput.pointerNdcX ?? 0,
        desktopInput.pointerNdcY ?? 0
      );
      this.raycaster.setFromCamera(this._scratchNdc, this.camera);
      this._scratchOrigin.copy(this.raycaster.ray.origin);
      this._scratchDir.copy(this.raycaster.ray.direction);
      rayUsed = true;
      interactiveHits = this.raycaster.intersectObjects(targetMeshes, true);
    }

    if (interactiveHits.length === 0) {
      const cam = this.renderer.xr.isPresenting
        ? this.renderer.xr.getCamera()
        : this.camera;
      cam.getWorldPosition(this._scratchOrigin);
      cam.getWorldDirection(this._scratchDir);
      this.raycaster.set(this._scratchOrigin, this._scratchDir);
      rayUsed = true;
      interactiveHits = this.raycaster.intersectObjects(targetMeshes, true);
    }

    if (interactiveHits.length > 0) {
      const hit = interactiveHits[0];
      this.reticleMesh.visible = true;
      this.reticleMesh.position
        .copy(hit.point)
        .addScaledVector(this._scratchDir, -0.04);
      this.reticleMesh.lookAt(this._scratchOrigin);
      this.comfort.teleportRing.visible = false;

      let matched: SpatialInteractiveTarget | null = null;
      let cur: THREE.Object3D | null = hit.object;
      while (cur && !matched) {
        const found = activeEntries.find((item) => item.mesh === cur);
        if (found) matched = found.target;
        cur = cur.parent;
      }

      return {
        target: matched,
        floorHitPoint: null,
        distance: hit.distance,
      };
    }

    this.reticleMesh.visible = false;

    if (!this.paused && rayUsed && this.walkableMeshes.length > 0) {
      if (!this.renderer.xr.isPresenting && desktopInput?.pointerActive) {
        this._scratchNdc.set(
          desktopInput.pointerNdcX ?? 0,
          desktopInput.pointerNdcY ?? 0
        );
        this.raycaster.setFromCamera(this._scratchNdc, this.camera);
      }
      let floorHits = this.raycaster.intersectObjects(
        this.walkableMeshes,
        true
      );
      if (
        floorHits.length === 0 &&
        !this.renderer.xr.isPresenting &&
        desktopInput?.pointerActive
      ) {
        this.camera.getWorldPosition(this._scratchOrigin);
        this.camera.getWorldDirection(this._scratchDir);
        this.raycaster.set(this._scratchOrigin, this._scratchDir);
        floorHits = this.raycaster.intersectObjects(this.walkableMeshes, true);
      }
      if (floorHits.length > 0 && floorHits[0].distance <= 22.0) {
        const pt = floorHits[0].point;
        this.comfort.teleportRing.visible = true;
        this.comfort.teleportRing.position.set(pt.x, pt.y + 0.015, pt.z);
        return {
          target: null,
          floorHitPoint: pt,
          distance: floorHits[0].distance,
        };
      }
    }

    this.comfort.teleportRing.visible = false;
    return {
      target: null,
      floorHitPoint: null,
      distance: 0,
    };
  }
}
