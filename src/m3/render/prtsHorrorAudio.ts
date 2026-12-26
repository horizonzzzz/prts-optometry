/**
 * PRTS 核心隐藏房微恐彩蛋的轻量 Web Audio 合成音效。
 * 支持复用已解锁的 AudioContext；失败或开启 prefers-reduced-motion 时静默降级。
 */
export function playPriestessSting(reducedMotion: boolean, sharedCtx?: AudioContext | null) {
  if (reducedMotion || typeof window === 'undefined') return;
  const AudioCtx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!sharedCtx && !AudioCtx) return;

  try {
    const owned = !sharedCtx;
    const ctx = sharedCtx ?? new AudioCtx!();
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
    const now = ctx.currentTime;

    // 低频黑曜石共振嗡鸣
    const drone = ctx.createOscillator();
    const droneGain = ctx.createGain();
    drone.type = 'sawtooth';
    drone.frequency.setValueAtTime(58, now);
    drone.frequency.exponentialRampToValueAtTime(34, now + 1.35);
    droneGain.gain.setValueAtTime(0.001, now);
    droneGain.gain.linearRampToValueAtTime(0.16, now + 0.05);
    droneGain.gain.exponentialRampToValueAtTime(0.001, now + 1.4);

    const lowpass = ctx.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.setValueAtTime(420, now);
    lowpass.frequency.exponentialRampToValueAtTime(110, now + 1.35);

    drone.connect(lowpass);
    lowpass.connect(droneGain);
    droneGain.connect(ctx.destination);
    drone.start(now);
    drone.stop(now + 1.45);

    // 尖锐短促的 PRTS 终端电流干扰脉冲
    const glitch = ctx.createOscillator();
    const glitchGain = ctx.createGain();
    glitch.type = 'square';
    glitch.frequency.setValueAtTime(1480, now);
    glitch.frequency.setValueAtTime(210, now + 0.04);
    glitch.frequency.setValueAtTime(1920, now + 0.08);
    glitch.frequency.setValueAtTime(310, now + 0.13);
    glitchGain.gain.setValueAtTime(0.1, now);
    glitchGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    glitch.connect(glitchGain);
    glitchGain.connect(ctx.destination);
    glitch.start(now);
    glitch.stop(now + 0.26);

    if (owned) {
      window.setTimeout(() => {
        void ctx.close().catch(() => {});
      }, 1600);
    }
  } catch {
    // 自动播放被拦截或音频设备不可用时静默忽略
  }
}
