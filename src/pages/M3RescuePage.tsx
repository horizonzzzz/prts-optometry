import { lazy, Suspense, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import type { M3Scene, M3SceneSnapshot } from '../m3/createM3Scene';
import { createInput, KEY_ACTIONS, type InputAction } from '../m3/core/input';
import { hasCheckpointSave, loadM3Save } from '../m3/core/save';
import { loadM3Settings, saveM3Settings, type M3Settings } from '../m3/core/settings';
import type { ShopItemId, ShopPurchaseResult } from '../m3/core/shop';
import { hudLabels, BOSS_PHASES } from '../m3/ui/hudModel';
import { ABILITY_UNLOCKS } from '../m3/core/story';
import { M3SettingsModal } from '../m3/ui/M3SettingsModal';
import { M3ShopModal } from '../m3/ui/M3ShopModal';
import { M3TouchJoystick } from '../m3/ui/M3TouchJoystick';
import {
  canRequestFullscreen,
  detectInAppBrowser,
  enterLandscapeFullscreen,
  exitLandscapeFullscreen,
  isCoarseTouchDevice,
  isDocumentFullscreen,
} from '../m3/ui/mobileFullscreen';
import { GYM_ZONES } from '../m3/world/gymZones';
import { NORMAL_ROOM_COUNT, SECRET_ROOM_ID } from '../m3/world/worldMeta';

// 地图组件依赖完整 LDtk 世界数据，延迟到游戏就绪且退出标题页后再加载，避免阻塞首屏进度条。
const M3Minimap = lazy(() => import('../m3/ui/M3Minimap').then((mod) => ({ default: mod.M3Minimap })));
import portraitClosure from '../../assets/m3/portrait-closure.png?inline';
import portraitKaltsit from '../../assets/m3/portrait-kaltsit.png?inline';
import portraitMon3tr from '../../assets/m3/portrait-mon3tr.png?inline';
import priestessStareImage from '../../assets/m3/priestess-stare.png?inline';
import recallImage from '../../assets/m3/recall-kaltsit.png?inline';
import qrQqUrl from '../../assets/7521a33230186fc1435c3077c4449634.png';
import qrSkdUrl from '../../assets/b3a33055da1d8f99363e4042f4df035f.jpg';
import '../styles/m3.scss';

export function getClearRating(recallCount: number): 'S' | 'A' | 'B' | 'C' {
  if (recallCount <= 2) return 'S';
  if (recallCount <= 6) return 'A';
  if (recallCount <= 12) return 'B';
  return 'C';
}

function isDesktopFinePointer(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(hover: hover) and (pointer: fine)').matches;
}

export default function M3RescuePage() {
  const gymMode = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('gym') === '1';
  const host = useRef<HTMLDivElement>(null);
  const playArea = useRef<HTMLElement>(null);
  const retry = useRef<HTMLButtonElement>(null);
  const input = useRef(createInput());
  const scene = useRef<M3Scene | null>(null);
  const lastScareAt = useRef<number | undefined>(undefined);
  const lastBossRewardAt = useRef<number | undefined>(undefined);
  const lastQuickRespawnAt = useRef<number | undefined>(undefined);
  const [settings, setSettings] = useState<M3Settings>(() => loadM3Settings());
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const [onTitle, setOnTitle] = useState(!gymMode);
  const onTitleRef = useRef(onTitle);
  onTitleRef.current = onTitle;
  const [hasSave, setHasSave] = useState(() => !gymMode && hasCheckpointSave(loadM3Save()));
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [snapshot, setSnapshot] = useState<M3SceneSnapshot | null>(null);
  const [ready, setReady] = useState(false);
  const [loadProgress, setLoadProgress] = useState(4);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [error, setError] = useState(false);
  const [mapExpanded, setMapExpanded] = useState(false);
  const [shopOpen, setShopOpen] = useState(false);
  const [bossRewardOpen, setBossRewardOpen] = useState(false);
  const [scareActive, setScareActive] = useState(false);
  const [quickRecallActive, setQuickRecallActive] = useState(false);
  const [autoShowTouch, setAutoShowTouch] = useState(() => !isDesktopFinePointer());
  const showTouchControls = settings.touchControls === 'always'
    ? true
    : settings.touchControls === 'hidden'
      ? false
      : autoShowTouch;
  const muted = settings.muted;
  const run = snapshot?.run;
  const modalOpen = mapExpanded || shopOpen || bossRewardOpen || settingsOpen;
  const activeStory = !onTitle && run?.status === 'playing' && !modalOpen ? snapshot?.activeStory : undefined;
  const dashReady = Boolean(snapshot?.dashReady);
  const gymWindEnabled = Boolean(snapshot?.gymWindEnabled);
  const nearClosure = Boolean(snapshot?.nearClosure);
  const nearVine = Boolean(snapshot?.nearVine);
  const active = ready && !onTitle && run?.status === 'playing' && !modalOpen;
  const [displayNotice, setDisplayNotice] = useState('');
  const [inAppBrowser] = useState(() => detectInAppBrowser());
  const [inAppDismissed, setInAppDismissed] = useState(false);

  async function toggleFullscreen() {
    input.current.clear();
    try {
      if (isDocumentFullscreen()) {
        await exitLandscapeFullscreen();
      } else if (isCoarseTouchDevice()) {
        const res = await enterLandscapeFullscreen();
        if (!res.fullscreen) {
          setDisplayNotice(canRequestFullscreen() ? '未能进入全屏，可横屏继续游玩。' : '当前浏览器不支持全屏，可横屏继续游玩。');
          return;
        }
      } else if (playArea.current?.requestFullscreen) {
        await playArea.current.requestFullscreen();
      } else {
        setDisplayNotice('当前浏览器不支持全屏，可横屏继续游玩。');
        return;
      }
      setDisplayNotice('');
    } catch {
      setDisplayNotice('未能进入全屏，可横屏继续游玩。');
    } finally {
      playArea.current?.focus({ preventScroll: true });
    }
  }

  async function requestMobileLandscape() {
    input.current.clear();
    await enterLandscapeFullscreen();
    playArea.current?.focus({ preventScroll: true });
  }

  function toggleMap() {
    scene.current?.unlockAudio?.();
    setShopOpen(false);
    setMapExpanded((prev) => {
      const next = !prev;
      input.current.clear();
      scene.current?.setPaused?.(next, 'map');
      if (!next) playArea.current?.focus({ preventScroll: true });
      return next;
    });
  }

  function toggleShop() {
    scene.current?.unlockAudio?.();
    setMapExpanded(false);
    setShopOpen((prev) => {
      const next = !prev;
      input.current.clear();
      scene.current?.setPaused?.(next, 'shop');
      if (!next) playArea.current?.focus({ preventScroll: true });
      return next;
    });
  }

  function updateSettings(next: M3Settings) {
    setSettings(next);
    saveM3Settings(next);
    scene.current?.setBgmVolume?.(next.bgmVolume);
    scene.current?.setSfxVolume?.(next.sfxVolume);
    scene.current?.setMuted?.(next.muted);
    if (!next.muted) scene.current?.unlockAudio?.();
  }

  function continueGame() {
    if (!scene.current?.continueGame?.()) {
      setHasSave(false);
      return;
    }
    setSettingsOpen(false);
    setMapExpanded(false);
    setShopOpen(false);
    setBossRewardOpen(false);
    setOnTitle(false);
    input.current.clear();
    scene.current?.setTitleModalOpen?.(false);
    scene.current?.unlockAudio?.();
    playArea.current?.focus({ preventScroll: true });
  }

  function startGame() {
    setSettingsOpen(false);
    setMapExpanded(false);
    setShopOpen(false);
    setBossRewardOpen(false);
    setOnTitle(false);
    input.current.clear();
    scene.current?.setTitleModalOpen?.(false);
    scene.current?.unlockAudio?.();
    scene.current?.startGame?.();
    playArea.current?.focus({ preventScroll: true });
  }

  function returnToTitle() {
    if (gymMode) {
      window.location.assign('/');
      return;
    }
    setMapExpanded(false);
    setShopOpen(false);
    setBossRewardOpen(false);
    setSettingsOpen(false);
    setScareActive(false);
    input.current.clear();
    scene.current?.returnToTitle?.();
    setOnTitle(true);
    setHasSave(hasCheckpointSave(loadM3Save()));
    playArea.current?.focus({ preventScroll: true });
  }

  function openSettings() {
    setMapExpanded(false);
    setShopOpen(false);
    setSettingsOpen(true);
    input.current.clear();
    if (onTitleRef.current) scene.current?.setTitleModalOpen?.(true);
    else scene.current?.setPaused?.(true, 'map');
  }

  function closeSettings() {
    setSettingsOpen(false);
    input.current.clear();
    if (onTitleRef.current) scene.current?.setTitleModalOpen?.(false);
    else scene.current?.setPaused?.(false);
    playArea.current?.focus({ preventScroll: true });
  }

  function toggleMute() {
    const nextMuted = !settingsRef.current.muted;
    updateSettings({ ...settingsRef.current, muted: nextMuted });
    playArea.current?.focus({ preventScroll: true });
  }

  function closeBossReward() {
    setBossRewardOpen(false);
    input.current.clear();
    scene.current?.setPaused?.(false);
    playArea.current?.focus({ preventScroll: true });
  }

  function handleBuyItem(itemId: ShopItemId): ShopPurchaseResult {
    if (scene.current?.buyItem) return scene.current.buyItem(itemId);
    return { run: run!, bought: false };
  }

  useEffect(() => {
    let cancelled = false;
    let mounted: M3Scene | undefined;
    const controls = input.current;
    setReady(false);
    setLoadProgress(4);
    setOnTitle(!gymMode);
    setHasSave(!gymMode && hasCheckpointSave(loadM3Save()));
    setSettingsOpen(false);
    setSnapshot(null);
    setError(false);
    setMapExpanded(false);
    setShopOpen(false);
    setBossRewardOpen(false);
    const reportAssetProgress = (ratio: number) => {
      if (cancelled) return;
      const clamped = Math.max(0, Math.min(1, ratio));
      const pct = Math.round(40 + clamped * 58);
      setLoadProgress((prev) => Math.max(prev, pct));
    };
    const sceneOptions = gymMode
      ? {
        gymMode: true,
        initialSettings: settingsRef.current,
        onLoadProgress: reportAssetProgress,
      }
      : {
        showTitle: true,
        initialSettings: settingsRef.current,
        onLoadProgress: reportAssetProgress,
        onHasSaveChange: (nextHasSave: boolean) => {
          if (!cancelled) setHasSave(nextHasSave);
        },
        onTitleAction: (action: 'continue' | 'start' | 'settings' | 'back') => {
          if (action === 'continue') {
            continueGame();
          } else if (action === 'start') {
            startGame();
          } else if (action === 'settings') {
            openSettings();
          } else if (action === 'back') {
            window.location.assign('/');
          }
        },
      };
    const engineTimer = window.setInterval(() => {
      if (cancelled) return;
      setLoadProgress((prev) => (prev < 38 ? prev + Math.max(1, Math.ceil((38 - prev) * 0.22)) : prev));
    }, 180);
    void import('../m3/createM3Scene')
      .then(({ createM3Scene }) => {
        window.clearInterval(engineTimer);
        if (cancelled) return undefined;
        setLoadProgress((prev) => Math.max(prev, 40));
        return createM3Scene(
          host.current!,
          controls,
          (next) => {
            if (!cancelled) setSnapshot(next);
          },
          sceneOptions,
        );
      })
      .then((next) => {
        if (!next) return;
        if (cancelled) { next.destroy(); return; }
        mounted = next;
        scene.current = next;
        setLoadProgress(100);
        setReady(true);
        playArea.current?.focus({ preventScroll: true });
      })
      .catch(() => {
        window.clearInterval(engineTimer);
        if (!cancelled) setError(true);
      });
    const releaseKey = (event: KeyboardEvent) => {
      const action = KEY_ACTIONS[event.code];
      if (action) controls.set(event.code, action, false);
    };
    const clear = () => controls.clear();
    const orientation = window.matchMedia('(orientation: portrait)');
    const desktopPointer = window.matchMedia('(hover: hover) and (pointer: fine)');
    const handlePointerMedia = (event: MediaQueryListEvent) => {
      setAutoShowTouch(!event.matches);
    };
    orientation.addEventListener('change', clear);
    desktopPointer.addEventListener('change', handlePointerMedia);
    window.addEventListener('keyup', releaseKey);
    window.addEventListener('blur', clear);
    return () => {
      cancelled = true;
      window.clearInterval(engineTimer);
      orientation.removeEventListener('change', clear);
      desktopPointer.removeEventListener('change', handlePointerMedia);
      window.removeEventListener('keyup', releaseKey);
      window.removeEventListener('blur', clear);
      controls.clear();
      mounted?.destroy();
      scene.current = null;
    };
  }, [gymMode, loadAttempt]);

  // 离开 M3 路由返回总菜单时，解除移动端横屏锁定并退出全屏
  useEffect(() => () => {
    if (isCoarseTouchDevice() || isDocumentFullscreen()) {
      void exitLandscapeFullscreen();
    }
  }, []);

  useEffect(() => {
    if (run && run.status !== 'playing') {
      setMapExpanded(false);
      setShopOpen(false);
      setBossRewardOpen(false);
      scene.current?.setPaused?.(false);
      retry.current?.focus({ preventScroll: true });
    }
  }, [run?.status]);

  // 击败隐藏 PRTS 核心 Boss 后弹出「无奖励」整活通知窗
  useEffect(() => {
    const rewardAt = snapshot?.prtsBossRewardModalAt;
    if (!rewardAt || rewardAt === lastBossRewardAt.current) return;
    lastBossRewardAt.current = rewardAt;
    setMapExpanded(false);
    setShopOpen(false);
    setBossRewardOpen(true);
    input.current.clear();
    scene.current?.setPaused?.(true, 'map');
  }, [snapshot?.prtsBossRewardModalAt]);

  // 普瑞赛斯 PRTS 核心微恐闪现（每次触发持续 1500ms）
  useEffect(() => {
    const scareAt = snapshot?.prtsScareAt;
    if (!scareAt || scareAt === lastScareAt.current) return;
    lastScareAt.current = scareAt;
    setScareActive(true);
    const timer = window.setTimeout(() => setScareActive(false), 1500);
    return () => window.clearTimeout(timer);
  }, [snapshot?.prtsScareAt]);

  // 0.5 秒凯尔希极速回收轻提示（不弹阻塞遮罩）
  useEffect(() => {
    const at = snapshot?.quickRespawnAt;
    if (!at || at === lastQuickRespawnAt.current) return;
    lastQuickRespawnAt.current = at;
    setQuickRecallActive(true);
    const timer = window.setTimeout(() => setQuickRecallActive(false), 780);
    return () => window.clearTimeout(timer);
  }, [snapshot?.quickRespawnAt]);

  function press(event: ReactPointerEvent<HTMLButtonElement>, action: InputAction) {
    if (!active || event.button !== 0) return;
    event.preventDefault();
    scene.current?.unlockAudio?.();
    event.currentTarget.setPointerCapture(event.pointerId);
    input.current.set(`pointer:${event.pointerId}`, action, true);
  }
  function release(event: ReactPointerEvent<HTMLButtonElement>, action: InputAction) {
    input.current.set(`pointer:${event.pointerId}`, action, false);
  }
  function restart() {
    setMapExpanded(false);
    setShopOpen(false);
    setBossRewardOpen(false);
    scene.current?.setPaused?.(false);
    input.current.clear();
    scene.current?.retry();
    playArea.current?.focus({ preventScroll: true });
  }
  function restartFromStart() {
    setMapExpanded(false);
    setShopOpen(false);
    setBossRewardOpen(false);
    lastScareAt.current = undefined;
    lastBossRewardAt.current = undefined;
    setScareActive(false);
    scene.current?.setPaused?.(false);
    input.current.clear();
    if (scene.current?.restartFull) scene.current.restartFull();
    else scene.current?.retry();
    playArea.current?.focus({ preventScroll: true });
  }

  const maxHp = run?.maxHp ?? 3;
  const hp = run?.hp ?? maxHp;
  const shield = run?.shield ?? 0;
  const hasCheckpoint = (run?.checkpointIndex ?? -1) >= 0;
  const normalVisitedCount = run
    ? run.visitedRooms.filter((id) => id !== SECRET_ROOM_ID).length
    : 1;
  const abilityBanner = snapshot?.abilityUnlock;
  const activeAbilityDef = abilityBanner && run?.status === 'playing' && !modalOpen
    ? ABILITY_UNLOCKS[abilityBanner.id]
    : undefined;

  return (
    <main className="m3-page">
      <div className="m3-shell">
        <section ref={playArea} className="m3-play" tabIndex={0} aria-label="拯救大兵博士" aria-describedby="m3-instructions"
          onPointerDown={(event) => {
            if (event.pointerType === 'touch') setAutoShowTouch(true);
            if (!onTitle) scene.current?.unlockAudio?.();
          }}
          onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) input.current.clear(); }}
          onKeyDown={(event) => {
            if (onTitle) {
              if (settingsOpen && event.code === 'Escape') {
                event.preventDefault();
                if (!event.repeat) closeSettings();
                return;
              }
              if (!settingsOpen && ready && (event.code === 'Enter' || event.code === 'Space') && event.target === event.currentTarget) {
                event.preventDefault();
                if (!event.repeat) startGame();
                return;
              }
              return;
            }
            scene.current?.unlockAudio?.();
            if (settingsOpen && event.code === 'Escape') {
              event.preventDefault();
              if (!event.repeat) closeSettings();
              return;
            }
            if (ready && run?.status === 'playing') {
              if (bossRewardOpen && (event.code === 'Escape' || event.code === 'Enter' || event.code === 'Space')) {
                event.preventDefault();
                if (!event.repeat) closeBossReward();
                return;
              }
              if ((event.code === 'KeyE' || event.code === 'KeyF') && (nearClosure || shopOpen)) {
                event.preventDefault();
                if (!event.repeat) toggleShop();
                return;
              }
              if (event.code === 'Escape' && shopOpen) {
                event.preventDefault();
                if (!event.repeat) toggleShop();
                return;
              }
              if (event.code === 'KeyM' || event.code === 'Tab' || (event.code === 'Escape' && mapExpanded)) {
                event.preventDefault();
                if (!event.repeat) toggleMap();
                return;
              }
            }
            const action = KEY_ACTIONS[event.code];
            if (!active || !action) return;
            event.preventDefault();
            if (!event.repeat) input.current.set(event.code, action, true);
          }}>
          <div className={`m3-viewport ${ready ? 'm3-viewport--ready' : ''} ${run?.zoneIndex === 2 ? 'm3-viewport--sunlit' : ''} ${run?.currentRoomId === 'prts_core' ? 'm3-viewport--core' : ''}`}>
            <div ref={host} className="m3-canvas" aria-hidden="true" />
            {ready && onTitle && !error && (
              <nav className={`m3-title-hits ${hasSave ? 'm3-title-hits--save' : ''}`} aria-label="开始菜单">
                {hasSave && (
                  <button type="button" className="m3-title-hit m3-title-hit--continue" onClick={continueGame}>
                    继续游戏
                  </button>
                )}
                <button type="button" className="m3-title-hit m3-title-hit--start" onClick={startGame}>
                  开始游戏
                </button>
                <button type="button" className="m3-title-hit m3-title-hit--settings" onClick={openSettings}>
                  设置
                </button>
                <a href="/" className="m3-title-hit m3-title-hit--back">
                  返回
                </a>
              </nav>
            )}
            {!onTitle && (
            <nav className="m3-tools" aria-label="游戏选项">
              <button
                type="button"
                className="m3-tool"
                title={gymMode ? '返回游戏菜单' : '返回标题画面'}
                aria-label={gymMode ? '返回游戏菜单' : '返回标题画面'}
                onClick={returnToTitle}
              >
                ‹
              </button>
              <button type="button" className="m3-tool" title="切换全屏" onClick={toggleFullscreen} aria-label="切换全屏">⛶</button>
              {!gymMode && (
                <button type="button" className="m3-tool m3-tool--map" title="战术地图 (M)" onClick={toggleMap} aria-label="切换战术地图">M</button>
              )}
              <button
                type="button"
                className={`m3-tool m3-tool--audio ${muted ? 'm3-tool--muted' : ''}`}
                onClick={toggleMute}
                aria-pressed={muted}
                aria-label={muted ? '开启声音' : '静音'}
                title={muted ? '开启声音' : '静音'}
              >
                {muted ? '✕' : '♪'}
              </button>
              <details className="m3-help"><summary aria-label="操作说明">?</summary><p>← → / A D 移动 · 空格 / Z / ↑ 跳跃<br />S / ↓ 蹲下与下劈方向 · J / C 猫爪挥击（空中 ↓+攻击 下劈弹跳）<br />W / S / ↓ 攀爬藤蔓与缆网 · Shift / K / X 工程冲刺<br />E / F 与可露希尔交易 · M / Tab 战术地图</p></details>
            </nav>
            )}
            {gymMode && ready && (
              <div className="m3-gym-bar" role="region" aria-label="实验大仓库快捷条">
                <div className="m3-gym-bar__row">
                  <button type="button" className={`m3-gym-btn ${run?.hasDoubleJump ? 'm3-gym-btn--on' : ''}`} onClick={() => scene.current?.gymToggleDoubleJump?.()}>
                    二段跳 {run?.hasDoubleJump ? '开' : '关'}
                  </button>
                  <button type="button" className={`m3-gym-btn ${run?.hasDash ? 'm3-gym-btn--on' : ''}`} onClick={() => scene.current?.gymToggleDash?.()}>
                    冲刺 {run?.hasDash ? '开' : '关'}
                  </button>
                  <button type="button" className={`m3-gym-btn ${gymWindEnabled ? 'm3-gym-btn--warn' : ''}`} onClick={() => scene.current?.gymToggleWind?.()}>
                    逆风 {gymWindEnabled ? '开' : '关'}
                  </button>
                  <button type="button" className="m3-gym-btn" onClick={() => scene.current?.gymResetTargets?.()}>
                    重置机关/怪
                  </button>
                  <button
                    type="button"
                    className="m3-gym-btn m3-gym-btn--warn"
                    onClick={() => {
                      scene.current?.gymStartChase?.();
                      playArea.current?.focus({ preventScroll: true });
                    }}
                  >
                    追捕终章
                  </button>
                </div>
                <div className="m3-gym-bar__row m3-gym-bar__zones">
                  {GYM_ZONES.map((zone) => (
                    <button
                      key={zone.id}
                      type="button"
                      className={`m3-gym-btn m3-gym-btn--zone ${zone.id.startsWith('C') || zone.id.startsWith('T') ? 'm3-gym-btn--combat' : ''}`}
                      title={zone.label}
                      onClick={() => {
                        scene.current?.gymTeleport?.(zone.id);
                        playArea.current?.focus({ preventScroll: true });
                      }}
                    >
                      {zone.id}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {!gymMode && !onTitle && ready && run?.status === 'playing' && (
              <Suspense fallback={null}>
                <M3Minimap
                  run={run}
                  playerNorm={snapshot?.playerNorm}
                  expanded={mapExpanded}
                  unlockedCheckpointRooms={snapshot?.unlockedCheckpointRooms}
                  onFastTravel={(targetRoomId) => {
                    setMapExpanded(false);
                    scene.current?.setPaused?.(false);
                    input.current.clear();
                    scene.current?.fastTravel?.(targetRoomId);
                    playArea.current?.focus({ preventScroll: true });
                  }}
                  onRestartFull={restartFromStart}
                  onToggleExpand={toggleMap}
                />
              </Suspense>
            )}
            {active && snapshot && (
              <div className="m3-instructions">
                <span className="m3-status-text">
                  {run.sectionTitle} · 生命 {hp}/{maxHp} · 护盾 ×{shield} · 龙门币 {run.lmd} · 源石 {run.originiteCount}/{run.totalOriginite}
                  {' · 回收 '}{run.recallCount} · {hudLabels(snapshot).join(' · ')}
                </span>
                {snapshot.chaseTimeLeftMs !== undefined && <span>追捕中 {(snapshot.chaseTimeLeftMs / 1000).toFixed(1)}s · 冲进右侧逃生艇！</span>}
                {snapshot.prtsBoss?.active && <span role="status" className="m3-boss-text">
                  PRTS // 底层核心 {BOSS_PHASES[snapshot.prtsBoss.phase]} {snapshot.prtsBoss.hp}/{snapshot.prtsBoss.maxHp}
                </span>}
                <span role="status" aria-live="polite" className="m3-story-text">
                  {activeStory && `${activeStory.speakerCode} // ${activeStory.speakerName} · ${activeStory.text}`}
                </span>
                <span role="status" aria-live="assertive" className="m3-ability-text">
                  {activeAbilityDef && [activeAbilityDef.badge, activeAbilityDef.title, activeAbilityDef.effect, ...activeAbilityDef.keys].join(' · ')}
                </span>
              </div>
            )}
            {quickRecallActive && (
              <div className="m3-quick-recall" role="status" aria-live="polite">
                <img src={portraitKaltsit} alt="" aria-hidden="true" className="m3-quick-recall__portrait" />
                <span>被凯尔希抓住了 #{run?.recallCount ?? 1} · 已回到入口</span>
              </div>
            )}
            {displayNotice && <p className="m3-notice" role="status">{displayNotice}</p>}
            {nearClosure && active && (
              <button
                type="button"
                className="m3-shop-trigger"
                onClick={toggleShop}
                aria-label="进入可露希尔商店（快捷键 E）"
              >
                <img src={portraitClosure} alt="" aria-hidden="true" className="m3-shop-trigger__avatar" />
                <span>进入可露希尔商店 [E]</span>
              </button>
            )}
            {!onTitle && showTouchControls && (
              <>
                <M3TouchJoystick
                  active={active}
                  nearVine={nearVine}
                  input={input.current}
                  onInteract={() => scene.current?.unlockAudio?.()}
                />
                <div className={`m3-controls m3-controls--jump ${run?.hasDash ? 'm3-controls--tri' : ''}`} aria-label="动作控制">
                  <button type="button" className="m3-control m3-control--attack" disabled={!active} aria-label="猫爪攻击"
                    onPointerDown={(event) => press(event, 'attack')} onPointerUp={(event) => release(event, 'attack')}
                    onPointerCancel={(event) => release(event, 'attack')} onLostPointerCapture={(event) => release(event, 'attack')}>
                    攻击
                  </button>
                  {run?.hasDash && (
                    <button type="button" className={`m3-control m3-control--dash ${dashReady ? '' : 'm3-control--cooling'} ${activeAbilityDef?.id === 'dash' ? 'm3-just-unlocked' : ''}`}
                      disabled={!active} aria-label="冲刺"
                      onPointerDown={(event) => press(event, 'dash')} onPointerUp={(event) => release(event, 'dash')}
                      onPointerCancel={(event) => release(event, 'dash')} onLostPointerCapture={(event) => release(event, 'dash')}>
                      冲刺
                    </button>
                  )}
                  <button type="button" className="m3-control m3-control--jump" disabled={!active} aria-label="跳跃"
                    onPointerDown={(event) => press(event, 'jump')} onPointerUp={(event) => release(event, 'jump')}
                    onPointerCancel={(event) => release(event, 'jump')} onLostPointerCapture={(event) => release(event, 'jump')}>
                    跳跃
                  </button>
                </div>
              </>
            )}
            {scareActive && (
              <div className="m3-priestess-scare" aria-hidden="true">
                <img src={priestessStareImage} alt="" className="m3-priestess-scare__img" />
                <div className="m3-priestess-scare__caption">
                  <span>PRTS // ROOT_OVERRIDE</span>
                  <strong>「找到你了。」</strong>
                </div>
              </div>
            )}
            {settingsOpen && (
              <M3SettingsModal settings={settings} onChange={updateSettings} onClose={closeSettings} />
            )}
            {shopOpen && run && run.status === 'playing' && (
              <M3ShopModal run={run} onBuy={handleBuyItem} onClose={toggleShop} />
            )}
            {bossRewardOpen && run && run.status === 'playing' && (
              <div className="m3-overlay m3-boss-reward-backdrop" role="dialog" aria-modal="true" aria-labelledby="m3-boss-reward-title">
                <div className="m3-overlay__panel m3-boss-reward-modal">
                  <span className="m3-eyebrow m3-boss-reward-modal__eyebrow">PRTS // 底层核心已静默</span>
                  <div className="m3-boss-reward-modal__hero">
                    <img src={portraitMon3tr} alt="" aria-hidden="true" className="m3-boss-reward-modal__portrait" />
                    <h2 id="m3-boss-reward-title">恭喜打败了PRTS，但是没有奖励</h2>
                  </div>
                  <p className="m3-boss-reward-modal__sub">
                    战利品清单检索完毕：龙门币 +0 · 至纯源石 +0 · 只有一片深邃的寂静。
                  </p>
                  <button type="button" className="m3-action" onClick={closeBossReward}>
                    好吧，继续行动
                  </button>
                </div>
              </div>
            )}
            {(!ready || error) && (
              <div className="m3-overlay m3-loader" role="status">
                <div className="m3-overlay__panel m3-loader__panel">
                  <span className="m3-eyebrow m3-loader__eyebrow">
                    {error ? 'PRTS // LINK ERROR' : 'PRTS // LOADING'}
                  </span>
                  <p className="m3-loader__text">
                    {error ? '画面加载失败，请检查浏览器的 WebGL 支持。' : 'Mon3tr正在溜出医务室…'}
                  </p>
                  {!error ? (
                    <>
                      <div
                        className="m3-loader__bar"
                        role="progressbar"
                        aria-label="资源加载进度"
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={loadProgress}
                      >
                        <div className="m3-loader__fill" style={{ width: `${loadProgress}%` }} />
                      </div>
                      <div className="m3-loader__meta">
                        <span className="m3-loader__phase">
                          {loadProgress < 40 ? '正在启动核心终端' : loadProgress < 98 ? '正在同步舰内影像' : '准备就绪'}
                        </span>
                        <strong className="m3-loader__pct">{loadProgress}%</strong>
                      </div>
                    </>
                  ) : (
                    <button
                      type="button"
                      className="m3-action"
                      onClick={() => setLoadAttempt((n) => n + 1)}
                    >
                      重试加载
                    </button>
                  )}
                </div>
              </div>
            )}
            {ready && run?.status === 'recalled' && <div className="m3-overlay">
              <div className="m3-overlay__panel">
                <span className="m3-eyebrow">被凯尔希抓住了</span>
                <img src={recallImage} className="m3-recall-image" loading="eager" alt="凯尔希面无表情地拎起小猫 M3。" />
                <p className="m3-overlay__sub">
                  {hasCheckpoint
                    ? `回到最近检查点 CP-0${run.checkpointIndex + 1} · 已失败 ${run.recallCount} 次`
                    : `回到医务室起点 · 已失败 ${run.recallCount} 次`}
                </p>
                <div className="m3-overlay__actions">
                  <button ref={retry} type="button" className="m3-action" onClick={restart}>
                    {hasCheckpoint ? '从检查点继续' : '重新开始'}
                  </button>
                  {hasCheckpoint && (
                    <button type="button" className="m3-action m3-action--ghost" onClick={restartFromStart}>
                      从头开始
                    </button>
                  )}
                </div>
              </div>
            </div>}
            {ready && run?.status === 'complete' && <div className="m3-overlay" role="status">
              <div className="m3-overlay__panel m3-clear-panel">
                <span className="m3-eyebrow">OPERATION CLEAR // RHODES ISLAND</span>
                <h2>营救博士成功！</h2>
                <div className="m3-result">
                  <span>探索区域 <strong>{normalVisitedCount}/{NORMAL_ROOM_COUNT}</strong></span>
                  <span>至纯源石 <strong>{run.originiteCount}/{run.totalOriginite}</strong></span>
                  <span>结余龙门币 <strong>{run.lmd}</strong></span>
                  <span>失败次数 <strong>{run.recallCount}</strong></span>
                  <span>评级 <strong className="m3-result__rating">{getClearRating(run.recallCount)}</strong></span>
                </div>
                <div className="m3-result__badges">
                  <span className={`m3-badge ${run.rescuedElysium ? 'm3-badge--on' : ''}`}>极境二段跳 {run.rescuedElysium ? '✓' : '—'}</span>
                  <span className={`m3-badge ${run.metClosure ? 'm3-badge--on' : ''}`}>可露希尔冲刺 {run.metClosure ? '✓' : '—'}</span>
                  <span className={`m3-badge ${run.metThorns ? 'm3-badge--on' : ''}`}>棘刺至高之术 {run.metThorns ? '✓' : '—'}</span>
                  <span className={`m3-badge ${run.visitedGreenhouse ? 'm3-badge--on' : ''}`}>生态温室 {run.visitedGreenhouse ? '✓' : '—'}</span>
                  <span className={`m3-badge ${run.visitedTraining ? 'm3-badge--on' : ''}`}>训练中枢 {run.visitedTraining ? '✓' : '—'}</span>
                  <span className={`m3-badge ${run.hitFakeGoal ? 'm3-badge--prank' : 'm3-badge--on'}`}>
                    纸板假博士 {run.hitFakeGoal ? '已中计' : '未上当'}
                  </span>
                  {run.defeatedPrtsBoss ? (
                    <span className="m3-badge m3-badge--core">PRTS 核心 // 已击破（无奖励）</span>
                  ) : run.discoveredPrtsCore && (
                    <span className="m3-badge m3-badge--core">PRTS 核心 // 已被注视</span>
                  )}
                </div>
                <div className="m3-clear-qr" aria-label="联系方式二维码">
                  <span className="m3-clear-qr__title">欢迎加好友（</span>
                  <div className="m3-clear-qr__grid">
                    <figure className="m3-clear-qr__card">
                      <img src={qrQqUrl} className="m3-clear-qr__img m3-clear-qr__img--qq" loading="lazy" alt="QQ 二维码" />
                      <figcaption>QQ</figcaption>
                    </figure>
                    <figure className="m3-clear-qr__card">
                      <img src={qrSkdUrl} className="m3-clear-qr__img m3-clear-qr__img--skd" loading="lazy" alt="森空岛二维码" />
                      <figcaption>森空岛</figcaption>
                    </figure>
                  </div>
                </div>
                <button ref={retry} className="m3-action" type="button" onClick={restartFromStart}>再次潜入</button>
              </div>
            </div>}
            <div className="m3-rotate" role="status">
              <span className="m3-rotate__phone" aria-hidden="true" />
              <p>请将手机横屏游玩</p>
              <span className="m3-eyebrow">小猫需要多一点助跑空间</span>
              {canRequestFullscreen() && (
                <button type="button" className="m3-action m3-rotate__btn" onClick={requestMobileLandscape}>
                  一键全屏横屏
                </button>
              )}
            </div>
            {inAppBrowser.isInApp && !inAppDismissed && (
              <div className="m3-inapp-tip" role="alertdialog" aria-label="外部浏览器打开提示">
                <div className="m3-inapp-tip__arrow" aria-hidden="true">↗</div>
                <div className="m3-inapp-tip__panel">
                  <span className="m3-eyebrow">PRTS // WEBVIEW DETECTED</span>
                  <h2>请在外部浏览器中打开</h2>
                  <p>
                    检测到当前为 <strong>{inAppBrowser.appName}</strong> 内置页面，无法自动全屏横屏。
                    点击右上角 <strong>⋯</strong> 选择「在浏览器中打开」可获得最佳体验。
                  </p>
                  <button
                    type="button"
                    className="m3-action m3-inapp-tip__btn"
                    onClick={() => {
                      setInAppDismissed(true);
                      playArea.current?.focus({ preventScroll: true });
                    }}
                  >
                    先在这里继续
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>
        <p className="m3-instructions" id="m3-instructions">M3 营救行动。方向键 / A·D 移动，W / S / ↓ 攀爬与下劈方向，空格 / Z / ↑ 跳跃，J / C 猫爪攻击（空中 ↓+攻击 下劈弹跳），Shift / K / X 冲刺，E / F 打开可露希尔商店，M / Tab 打开罗德岛战术地图；触屏使用屏幕按钮。</p>
      </div>
    </main>
  );
}
