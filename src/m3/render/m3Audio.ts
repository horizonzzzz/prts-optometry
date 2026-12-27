import bgmLuanxuUrl from '../../../assets/audio/luanxu.mp3';
import bgmCommandUrl from '../../../assets/audio/m3/m3-bgm-command.mp3';
import bgmFacilityUrl from '../../../assets/audio/m3/m3-bgm-facility.mp3';
import bgmGreenhouseUrl from '../../../assets/audio/m3/m3-bgm-greenhouse.mp3';
import bgmRhodesUrl from '../../../assets/audio/m3/m3-bgm-rhodes.mp3';
import bgmShopUrl from '../../../assets/audio/m3/m3-bgm-shop.mp3';
import bgmSunlitUrl from '../../../assets/audio/m3/m3-bgm-sunlit.mp3';
import sfxSkill3AtkUrl from '../../../assets/audio/m3/m3-sfx-skill3-atk.mp3';
import sfxSkill3HitUrl from '../../../assets/audio/m3/m3-sfx-skill3-hit.mp3';
import {
  computeCrossfadeGains,
  getRoomBgmTrack,
  getTrackBaseVolume,
  M3_CROSSFADE_MS,
  M3_DUCK_FACTOR,
  M3_SILENCE_FADE_MS,
  type M3BgmTrackId,
} from '../core/audioPlan';
import type { RoomTheme } from '../world/worldMap';
import { playPriestessSting } from './prtsHorrorAudio';

export type M3SfxKind =
  | 'jump'
  | 'doubleJump'
  | 'land'
  | 'dash'
  | 'spring'
  | 'decoyShake'
  | 'decoyBreak'
  | 'invisibleBonk'
  | 'fallingWarn'
  | 'lmd'
  | 'originite'
  | 'pickup'
  | 'checkpoint'
  | 'unlock'
  | 'shopBuy'
  | 'shopFail'
  | 'shieldBlock'
  | 'hurt'
  | 'recall'
  | 'fakeGoal'
  | 'boxingBonk'
  | 'victory'
  | 'roomTransition'
  | 'priestessScare'
  | 'slash'
  | 'pogoBounce'
  | 'enemyHit'
  | 'enemyDefeat'
  | 'deflect'
  | 'droneCharge'
  | 'droneShoot'
  | 'bombFuse'
  | 'bombExplode'
  | 'dropFloorWarn'
  | 'killerPropSnap'
  | 'popupSpike'
  | 'flyingSpike'
  | 'mimicWake'
  | 'mimicFlee'
  | 'mimicCatch'
  | 'fakeCpRocket'
  | 'bossAwaken'
  | 'bossShot'
  | 'bossLaserWarn'
  | 'bossLaserFire'
  | 'bossPhase'
  | 'bossDefeat';

export type M3AudioController = Readonly<{
  unlock(): void;
  prefetchSfx(): void;
  setRoomTheme(theme: RoomTheme): void;
  setBgmOverride(track: M3BgmTrackId | null, fadeMs?: number): void;
  setMuted(muted: boolean): void;
  setBgmVolume(volume: number): void;
  setSfxVolume(volume: number): void;
  setDucked(ducked: boolean, factor?: number): void;
  playSfx(kind: M3SfxKind): void;
  destroy(): void;
}>;

type PlayableTrackId = Exclude<M3BgmTrackId, 'silence'>;
type SampledSfxId = 'skill3Atk' | 'skill3Hit';

const TRACK_URLS: Readonly<Record<PlayableTrackId, string>> = {
  rhodes: bgmRhodesUrl,
  greenhouse: bgmGreenhouseUrl,
  facility: bgmFacilityUrl,
  shop: bgmShopUrl,
  command: bgmCommandUrl,
  sunlit: bgmSunlitUrl,
  boss_luanxu: bgmLuanxuUrl,
};

const SAMPLED_SFX_URLS: Readonly<Record<SampledSfxId, string>> = {
  skill3Atk: sfxSkill3AtkUrl,
  skill3Hit: sfxSkill3HitUrl,
};

