import * as THREE from 'three';
import {
  CSS3DObject,
  CSS3DRenderer,
} from 'three/examples/jsm/renderers/CSS3DRenderer.js';
import { getYoutubeEmbedUrl } from '../data/neuromiconCatalog';
import { Locale, t } from '../i18n/strings';

export interface SpatialArtScreenConfig {
  id: string;
  worldPosition: [number, number, number];
  rotationY: number;
  widthMeters: number;
  heightMeters: number;
  youtubeId: string;
  title: string;
  titleRu: string;
  subtitle: string;
  subtitleRu: string;
  symbol: string;
  accentHex: string;
  mode: 'track' | 'collection' | 'intro';
  musicWorldId?: string;
  collectionId?: string;
  prevWorldId?: string;
  nextWorldId?: string;
  trackLabel?: string;
}

export interface SpatialArtPlayerCallbacks {
  onPlayStateChange?: (isPlaying: boolean, config: SpatialArtScreenConfig | null) => void;
  onFocusRequested?: () => void;
  onPrevTrack?: (config: SpatialArtScreenConfig) => void;
  onNextTrack?: (config: SpatialArtScreenConfig) => void;
  onOpenTrackRoom?: (musicWorldId: string) => void;
  onExpandModal?: (config: SpatialArtScreenConfig) => void;
}

const CARD_PX_W = 800;
const SCREEN_PX_H = 450;
const APRON_PX_H = 46;
const CARD_TOTAL_H = SCREEN_PX_H + APRON_PX_H; // 496px
const SCREEN_CENTER_OFFSET_PX = (CARD_TOTAL_H - SCREEN_PX_H) * 0.5; // 23px
// 1 world meter = 500 CSS units so:
// 1) CSS3DObject scale is ~2.4 instead of 0.0048 (avoids Blink det < 1e-6 singularity)
// 2) Camera distances > 1.5m stay at d > CSS perspective (~628px), avoiding Blink z > 0 hit-test drop.
const CSS_WORLD_SCALE = 500;

export class SpatialArtPlayer {
  private cssRenderer: CSS3DRenderer | null = null;
  private cssScene: THREE.Scene | null = null;
  private cssCamera: THREE.PerspectiveCamera | null = null;
  private cssObject: CSS3DObject | null = null;
  private rootEl: HTMLDivElement | null = null;
  private screenSlotEl: HTMLDivElement | null = null;
  private apronTitleEl: HTMLDivElement | null = null;
  private apronSubEl: HTMLDivElement | null = null;
  private playToggleBtn: HTMLButtonElement | null = null;
  private prevBtn: HTMLButtonElement | null = null;
  private nextBtn: HTMLButtonElement | null = null;
  private roomBtn: HTMLButtonElement | null = null;
  private focusBtn: HTMLButtonElement | null = null;
  private expandBtn: HTMLButtonElement | null = null;

  private activeConfig: SpatialArtScreenConfig | null = null;
  private isPlaying = false;
  private currentLocale: Locale = 'en';
  private overlayOccluded = false;
  private mountContainer: HTMLElement | null = null;
  private callbacks: SpatialArtPlayerCallbacks = {};

  // Pre-allocated scratch math helpers (zero per-frame GC allocations)
  private readonly _camPos = new THREE.Vector3();
  private readonly _camQuat = new THREE.Quaternion();
  private readonly _screenPos = new THREE.Vector3();
  private readonly _screenNormal = new THREE.Vector3();
  private readonly _toCam = new THREE.Vector3();
  private readonly _cssCamOffset = new THREE.Vector3();
  private readonly _screenWorldPos = new THREE.Vector3();

  constructor() {
    if (typeof document === 'undefined') return;
    this.cssScene = new THREE.Scene();
    this.cssCamera = new THREE.PerspectiveCamera(65, 16 / 9, 1, 10000);
    const renderer = new CSS3DRenderer();
    renderer.domElement.style.position = 'absolute';
    renderer.domElement.style.inset = '0';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.pointerEvents = 'none';
    renderer.domElement.style.overflow = 'hidden';
    renderer.domElement.style.zIndex = '1';
    if (renderer.domElement.firstElementChild instanceof HTMLElement) {
      renderer.domElement.firstElementChild.style.pointerEvents = 'none';
    }
    this.cssRenderer = renderer;
  }

  public setCallbacks(cb: SpatialArtPlayerCallbacks): void {
    this.callbacks = cb;
  }

