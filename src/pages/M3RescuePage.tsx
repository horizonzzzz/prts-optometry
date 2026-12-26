import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { Link } from 'react-router-dom';
import { createM3Scene, type M3Scene, type M3SceneSnapshot } from '../m3/createM3Scene';
import { createInput, KEY_ACTIONS, type InputAction } from '../m3/core/input';
import type { StoryLine } from '../m3/core/story';
import portraitDoctor from '../../assets/m3/portrait-doctor.png';
import portraitElysium from '../../assets/m3/portrait-elysium.png';
import portraitKaltsit from '../../assets/m3/portrait-kaltsit.png';
import portraitThorns from '../../assets/m3/portrait-thorns.png';
import recallImage from '../../assets/m3/recall-kaltsit.png';
import '../styles/m3.scss';

const SPEAKER_CLASS: Record<StoryLine['speaker'], string> = {
  elysium: 'm3-comms--elysium',
  thorns: 'm3-comms--thorns',
  kaltsit: 'm3-comms--kaltsit',
  doctor: 'm3-comms--doctor',
  prts: 'm3-comms--prts',
};

const SPEAKER_PORTRAIT: Partial<Record<StoryLine['speaker'], string>> = {
  elysium: portraitElysium,
  thorns: portraitThorns,
  kaltsit: portraitKaltsit,
  doctor: portraitDoctor,
};

export function getClearRating(recallCount: number): 'S' | 'A' | 'B' | 'C' {
  if (recallCount <= 2) return 'S';
  if (recallCount <= 6) return 'A';
  if (recallCount <= 12) return 'B';
  return 'C';
}