type FadeSlot = {
  id: PlayableTrackId;
  audio: HTMLAudioElement;
  level: number; // 0..1 归一化淡入淡出权重
  startLevel: number;
  targetLevel: number;
  elapsedMs: number;
  durationMs: number;
};

/**
 * M3 独立音频管理器：
 * - 分区原版 PRTS BGM 懒加载 + 等响度交叉淡入淡出（同分区切房不断音，进入 PRTS 核心平稳淡出至死寂）
 * - 零延迟 Web Audio 合成 SFX（共享单个 AudioContext，遵守首次用户手势解锁与失败静默降级）
 */
export function createM3Audio(reducedMotion: boolean): M3AudioController {
  let disposed = false;
  let unlocked = false;
  let muted = false;
  let bgmVolume = 1;
  let sfxVolume = 1;
  let hidden = typeof document !== 'undefined' ? document.hidden : false;
  let roomTrack: M3BgmTrackId = 'rhodes';
  let overrideTrack: M3BgmTrackId | null = null;
  let desiredTrack: M3BgmTrackId = 'rhodes';
  let duckLevel = 1;
  let targetDuck = 1;
  let ctx: AudioContext | null = null;
  let noiseBuffer: AudioBuffer | null = null;
  let rafId = 0;
  let lastTickAt = 0;

  const slots = new Map<PlayableTrackId, FadeSlot>();
  const sampledBuffers = new Map<SampledSfxId, AudioBuffer>();
  const sampledLoading = new Set<SampledSfxId>();
  const activeSampleVoices = new Map<SampledSfxId, AudioBufferSourceNode[]>();

  function ensureContext(): AudioContext | null {
    if (disposed || typeof window === 'undefined') return null;
    if (!ctx) {
      const AudioCtx = window.AudioContext
        ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      try {
        ctx = new AudioCtx();
      } catch {
        return null;
      }
    }
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function ensureNoiseBuffer(audioCtx: AudioContext): AudioBuffer {
    if (noiseBuffer && noiseBuffer.sampleRate === audioCtx.sampleRate) return noiseBuffer;
    const len = Math.floor(audioCtx.sampleRate * 0.25);
    const buffer = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
    noiseBuffer = buffer;
    return buffer;
  }

  function preloadSampledSfx(audioCtx: AudioContext, id: SampledSfxId) {
    if (disposed || sampledBuffers.has(id) || sampledLoading.has(id)) return;
    if (typeof fetch !== 'function') return;
    sampledLoading.add(id);
    void fetch(SAMPLED_SFX_URLS[id])
      .then((res) => (res.ok ? res.arrayBuffer() : Promise.reject(new Error(`HTTP ${res.status}`))))
      .then((buf) => audioCtx.decodeAudioData(buf))
      .then((decoded) => {
        if (!disposed) sampledBuffers.set(id, decoded);
      })
      .catch(() => {
        // 加载或解码失败时保持静默，由合成音效无缝降级
      })
      .finally(() => {
        sampledLoading.delete(id);
      });
  }

  function playSampledSfx(
    audioCtx: AudioContext,
    id: SampledSfxId,
    opts: { gain: number; minPitch: number; maxPitch: number; maxVoices: number },
  ): boolean {
    const buffer = sampledBuffers.get(id);
    if (!buffer) {
      preloadSampledSfx(audioCtx, id);
      return false;
    }
    const voices = activeSampleVoices.get(id) ?? [];
    while (voices.length >= opts.maxVoices) {
      const oldest = voices.shift();
      try {
        oldest?.stop();
      } catch {
        // 忽略已停止的音源节点
      }
    }
    const src = audioCtx.createBufferSource();
    src.buffer = buffer;
    const pitchSpan = Math.max(0, opts.maxPitch - opts.minPitch);
    src.playbackRate.value = opts.minPitch + Math.random() * pitchSpan;
    const g = audioCtx.createGain();
    g.gain.setValueAtTime(Math.max(0.0001, opts.gain * sfxVolume), audioCtx.currentTime);
    src.connect(g);
    g.connect(audioCtx.destination);
    voices.push(src);
    activeSampleVoices.set(id, voices);
    src.onended = () => {
      const list = activeSampleVoices.get(id);
      if (!list) return;
      const idx = list.indexOf(src);
      if (idx >= 0) list.splice(idx, 1);
    };
    src.start();
    return true;
  }

  function getOrCreateSlot(id: PlayableTrackId): FadeSlot | null {
    const existing = slots.get(id);
    if (existing) return existing;
    if (typeof Audio === 'undefined') return null;
    const audio = new Audio(TRACK_URLS[id]);
    audio.loop = true;
    audio.preload = 'none';
    audio.volume = 0;
    const slot: FadeSlot = {
      id,
      audio,
      level: 0,
      startLevel: 0,
      targetLevel: 0,
      elapsedMs: 0,
      durationMs: 0,
    };
    slots.set(id, slot);
    return slot;
  }

  function applyVolumes() {
    for (const slot of slots.values()) {
      const base = getTrackBaseVolume(slot.id);
      const effective = muted || hidden ? 0 : Math.max(0, Math.min(1, base * bgmVolume * slot.level * duckLevel));
      slot.audio.volume = effective;
      if (effective <= 0.001 && slot.targetLevel === 0 && !slot.audio.paused) {
        slot.audio.pause();
      }
    }
  }

  function startFadeLoop() {
    if (disposed || rafId !== 0 || typeof requestAnimationFrame !== 'function') return;
    lastTickAt = performance.now();
    const tick = (now: number) => {
      if (disposed) { rafId = 0; return; }
      const dt = Math.min(80, Math.max(0, now - lastTickAt));
      lastTickAt = now;

      let activeFade = false;
      // 平滑处理弹窗/聚焦导致的音量压低过渡
      if (Math.abs(duckLevel - targetDuck) > 0.005) {
        const step = dt / 220;
        duckLevel += (targetDuck - duckLevel) * Math.min(1, step * 4);
        if (Math.abs(duckLevel - targetDuck) <= 0.005) duckLevel = targetDuck;
        else activeFade = true;
      }

      for (const slot of slots.values()) {
        if (slot.durationMs <= 0) continue;
        slot.elapsedMs += dt;
        const progress = Math.min(1, slot.elapsedMs / slot.durationMs);
        const { outGain, inGain } = computeCrossfadeGains(progress);
        if (slot.targetLevel > slot.startLevel) {
          slot.level = slot.startLevel + (slot.targetLevel - slot.startLevel) * inGain;
        } else {
          slot.level = slot.targetLevel + (slot.startLevel - slot.targetLevel) * outGain;
        }
        if (progress >= 1) {
          slot.level = slot.targetLevel;
          slot.durationMs = 0;
        } else {
          activeFade = true;
        }
      }

      applyVolumes();

      if (activeFade) {
        rafId = requestAnimationFrame(tick);
      } else {
        rafId = 0;
      }
    };
    rafId = requestAnimationFrame(tick);
  }

  function transitionBgm(nextTrack: M3BgmTrackId, customDurationMs?: number) {
    desiredTrack = nextTrack;
    if (disposed || !unlocked) return;

    const fadeMs = customDurationMs ?? (
      nextTrack === 'silence'
        ? (reducedMotion ? 500 : M3_SILENCE_FADE_MS)
        : (reducedMotion ? 450 : M3_CROSSFADE_MS)
    );

    // 其他已加载轨道全部从当前音量平滑淡出，防止快速往返切房导致音量突变或串轨
    for (const slot of slots.values()) {
      if (slot.id === nextTrack) continue;
      if (slot.level > 0.001 || slot.targetLevel > 0) {
        slot.startLevel = slot.level;
        slot.targetLevel = 0;
        slot.elapsedMs = 0;
        slot.durationMs = Math.max(120, fadeMs);
      }
    }

    if (nextTrack !== 'silence' && !muted && !hidden) {
      const targetSlot = getOrCreateSlot(nextTrack);
      if (targetSlot) {
        if (targetSlot.audio.paused) {
          void targetSlot.audio.play().catch(() => {});
        }
        if (targetSlot.targetLevel !== 1 || targetSlot.level < 0.99) {
          targetSlot.startLevel = targetSlot.level;
          targetSlot.targetLevel = 1;
          targetSlot.elapsedMs = 0;
          targetSlot.durationMs = Math.max(120, fadeMs);
        }
      }
    }

    applyVolumes();
    startFadeLoop();
  }

  const handleVisibility = () => {
    hidden = document.hidden;
    if (hidden) {
      for (const slot of slots.values()) {
        if (!slot.audio.paused) slot.audio.pause();
      }
      return;
    }
    if (unlocked && !muted && desiredTrack !== 'silence') {
      const slot = getOrCreateSlot(desiredTrack);
      if (slot && slot.audio.paused) {
        void slot.audio.play().catch(() => {});
      }
      transitionBgm(desiredTrack, 360);
    }
  };
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', handleVisibility);
  }

  function playTone(
    audioCtx: AudioContext,
    opts: {
      type: OscillatorType;
      f0: number;
      f1?: number;
      duration: number;
      gain: number;
      delay?: number;
    },
  ) {
    const start = audioCtx.currentTime + (opts.delay ?? 0);
    const osc = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    osc.type = opts.type;
    osc.frequency.setValueAtTime(opts.f0, start);
    if (opts.f1 !== undefined && opts.f1 > 0) {
      osc.frequency.exponentialRampToValueAtTime(opts.f1, start + opts.duration);
    }
    const scaledGain = Math.max(0.0001, opts.gain * sfxVolume);
    g.gain.setValueAtTime(0.0008, start);
    g.gain.linearRampToValueAtTime(scaledGain, start + Math.min(0.015, opts.duration * 0.25));
    g.gain.exponentialRampToValueAtTime(0.0008, start + opts.duration);
    osc.connect(g);
    g.connect(audioCtx.destination);
    osc.start(start);
    osc.stop(start + opts.duration + 0.02);
  }

  function playNoise(
    audioCtx: AudioContext,
    opts: {
      duration: number;
      gain: number;
      filterType: BiquadFilterType;
      freq0: number;
      freq1?: number;
      delay?: number;
    },
  ) {
    const start = audioCtx.currentTime + (opts.delay ?? 0);
    const src = audioCtx.createBufferSource();
    src.buffer = ensureNoiseBuffer(audioCtx);
    const filter = audioCtx.createBiquadFilter();
    filter.type = opts.filterType;
    filter.frequency.setValueAtTime(opts.freq0, start);
    if (opts.freq1 !== undefined && opts.freq1 > 0) {
      filter.frequency.exponentialRampToValueAtTime(opts.freq1, start + opts.duration);
    }
    const g = audioCtx.createGain();
    g.gain.setValueAtTime(Math.max(0.0001, opts.gain * sfxVolume), start);
    g.gain.exponentialRampToValueAtTime(0.0008, start + opts.duration);
    src.connect(filter);
    filter.connect(g);
    g.connect(audioCtx.destination);
    src.start(start);
    src.stop(start + opts.duration + 0.02);
  }

  function playSfx(kind: M3SfxKind) {
    if (disposed || muted || hidden || sfxVolume <= 0.001) return;
    const audioCtx = ensureContext();
    if (!audioCtx) return;

    try {
      switch (kind) {
        case 'jump':
          playTone(audioCtx, { type: 'triangle', f0: 250, f1: 540, duration: 0.095, gain: 0.085 });
          break;
        case 'doubleJump':
          playTone(audioCtx, { type: 'sine', f0: 420, f1: 760, duration: 0.09, gain: 0.08 });
          playTone(audioCtx, { type: 'triangle', f0: 640, f1: 1120, duration: 0.1, gain: 0.06, delay: 0.03 });
          break;
        case 'land':
          playTone(audioCtx, { type: 'sine', f0: 120, f1: 58, duration: 0.045, gain: 0.045 });
          break;
        case 'dash':
          playNoise(audioCtx, { duration: 0.14, gain: 0.095, filterType: 'bandpass', freq0: 1900, freq1: 520 });
          playTone(audioCtx, { type: 'sawtooth', f0: 520, f1: 220, duration: 0.11, gain: 0.04 });
          break;
        case 'spring':
          playTone(audioCtx, { type: 'triangle', f0: 190, f1: 780, duration: 0.16, gain: 0.11 });
          playTone(audioCtx, { type: 'sine', f0: 520, f1: 980, duration: 0.11, gain: 0.06, delay: 0.05 });
          break;
        case 'decoyShake':
          playNoise(audioCtx, { duration: 0.05, gain: 0.05, filterType: 'highpass', freq0: 1400 });
          break;
        case 'decoyBreak':
          playNoise(audioCtx, { duration: 0.13, gain: 0.09, filterType: 'bandpass', freq0: 950, freq1: 280 });
          playTone(audioCtx, { type: 'square', f0: 170, f1: 68, duration: 0.11, gain: 0.065 });
          break;
        case 'invisibleBonk':
          playTone(audioCtx, { type: 'square', f0: 320, f1: 140, duration: 0.09, gain: 0.075 });
          break;
        case 'fallingWarn':
          playTone(audioCtx, { type: 'sawtooth', f0: 780, f1: 420, duration: 0.085, gain: 0.045 });
          break;
        case 'lmd':
          playTone(audioCtx, { type: 'sine', f0: 988, duration: 0.075, gain: 0.075 });
          playTone(audioCtx, { type: 'sine', f0: 1319, duration: 0.11, gain: 0.075, delay: 0.055 });
          break;
        case 'originite':
          [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
            playTone(audioCtx, { type: 'triangle', f0: freq, duration: 0.16, gain: 0.085, delay: idx * 0.055 });
          });
          break;
        case 'pickup':
          playTone(audioCtx, { type: 'sine', f0: 440, f1: 660, duration: 0.1, gain: 0.075 });
          playTone(audioCtx, { type: 'sine', f0: 660, f1: 880, duration: 0.12, gain: 0.07, delay: 0.06 });
          break;
        case 'checkpoint':
          playTone(audioCtx, { type: 'triangle', f0: 660, duration: 0.09, gain: 0.08 });
          playTone(audioCtx, { type: 'triangle', f0: 990, duration: 0.18, gain: 0.09, delay: 0.08 });
          break;
        case 'unlock':
          [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((freq, idx) => {
            playTone(audioCtx, { type: 'triangle', f0: freq, duration: 0.22, gain: 0.1, delay: idx * 0.065 });
          });
          playTone(audioCtx, { type: 'sine', f0: 1046.5, duration: 0.42, gain: 0.08, delay: 0.28 });
          playTone(audioCtx, { type: 'sine', f0: 1567.98, duration: 0.46, gain: 0.075, delay: 0.31 });
          break;
        case 'shopBuy':
          playTone(audioCtx, { type: 'sine', f0: 1046.5, duration: 0.07, gain: 0.08 });
          playTone(audioCtx, { type: 'triangle', f0: 1567.98, duration: 0.14, gain: 0.085, delay: 0.05 });
          break;
        case 'shopFail':
          playTone(audioCtx, { type: 'square', f0: 190, f1: 140, duration: 0.1, gain: 0.06 });
          break;
        case 'shieldBlock':
          playTone(audioCtx, { type: 'triangle', f0: 620, f1: 310, duration: 0.13, gain: 0.095 });
          playNoise(audioCtx, { duration: 0.08, gain: 0.05, filterType: 'highpass', freq0: 2200 });
          break;
        case 'hurt':
          playTone(audioCtx, { type: 'sawtooth', f0: 220, f1: 82, duration: 0.16, gain: 0.1 });
          playNoise(audioCtx, { duration: 0.1, gain: 0.07, filterType: 'lowpass', freq0: 900 });
          break;
        case 'recall':
          playTone(audioCtx, { type: 'sine', f0: 520, f1: 160, duration: 0.28, gain: 0.095 });
          break;
        case 'fakeGoal':
          playTone(audioCtx, { type: 'triangle', f0: 440, f1: 150, duration: 0.22, gain: 0.085 });
          break;
        case 'boxingBonk':
          // 弹簧弹射 Boing + 卡通拳套重击 Bonk
          playTone(audioCtx, { type: 'sawtooth', f0: 180, f1: 720, duration: 0.14, gain: 0.1 });
          playTone(audioCtx, { type: 'square', f0: 260, f1: 95, duration: 0.16, gain: 0.11, delay: 0.05 });
          playNoise(audioCtx, { duration: 0.11, gain: 0.085, filterType: 'bandpass', freq0: 1100, freq1: 320, delay: 0.04 });
          break;
        case 'victory':
          [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98].forEach((freq, idx) => {
            playTone(audioCtx, { type: 'triangle', f0: freq, duration: 0.26, gain: 0.09, delay: idx * 0.075 });
          });
          break;
        case 'roomTransition':
          playNoise(audioCtx, { duration: 0.09, gain: 0.035, filterType: 'bandpass', freq0: 750, freq1: 420 });
          break;
        case 'priestessScare':
          playPriestessSting(reducedMotion, audioCtx);
          break;
        case 'slash':
          if (!playSampledSfx(audioCtx, 'skill3Atk', { gain: 0.42, minPitch: 0.92, maxPitch: 1.08, maxVoices: 2 })) {
            playNoise(audioCtx, { duration: 0.065, gain: 0.06, filterType: 'highpass', freq0: 1900, freq1: 900 });
            playTone(audioCtx, { type: 'triangle', f0: 520, f1: 240, duration: 0.06, gain: 0.05 });
          }
          break;
        case 'pogoBounce':
          playTone(audioCtx, { type: 'triangle', f0: 360, f1: 880, duration: 0.11, gain: 0.09 });
          playNoise(audioCtx, { duration: 0.04, gain: 0.05, filterType: 'bandpass', freq0: 2400 });
          break;
        case 'enemyHit':
          if (!playSampledSfx(audioCtx, 'skill3Hit', { gain: 0.32, minPitch: 0.95, maxPitch: 1.05, maxVoices: 2 })) {
            playTone(audioCtx, { type: 'square', f0: 280, f1: 120, duration: 0.08, gain: 0.075 });
            playNoise(audioCtx, { duration: 0.05, gain: 0.055, filterType: 'bandpass', freq0: 1400 });
          }
          break;
        case 'enemyDefeat':
          playTone(audioCtx, { type: 'triangle', f0: 420, f1: 760, duration: 0.09, gain: 0.08 });
          playNoise(audioCtx, { duration: 0.09, gain: 0.06, filterType: 'lowpass', freq0: 1100, freq1: 300 });
          break;
        case 'deflect':
          playTone(audioCtx, { type: 'triangle', f0: 680, f1: 1420, duration: 0.11, gain: 0.1 });
          playTone(audioCtx, { type: 'sine', f0: 1120, f1: 1760, duration: 0.08, gain: 0.075, delay: 0.025 });
          break;
        case 'droneCharge':
          playTone(audioCtx, { type: 'sine', f0: 340, f1: 880, duration: 0.16, gain: 0.055 });
          break;
        case 'droneShoot':
          playTone(audioCtx, { type: 'sawtooth', f0: 720, f1: 260, duration: 0.09, gain: 0.06 });
          break;
        case 'bombFuse':
          playTone(audioCtx, { type: 'square', f0: 880, f1: 1180, duration: 0.06, gain: 0.065 });
          playTone(audioCtx, { type: 'square', f0: 980, f1: 1320, duration: 0.06, gain: 0.065, delay: 0.09 });
          break;
        case 'bombExplode':
          playNoise(audioCtx, { duration: 0.24, gain: 0.14, filterType: 'lowpass', freq0: 900, freq1: 140 });
          playTone(audioCtx, { type: 'sawtooth', f0: 160, f1: 42, duration: 0.22, gain: 0.11 });
          break;
        case 'dropFloorWarn':
          playTone(audioCtx, { type: 'square', f0: 210, f1: 95, duration: 0.09, gain: 0.075 });
          break;
        case 'killerPropSnap':
          playTone(audioCtx, { type: 'sawtooth', f0: 540, f1: 180, duration: 0.13, gain: 0.09 });
          playTone(audioCtx, { type: 'square', f0: 820, f1: 240, duration: 0.09, gain: 0.06, delay: 0.03 });
          break;
        case 'popupSpike':
          playNoise(audioCtx, { duration: 0.06, gain: 0.08, filterType: 'highpass', freq0: 2100 });
          playTone(audioCtx, { type: 'triangle', f0: 420, f1: 980, duration: 0.065, gain: 0.075 });
          break;
        case 'flyingSpike':
          playNoise(audioCtx, { duration: 0.14, gain: 0.085, filterType: 'bandpass', freq0: 2400, freq1: 680 });
          playTone(audioCtx, { type: 'sawtooth', f0: 660, f1: 310, duration: 0.11, gain: 0.055 });
          break;
        case 'mimicWake':
          playTone(audioCtx, { type: 'square', f0: 260, f1: 620, duration: 0.08, gain: 0.075 });
          playTone(audioCtx, { type: 'sawtooth', f0: 520, f1: 220, duration: 0.09, gain: 0.06, delay: 0.05 });
          break;
        case 'mimicFlee':
          playTone(audioCtx, { type: 'sine', f0: 560, f1: 980, duration: 0.065, gain: 0.065 });
          playTone(audioCtx, { type: 'sine', f0: 780, f1: 1240, duration: 0.07, gain: 0.06, delay: 0.055 });
          break;
        case 'mimicCatch':
          playTone(audioCtx, { type: 'triangle', f0: 520, f1: 1040, duration: 0.09, gain: 0.085 });
          playTone(audioCtx, { type: 'sine', f0: 880, f1: 1320, duration: 0.12, gain: 0.08, delay: 0.06 });
          break;
        case 'fakeCpRocket':
          playTone(audioCtx, { type: 'sawtooth', f0: 240, f1: 1180, duration: 0.24, gain: 0.085 });
          playNoise(audioCtx, { duration: 0.22, gain: 0.075, filterType: 'bandpass', freq0: 1400, freq1: 420 });
          break;
        case 'bossAwaken':
          playTone(audioCtx, { type: 'sawtooth', f0: 74, f1: 148, duration: 0.45, gain: 0.11 });
          playTone(audioCtx, { type: 'square', f0: 880, f1: 220, duration: 0.18, gain: 0.075, delay: 0.06 });
          playTone(audioCtx, { type: 'triangle', f0: 330, f1: 660, duration: 0.28, gain: 0.08, delay: 0.18 });
          break;
        case 'bossShot':
          playTone(audioCtx, { type: 'triangle', f0: 680, f1: 260, duration: 0.065, gain: 0.048 });
          break;
        case 'bossLaserWarn':
          playTone(audioCtx, { type: 'sine', f0: 520, f1: 1080, duration: 0.24, gain: 0.06 });
          break;
        case 'bossLaserFire':
          playNoise(audioCtx, { duration: 0.22, gain: 0.11, filterType: 'bandpass', freq0: 1800, freq1: 420 });
          playTone(audioCtx, { type: 'sawtooth', f0: 290, f1: 96, duration: 0.22, gain: 0.095 });
          break;
        case 'bossPhase':
          playTone(audioCtx, { type: 'sawtooth', f0: 110, f1: 55, duration: 0.36, gain: 0.11 });
          playTone(audioCtx, { type: 'square', f0: 1240, f1: 310, duration: 0.2, gain: 0.07, delay: 0.05 });
          playNoise(audioCtx, { duration: 0.2, gain: 0.09, filterType: 'highpass', freq0: 1200 });
          break;
        case 'bossDefeat':
          playNoise(audioCtx, { duration: 0.42, gain: 0.13, filterType: 'lowpass', freq0: 1600, freq1: 180 });
          [660, 523.25, 392, 261.63, 130.81].forEach((freq, idx) => {
            playTone(audioCtx, { type: 'triangle', f0: freq, duration: 0.24, gain: 0.085, delay: idx * 0.09 });
          });
          break;
      }
    } catch {
      // 音频设备异常时静默忽略
    }
  }

  return {
    prefetchSfx() {
      if (disposed || typeof fetch !== 'function') return;
      for (const url of Object.values(SAMPLED_SFX_URLS)) {
        void fetch(url).catch(() => {
          // 预热失败时保持静默，实际播放仍走合成音效降级
        });
      }
    },
    unlock() {
      if (disposed) return;
      const audioCtx = ensureContext();
      if (audioCtx) {
        preloadSampledSfx(audioCtx, 'skill3Atk');
        preloadSampledSfx(audioCtx, 'skill3Hit');
      }
      if (!unlocked) {
        unlocked = true;
        if (!muted && desiredTrack !== 'silence') {
          transitionBgm(desiredTrack, 480);
        }
      } else if (!muted && !hidden && desiredTrack !== 'silence') {
        const slot = getOrCreateSlot(desiredTrack);
        if (slot && slot.audio.paused) {
          void slot.audio.play().catch(() => {});
          transitionBgm(desiredTrack, 320);
        }
      }
    },
    setRoomTheme(theme: RoomTheme) {
      roomTrack = getRoomBgmTrack(theme);
      const nextTrack = overrideTrack ?? roomTrack;
      if (nextTrack === desiredTrack && unlocked) {
        // 同分区切房不断音，仅在意外暂停且未静音时恢复
        if (!muted && !hidden && nextTrack !== 'silence') {
          const slot = getOrCreateSlot(nextTrack);
          if (slot && slot.audio.paused) {
            void slot.audio.play().catch(() => {});
          }
        }
        return;
      }
      transitionBgm(nextTrack);
    },
    setBgmOverride(track: M3BgmTrackId | null, fadeMs?: number) {
      overrideTrack = track;
      const nextTrack = overrideTrack ?? roomTrack;
      if (nextTrack === desiredTrack && unlocked) {
        if (!muted && !hidden && nextTrack !== 'silence') {
          const slot = getOrCreateSlot(nextTrack);
          if (slot && slot.audio.paused) {
            void slot.audio.play().catch(() => {});
          }
        }
        return;
      }
      transitionBgm(nextTrack, fadeMs);
    },
    setMuted(nextMuted: boolean) {
      if (muted === nextMuted) return;
      muted = nextMuted;
      if (muted) {
        for (const slot of slots.values()) {
          slot.startLevel = slot.level;
          slot.targetLevel = 0;
          slot.elapsedMs = 0;
          slot.durationMs = 140;
        }
        applyVolumes();
        startFadeLoop();
      } else {
        this.unlock();
        if (desiredTrack !== 'silence') {
          transitionBgm(desiredTrack, 350);
        }
      }
    },
    setBgmVolume(nextVolume: number) {
      bgmVolume = Math.max(0, Math.min(1, Number.isFinite(nextVolume) ? nextVolume : 1));
      applyVolumes();
    },
    setSfxVolume(nextVolume: number) {
      sfxVolume = Math.max(0, Math.min(1, Number.isFinite(nextVolume) ? nextVolume : 1));
    },
    setDucked(ducked: boolean, factor = M3_DUCK_FACTOR) {
      targetDuck = ducked ? factor : 1;
      startFadeLoop();
    },
    playSfx,
    destroy() {
      disposed = true;
      if (rafId !== 0 && typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibility);
      }
      for (const slot of slots.values()) {
        slot.audio.pause();
        slot.audio.currentTime = 0;
      }
      slots.clear();
      for (const voices of activeSampleVoices.values()) {
        for (const src of voices) {
          try { src.stop(); } catch { /* ignore */ }
        }
      }
      activeSampleVoices.clear();
      sampledBuffers.clear();
      sampledLoading.clear();
      if (ctx) {
        void ctx.close().catch(() => {});
        ctx = null;
      }
    },
  };
}