  public attachContainer(container: HTMLElement | null): void {
    if (!this.cssRenderer) return;
    if (
      this.mountContainer &&
      this.cssRenderer.domElement.parentElement === this.mountContainer
    ) {
      this.mountContainer.removeChild(this.cssRenderer.domElement);
    }
    this.mountContainer = container;
    if (container) {
      container.appendChild(this.cssRenderer.domElement);
      this.resize(container.clientWidth, container.clientHeight);
    }
  }

  public resize(width: number, height: number): void {
    if (!this.cssRenderer) return;
    const w = Math.max(320, width);
    const h = Math.max(240, height);
    this.cssRenderer.setSize(w, h);
  }

  public setOverlayOccluded(occluded: boolean): void {
    this.overlayOccluded = occluded;
    if (this.cssRenderer && occluded) {
      this.cssRenderer.domElement.style.display = 'none';
    }
  }

  public setLocale(locale: Locale): void {
    if (this.currentLocale === locale) return;
    this.currentLocale = locale;
    this.syncCardContents();
  }

  public getActiveConfig(): SpatialArtScreenConfig | null {
    return this.activeConfig;
  }

  public isVideoPlaying(): boolean {
    return this.isPlaying && this.activeConfig !== null;
  }

  public mountScreen(
    config: SpatialArtScreenConfig | null,
    opts?: { autoplay?: boolean }
  ): void {
    this.unmountScreen({ preserveCallback: true });
    if (!config || !this.cssScene || typeof document === 'undefined') {
      if (this.isPlaying) {
        this.isPlaying = false;
        this.callbacks.onPlayStateChange?.(false, null);
      }
      return;
    }

    this.activeConfig = config;
    this.isPlaying = Boolean(opts?.autoplay);

    const el = this.buildDomCard(config);
    const cssObj = new CSS3DObject(el);
    // CSS3DObject constructor forces pointerEvents = 'auto'; restore 'none' on outer wrapper
    // so drags/clicks outside interactive screen/apron buttons pass through to WebGL canvas.
    el.style.pointerEvents = 'none';
    const scale = (config.widthMeters * CSS_WORLD_SCALE) / CARD_PX_W;
    cssObj.scale.set(scale, scale, scale);

    const [wx, wy, wz] = config.worldPosition;
    const forwardZ = Math.cos(config.rotationY) * 0.03;
    const forwardX = Math.sin(config.rotationY) * 0.03;
    cssObj.position.set(
      (wx + forwardX) * CSS_WORLD_SCALE,
      wy * CSS_WORLD_SCALE - SCREEN_CENTER_OFFSET_PX * scale,
      (wz + forwardZ) * CSS_WORLD_SCALE
    );
    cssObj.rotation.set(0, config.rotationY, 0);

    this.rootEl = el;
    this.cssObject = cssObj;
    this.cssScene.add(cssObj);
    this.syncCardContents();

    if (this.isPlaying) {
      this.callbacks.onPlayStateChange?.(true, this.activeConfig);
    }
  }

  public updateScreenConfig(
    config: SpatialArtScreenConfig,
    opts?: { autoplay?: boolean }
  ): void {
    if (!this.activeConfig || this.activeConfig.id !== config.id) {
      this.mountScreen(config, opts);
      return;
    }
    const prevYoutubeId = this.activeConfig.youtubeId;
    this.activeConfig = config;
    if (opts?.autoplay !== undefined) {
      this.isPlaying = opts.autoplay;
    }
    if (prevYoutubeId !== config.youtubeId || opts?.autoplay !== undefined) {
      this.syncCardContents();
      this.callbacks.onPlayStateChange?.(this.isPlaying, this.activeConfig);
    } else {
      this.syncApronTextOnly();
    }
  }

  public setPlaying(playing: boolean): void {
    if (!this.activeConfig) return;
    if (this.isPlaying === playing) {
      if (playing) {
        this.callbacks.onFocusRequested?.();
      }
      return;
    }
    this.isPlaying = playing;
    this.syncCardContents();
    this.callbacks.onPlayStateChange?.(this.isPlaying, this.activeConfig);
    if (playing) {
      this.callbacks.onFocusRequested?.();
    }
  }

  public unmountScreen(opts?: { preserveCallback?: boolean }): void {
    const wasPlaying = this.isPlaying;
    if (this.screenSlotEl) {
      const iframe = this.screenSlotEl.querySelector('iframe');
      if (iframe) {
        iframe.src = 'about:blank';
      }
      this.screenSlotEl.innerHTML = '';
    }
    if (this.cssScene && this.cssObject) {
      this.cssScene.remove(this.cssObject);
    }
    this.cssObject = null;
    this.rootEl = null;
    this.screenSlotEl = null;
    this.apronTitleEl = null;
    this.apronSubEl = null;
    this.playToggleBtn = null;
    this.prevBtn = null;
    this.nextBtn = null;
    this.roomBtn = null;
    this.focusBtn = null;
    this.expandBtn = null;
    this.activeConfig = null;
    this.isPlaying = false;

    if (this.cssRenderer) {
      this.cssRenderer.domElement.style.display = 'none';
    }
    if (!opts?.preserveCallback && wasPlaying) {
      this.callbacks.onPlayStateChange?.(false, null);
    }
  }