export default function M3RescuePage() {
  const host = useRef<HTMLDivElement>(null);
  const playArea = useRef<HTMLElement>(null);
  const retry = useRef<HTMLButtonElement>(null);
  const input = useRef(createInput());
  const scene = useRef<M3Scene | null>(null);
  const [snapshot, setSnapshot] = useState<M3SceneSnapshot | null>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState(false);
  const run = snapshot?.run;
  const activeStory = run?.status === 'playing' ? snapshot?.activeStory : undefined;
  const active = ready && run?.status === 'playing';
  const [displayNotice, setDisplayNotice] = useState('');

  async function toggleFullscreen() {
    input.current.clear();
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else if (playArea.current?.requestFullscreen) await playArea.current.requestFullscreen();
      else { setDisplayNotice('当前浏览器不支持全屏，可横屏继续游玩。'); return; }
      setDisplayNotice('');
    } catch {
      setDisplayNotice('未能进入全屏，可横屏继续游玩。');
    } finally {
      playArea.current?.focus({ preventScroll: true });
    }
  }

  useEffect(() => {
    let cancelled = false;
    let mounted: M3Scene | undefined;
    const controls = input.current;
    void createM3Scene(host.current!, controls, (next) => {
      if (!cancelled) setSnapshot(next);
    }).then((next) => {
      if (cancelled) { next.destroy(); return; }
      mounted = next;
      scene.current = next;
      setReady(true);
      playArea.current?.focus({ preventScroll: true });
    }).catch(() => { if (!cancelled) setError(true); });
    const releaseKey = (event: KeyboardEvent) => {
      const action = KEY_ACTIONS[event.code];
      if (action) controls.set(event.code, action, false);
    };
    const clear = () => controls.clear();
    // 旋转瞬间触点可能收不到 pointercancel，方向改变时兜底清空按住状态。
    const orientation = window.matchMedia('(orientation: portrait)');
    orientation.addEventListener('change', clear);
    window.addEventListener('keyup', releaseKey);
    window.addEventListener('blur', clear);
    return () => {
      cancelled = true;
      orientation.removeEventListener('change', clear);
      window.removeEventListener('keyup', releaseKey);
      window.removeEventListener('blur', clear);
      controls.clear();
      mounted?.destroy();
      scene.current = null;
    };
  }, []);

  useEffect(() => {
    if (run && run.status !== 'playing') retry.current?.focus({ preventScroll: true });
  }, [run?.status]);

  function press(event: ReactPointerEvent<HTMLButtonElement>, action: InputAction) {
    if (!active || event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    input.current.set(`pointer:${event.pointerId}`, action, true);
  }
  function release(event: ReactPointerEvent<HTMLButtonElement>, action: InputAction) {
    input.current.set(`pointer:${event.pointerId}`, action, false);
  }
  function restart() {
    input.current.clear();
    scene.current?.retry();
    playArea.current?.focus({ preventScroll: true });
  }

  return (
    <main className="m3-page">
      <div className="m3-shell">
        <section ref={playArea} className="m3-play" tabIndex={0} aria-label="横版跳跃验证场" aria-describedby="m3-instructions"
          onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) input.current.clear(); }}
          onKeyDown={(event) => {
            const action = KEY_ACTIONS[event.code];
            if (!active || !action) return;
            event.preventDefault();
            if (!event.repeat) input.current.set(event.code, action, true);
          }}>
          <div className="m3-viewport">
            <div ref={host} className="m3-canvas" aria-hidden="true" />
            <nav className="m3-tools" aria-label="游戏选项">
              <Link to="/index" className="m3-tool" aria-label="返回游戏菜单">‹</Link>
              <button type="button" className="m3-tool" onClick={toggleFullscreen} aria-label="切换全屏">⛶</button>
              <details className="m3-help"><summary aria-label="操作说明">?</summary><p>← → / A D 移动<br />空格 / Z / ↑ 跳跃<br />短按低跳，长按高跳<br />救下极境解锁二段跳，与棘刺碰面后冲向舰桥吊臂救下博士。</p></details>
            </nav>
            <div className="m3-location" aria-hidden="true">
              <span className="m3-location__eyebrow">RHODES ISLAND // PRTS-M3</span>
              <strong>{run?.sectionTitle ?? 'DECK-01 · 外廊甲板'}</strong>
              <div className="m3-location__meta">
                <span className="m3-chip">RECALL {String(run?.recallCount ?? 0).padStart(2, '0')}</span>
                {run?.hasDoubleJump && <span className="m3-chip m3-chip--boost">SIGNAL BOOST // 二段跳已上线</span>}
              </div>
            </div>
            {activeStory && (
              <div className={`m3-comms ${SPEAKER_CLASS[activeStory.speaker]}`} role="status" aria-live="polite">
                {SPEAKER_PORTRAIT[activeStory.speaker] && (
                  <img
                    src={SPEAKER_PORTRAIT[activeStory.speaker]}
                    alt=""
                    aria-hidden="true"
                    className="m3-comms__portrait"
                  />
                )}
                <div className="m3-comms__body">
                  <span className="m3-comms__tag">{activeStory.speakerCode} // {activeStory.speakerName}</span>
                  <span className="m3-comms__text">{activeStory.text}</span>
                </div>
              </div>
            )}
            {displayNotice && <p className="m3-notice" role="status">{displayNotice}</p>}
            <div className="m3-controls m3-controls--move" aria-label="移动控制">
              {(['left', 'right'] as const).map((action) => <button key={action} type="button"
                className="m3-control m3-control--move-button" disabled={!active}
                aria-label={{ left: '左移', right: '右移' }[action]}
                onPointerDown={(event) => press(event, action)} onPointerUp={(event) => release(event, action)}
                onPointerCancel={(event) => release(event, action)} onLostPointerCapture={(event) => release(event, action)}>
                {action === 'left' ? '←' : '→'}
              </button>)}
            </div>
            <div className="m3-controls m3-controls--jump" aria-label="跳跃控制">
              <button type="button" className="m3-control m3-control--jump" disabled={!active} aria-label="跳跃"
                onPointerDown={(event) => press(event, 'jump')} onPointerUp={(event) => release(event, 'jump')}
                onPointerCancel={(event) => release(event, 'jump')} onLostPointerCapture={(event) => release(event, 'jump')}>
                跳跃 ↑
              </button>
            </div>
            {(!ready || error) && <div className="m3-overlay" role="status"><div className="m3-overlay__panel"><p>{error ? '画面加载失败，请检查浏览器的 WebGL 支持。' : '小猫正在溜上甲板…'}</p></div></div>}
            {ready && run?.status === 'recalled' && <div className="m3-overlay">
              <div className="m3-overlay__panel">
                <span className="m3-eyebrow">PRTS // ASSET RECALLED</span>
                <img src={recallImage} className="m3-recall-image" alt="回收完成：凯尔希面无表情地拎起小猫 M3。" />
                <p className="m3-overlay__sub">代管对象已收回医务室 · 累计回收 {run.recallCount} 次</p>
                <button ref={retry} type="button" className="m3-action" onClick={restart}>重新出发</button>
              </div>
            </div>}
            {ready && run?.status === 'complete' && <div className="m3-overlay" role="status">
              <div className="m3-overlay__panel">
                <span className="m3-eyebrow">OPERATION CLEAR // RHODES ISLAND</span>
                <h2>营救博士成功！</h2>
                <div className="m3-result">
                  <span>回收次数 <strong>{run.recallCount}</strong></span>
                  <span>评级 <strong className="m3-result__rating">{getClearRating(run.recallCount)}</strong></span>
                </div>
                <div className="m3-result__badges">
                  <span className={`m3-badge ${run.rescuedElysium ? 'm3-badge--on' : ''}`}>极境互动 {run.rescuedElysium ? '✓' : '—'}</span>
                  <span className={`m3-badge ${run.metThorns ? 'm3-badge--on' : ''}`}>棘刺互动 {run.metThorns ? '✓' : '—'}</span>
                </div>
                <button ref={retry} className="m3-action" type="button" onClick={restart}>再次潜入</button>
              </div>
            </div>}
            <div className="m3-rotate" role="status">
              <span className="m3-rotate__phone" aria-hidden="true" />
              <p>请将手机横屏游玩</p>
              <span className="m3-eyebrow">小猫需要多一点助跑空间</span>
            </div>
          </div>
        </section>
        <p className="m3-instructions" id="m3-instructions">M3 营救行动 · 甲板试跑。方向键 / A·D 移动，空格 / Z / ↑ 跳跃；触屏使用左下与右下按钮，短按低跳、长按高跳。救下极境解锁二段跳，与棘刺碰面后冲向舰桥吊臂救下博士。</p>
      </div>
    </main>
  );
}