  public updateAndRender(
    camera: THREE.PerspectiveCamera,
    opts: { paused: boolean; xrPresenting: boolean }
  ): void {
    if (!this.cssRenderer || !this.cssScene) return;

    if (
      !this.cssObject ||
      !this.activeConfig ||
      this.overlayOccluded ||
      opts.paused ||
      opts.xrPresenting
    ) {
      if (this.cssObject) this.cssObject.visible = false;
      this.cssRenderer.domElement.style.display = 'none';
      return;
    }

    camera.getWorldPosition(this._camPos);
    const [sx, sy, sz] = this.activeConfig.worldPosition;
    this._screenPos.set(sx, sy, sz);
    this._toCam.subVectors(this._camPos, this._screenPos);
    const distSq = this._toCam.lengthSq();

    if (distSq > 36 * 36 || distSq < 0.35 * 0.35) {
      this.cssObject.visible = false;
      this.cssRenderer.domElement.style.display = 'none';
      return;
    }

    this._toCam.normalize();
    this._screenNormal.set(
      Math.sin(this.activeConfig.rotationY),
      0,
      Math.cos(this.activeConfig.rotationY)
    );
    const facingDot = this._screenNormal.dot(this._toCam);
    if (facingDot < 0.04) {
      this.cssObject.visible = false;
      this.cssRenderer.domElement.style.display = 'none';
      return;
    }

    this.cssObject.visible = true;
    this.cssRenderer.domElement.style.display = 'block';
    if (!this.cssCamera) return;
    if (
      this.cssCamera.fov !== camera.fov ||
      Math.abs(this.cssCamera.aspect - camera.aspect) > 1e-4
    ) {
      this.cssCamera.fov = camera.fov;
      this.cssCamera.aspect = camera.aspect;
      this.cssCamera.updateProjectionMatrix();
    }
    camera.getWorldQuaternion(this._camQuat);
    // Keep cameraElement strictly in front of the CSS perspective eye plane (local z = -2000)
    // regardless of where in the 3D world the player stands, while preserving identical
    // relative vector (screen - camera) * CSS_WORLD_SCALE so WebGL & CSS3D align pixel-for-pixel.
    this._cssCamOffset.set(0, 0, 2000).applyQuaternion(this._camQuat);
    this.cssCamera.position.copy(this._cssCamOffset);
    this.cssCamera.quaternion.copy(this._camQuat);
    this.cssCamera.updateMatrixWorld(true);

    const scale = (this.activeConfig.widthMeters * CSS_WORLD_SCALE) / CARD_PX_W;
    const forwardZ = Math.cos(this.activeConfig.rotationY) * 0.03;
    const forwardX = Math.sin(this.activeConfig.rotationY) * 0.03;
    this._screenWorldPos.set(sx + forwardX, sy, sz + forwardZ);
    this.cssObject.position
      .subVectors(this._screenWorldPos, this._camPos)
      .multiplyScalar(CSS_WORLD_SCALE)
      .add(this._cssCamOffset);
    this.cssObject.position.y -= SCREEN_CENTER_OFFSET_PX * scale;
    this.cssObject.updateMatrixWorld(true);

    this.cssRenderer.render(this.cssScene, this.cssCamera);
  }

  public dispose(): void {
    this.unmountScreen();
    if (
      this.cssRenderer &&
      this.cssRenderer.domElement.parentElement
    ) {
      this.cssRenderer.domElement.parentElement.removeChild(
        this.cssRenderer.domElement
      );
    }
    this.cssRenderer = null;
    this.cssScene = null;
    this.mountContainer = null;
  }

  private buildDomCard(cfg: SpatialArtScreenConfig): HTMLDivElement {
    const stopProp = (e: Event) => {
      e.stopPropagation();
    };

    const card = document.createElement('div');
    card.className =
      'flex flex-col select-none pointer-events-none overflow-hidden rounded-sm border bg-[#040710]/90';
    card.style.width = `${CARD_PX_W}px`;
    card.style.height = `${CARD_TOTAL_H}px`;
    card.style.borderColor = `${cfg.accentHex}99`;
    card.style.boxShadow = `0 0 36px ${cfg.accentHex}33`;

    // 16:9 Screen Aperture (800 x 450)
    const screenSlot = document.createElement('div');
    screenSlot.className =
      'relative w-full overflow-hidden bg-[#03050b] flex items-center justify-center';
    screenSlot.style.height = `${SCREEN_PX_H}px`;
    card.appendChild(screenSlot);
    this.screenSlotEl = screenSlot;

    // Lower Hardware Control Apron (800 x 46)
    const apron = document.createElement('div');
    apron.className =
      'w-full flex items-center justify-between gap-2 px-3 bg-[#050914]/96 border-t pointer-events-auto font-mono';
    apron.style.height = `${APRON_PX_H}px`;
    apron.style.borderColor = `${cfg.accentHex}55`;
    apron.addEventListener('pointerdown', stopProp);
    apron.addEventListener('pointerup', stopProp);
    apron.addEventListener('click', stopProp);

    const leftControls = document.createElement('div');
    leftControls.className = 'flex items-center gap-1.5 shrink-0';

    const mkBtn = (
      label: string,
      onClick: () => void,
      extraClass = ''
    ): HTMLButtonElement => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = label;
      btn.className = `px-2.5 py-1 rounded text-[11px] font-bold transition-colors cursor-pointer ${extraClass}`;
      btn.addEventListener('pointerdown', stopProp);
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        onClick();
      });
      return btn;
    };

    const prevBtn = mkBtn(
      '◀',
      () => {
        if (this.activeConfig) this.callbacks.onPrevTrack?.(this.activeConfig);
      },
      'border border-white/15 bg-white/[0.05] text-[#dce6f5] hover:border-white/40'
    );
    const playToggleBtn = mkBtn(
      '▶ PLAY',
      () => {
        this.setPlaying(!this.isPlaying);
      },
      'bg-[#00d0ff] text-[#03070e] hover:bg-[#5ce0ff]'
    );
    const nextBtn = mkBtn(
      '▶',
      () => {
        if (this.activeConfig) this.callbacks.onNextTrack?.(this.activeConfig);
      },
      'border border-white/15 bg-white/[0.05] text-[#dce6f5] hover:border-white/40'
    );

    leftControls.append(prevBtn, playToggleBtn, nextBtn);

    const metaBox = document.createElement('div');
    metaBox.className = 'min-w-0 flex-1 text-center px-2';
    const titleEl = document.createElement('div');
    titleEl.className = 'text-[12px] font-semibold text-white truncate';
    const subEl = document.createElement('div');
    subEl.className = 'text-[10px] truncate';
    subEl.style.color = cfg.accentHex;
    metaBox.append(titleEl, subEl);

    const rightControls = document.createElement('div');
    rightControls.className = 'flex items-center gap-1.5 shrink-0';

    const roomBtn = mkBtn(
      '3D ↗',
      () => {
        if (this.activeConfig?.musicWorldId) {
          this.callbacks.onOpenTrackRoom?.(this.activeConfig.musicWorldId);
        }
      },
      'border border-[#e5c158]/55 text-[#f5d98a] hover:bg-[#e5c158]/15'
    );
    const focusBtn = mkBtn(
      '⌖',
      () => {
        this.callbacks.onFocusRequested?.();
      },
      'border border-white/15 text-[#dce6f5] hover:border-[#00d0ff]'
    );
    const expandBtn = mkBtn(
      '⤢',
      () => {
        if (this.activeConfig) this.callbacks.onExpandModal?.(this.activeConfig);
      },
      'border border-white/15 text-[#dce6f5] hover:border-white/40'
    );

    rightControls.append(roomBtn, focusBtn, expandBtn);
    apron.append(leftControls, metaBox, rightControls);
    card.appendChild(apron);

    this.apronTitleEl = titleEl;
    this.apronSubEl = subEl;
    this.playToggleBtn = playToggleBtn;
    this.prevBtn = prevBtn;
    this.nextBtn = nextBtn;
    this.roomBtn = roomBtn;
    this.focusBtn = focusBtn;
    this.expandBtn = expandBtn;

    return card;
  }

  private syncApronTextOnly(): void {
    const cfg = this.activeConfig;
    if (!cfg) return;
    const isRu = this.currentLocale === 'ru';
    if (this.apronTitleEl) {
      this.apronTitleEl.textContent = `${cfg.symbol} ${
        isRu ? cfg.titleRu : cfg.title
      }`;
    }
    if (this.apronSubEl) {
      const trackPrefix = cfg.trackLabel ? `${cfg.trackLabel} · ` : '';
      this.apronSubEl.textContent = `${trackPrefix}${
        isRu ? cfg.subtitleRu : cfg.subtitle
      }`;
    }
    if (this.playToggleBtn) {
      this.playToggleBtn.textContent = this.isPlaying
        ? `■ ${t('artplayer.stop', this.currentLocale)}`
        : `▶ ${t('artplayer.play', this.currentLocale)}`;
      this.playToggleBtn.className = this.isPlaying
        ? 'px-2.5 py-1 rounded text-[11px] font-bold transition-colors cursor-pointer bg-[#e5c158] text-[#070a12] hover:bg-[#f2d681]'
        : 'px-2.5 py-1 rounded text-[11px] font-bold transition-colors cursor-pointer bg-[#00d0ff] text-[#03070e] hover:bg-[#5ce0ff]';
    }
    const showStep = cfg.mode !== 'intro';
    if (this.prevBtn) this.prevBtn.style.display = showStep ? '' : 'none';
    if (this.nextBtn) this.nextBtn.style.display = showStep ? '' : 'none';
    if (this.roomBtn) {
      this.roomBtn.style.display =
        cfg.mode === 'collection' && cfg.musicWorldId ? '' : 'none';
      this.roomBtn.textContent = `${t('artplayer.open_room', this.currentLocale)} ↗`;
      this.roomBtn.title = t('artplayer.open_room', this.currentLocale);
    }
    if (this.focusBtn) {
      this.focusBtn.title = t('artplayer.focus', this.currentLocale);
    }
    if (this.expandBtn) {
      this.expandBtn.title = t('artplayer.expand', this.currentLocale);
    }
  }

  private syncCardContents(): void {
    const cfg = this.activeConfig;
    const slot = this.screenSlotEl;
    if (!cfg || !slot) return;

    this.syncApronTextOnly();
    slot.innerHTML = '';

    if (this.isPlaying) {
      slot.className =
        'relative w-full overflow-hidden bg-black pointer-events-auto';
      const iframe = document.createElement('iframe');
      iframe.src = getYoutubeEmbedUrl(0, true, cfg.youtubeId);
      iframe.title = cfg.title;
      iframe.className = 'w-full h-full border-0 block';
      iframe.allow =
        'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
      iframe.allowFullscreen = true;
      iframe.addEventListener('pointerdown', (e) => e.stopPropagation());
      slot.appendChild(iframe);
      return;
    }

    // Resting Architectural Art Cover (lets scene drag rotate freely around the screen,
    // while central glowing medallion lets user click directly on the 3D screen to start!)
    slot.className =
      'relative w-full overflow-hidden bg-transparent pointer-events-none flex flex-col items-center justify-center';

    const cover = document.createElement('div');
    cover.className =
      'w-full h-full flex flex-col items-center justify-center px-10 text-center pointer-events-none';
    cover.style.background = `radial-gradient(circle at 50% 45%, ${cfg.accentHex}24 0%, rgba(4,7,16,0.72) 62%, rgba(2,4,10,0.88) 100%)`;

    const symbolEl = document.createElement('div');
    symbolEl.className = 'font-mono text-2xl mb-2 tracking-widest opacity-90';
    symbolEl.style.color = cfg.accentHex;
    symbolEl.textContent = cfg.symbol;

    const headingEl = document.createElement('div');
    headingEl.className =
      'font-display text-3xl font-bold text-white tracking-wider drop-shadow-md max-w-[660px] truncate';
    headingEl.textContent =
      this.currentLocale === 'ru' ? cfg.titleRu : cfg.title;

    const subEl = document.createElement('div');
    subEl.className =
      'font-mono text-xs text-[#b8c8df] mt-1.5 tracking-[0.2em] uppercase';
    subEl.textContent =
      this.currentLocale === 'ru' ? cfg.subtitleRu : cfg.subtitle;

    const playMedallion = document.createElement('button');
    playMedallion.type = 'button';
    playMedallion.className =
      'mt-6 pointer-events-auto flex items-center gap-2.5 px-6 py-3 rounded-full bg-[#00d0ff] text-[#03070e] font-mono text-xs font-bold tracking-[0.18em] uppercase shadow-[0_0_28px_rgba(0,208,255,0.5)] hover:bg-[#6ae5ff] transition-transform hover:scale-105 cursor-pointer';
    playMedallion.textContent = `▶ ${t('artplayer.play', this.currentLocale)}`;
    playMedallion.addEventListener('pointerdown', (e) => e.stopPropagation());
    playMedallion.addEventListener('click', (e) => {
      e.stopPropagation();
      this.setPlaying(true);
    });

    cover.append(symbolEl, headingEl, subEl, playMedallion);
    slot.appendChild(cover);
  }
}
