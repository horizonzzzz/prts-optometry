import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { createM3Scene, type M3AbilityUnlockEvent, type M3Scene, type M3SceneSnapshot } from '../m3/createM3Scene';
import { createInput, KEY_ACTIONS, type InputAction } from '../m3/core/input';
import type { ShopItemId, ShopPurchaseResult } from '../m3/core/shop';
import { ABILITY_UNLOCKS, type StoryLine } from '../m3/core/story';
import { M3Minimap } from '../m3/ui/M3Minimap';
import { M3ShopModal } from '../m3/ui/M3ShopModal';
import { M3TouchJoystick } from '../m3/ui/M3TouchJoystick';
import {
  canRequestFullscreen,
  enterLandscapeFullscreen,
  exitLandscapeFullscreen,
  isCoarseTouchDevice,
  isDocumentFullscreen,
} from '../m3/ui/mobileFullscreen';
import { GYM_ZONES } from '../m3/world/gymWarehouse';
import { NORMAL_ROOM_COUNT, WORLD_ROOMS } from '../m3/world/worldMap';
import itemDeviceIcon from '../../assets/m3/item-device.png?inline';
import itemLmdIcon from '../../assets/m3/item-lmd.png?inline';
import itemOriginiteIcon from '../../assets/m3/item-originite.png?inline';
import itemSanityIcon from '../../assets/m3/item-sanity.png?inline';
import portraitClosure from '../../assets/m3/portrait-closure.png?inline';
import portraitDoctor from '../../assets/m3/portrait-doctor.png?inline';
import portraitElysium from '../../assets/m3/portrait-elysium.png?inline';
import portraitKaltsit from '../../assets/m3/portrait-kaltsit.png?inline';
import portraitMon3tr from '../../assets/m3/portrait-mon3tr.png?inline';
import portraitPriestess from '../../assets/m3/portrait-priestess.png?inline';
import portraitThorns from '../../assets/m3/portrait-thorns.png?inline';
import priestessStareImage from '../../assets/m3/priestess-stare.png?inline';
import recallImage from '../../assets/m3/recall-kaltsit.png?inline';
import '../styles/m3.scss';

const SPEAKER_CLASS: Record<StoryLine['speaker'], string> = {
  elysium: 'm3-comms--elysium',
  thorns: 'm3-comms--thorns',
  kaltsit: 'm3-comms--kaltsit',
  doctor: 'm3-comms--doctor',
  prts: 'm3-comms--prts',
  closure: 'm3-comms--closure',
  priestess: 'm3-comms--priestess',
  mon3tr: 'm3-comms--mon3tr',
};

const SPEAKER_PORTRAIT: Partial<Record<StoryLine['speaker'], string>> = {
  elysium: portraitElysium,
  thorns: portraitThorns,
  kaltsit: portraitKaltsit,
  doctor: portraitDoctor,
  closure: portraitClosure,
  priestess: portraitPriestess,
  mon3tr: portraitMon3tr,
};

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
  const location = useLocation();
  const gymMode = new URLSearchParams(location.search).get('gym') === '1';
  const host = useRef<HTMLDivElement>(null);
  const playArea = useRef<HTMLElement>(null);
  const retry = useRef<HTMLButtonElement>(null);
  const input = useRef(createInput());
  const scene = useRef<M3Scene | null>(null);
  const lastScareAt = useRef<number | undefined>(undefined);
  const lastBossRewardAt = useRef<number | undefined>(undefined);
  const lastQuickRespawnAt = useRef<number | undefined>(undefined);
  const lastAbilityUnlockAt = useRef<number | undefined>(undefined);
  const [snapshot, setSnapshot] = useState<M3SceneSnapshot | null>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState(false);
  const [mapExpanded, setMapExpanded] = useState(false);
  const [shopOpen, setShopOpen] = useState(false);
  const [bossRewardOpen, setBossRewardOpen] = useState(false);
  const [scareActive, setScareActive] = useState(false);
  const [quickRecallActive, setQuickRecallActive] = useState(false);
  const [abilityBanner, setAbilityBanner] = useState<M3AbilityUnlockEvent | null>(null);
  const [muted, setMuted] = useState(false);
  const [showTouchControls, setShowTouchControls] = useState(() => !isDesktopFinePointer());
  const run = snapshot?.run;
  const modalOpen = mapExpanded || shopOpen || bossRewardOpen;
  const activeStory = run?.status === 'playing' && !modalOpen ? snapshot?.activeStory : undefined;
  const dashReady = Boolean(snapshot?.dashReady);
  const windActive = Boolean(snapshot?.windActive);
  const gymWindEnabled = Boolean(snapshot?.gymWindEnabled);
  const nearClosure = Boolean(snapshot?.nearClosure);
  const nearVine = Boolean(snapshot?.nearVine);
  const active = ready && run?.status === 'playing' && !modalOpen;
  const [displayNotice, setDisplayNotice] = useState('');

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

  function toggleMute() {
    setMuted((prev) => {
      const next = !prev;
      scene.current?.setMuted?.(next);
      if (!next) scene.current?.unlockAudio?.();
      playArea.current?.focus({ preventScroll: true });
      return next;
    });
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
    setError(false);
    setMapExpanded(false);
    setShopOpen(false);
    setBossRewardOpen(false);
    void createM3Scene(
      host.current!,
      controls,
      (next) => {
        if (!cancelled) setSnapshot(next);
      },
      gymMode ? { gymMode: true } : undefined,
    ).then((next) => {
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
    const orientation = window.matchMedia('(orientation: portrait)');
    const desktopPointer = window.matchMedia('(hover: hover) and (pointer: fine)');
    const handlePointerMedia = (event: MediaQueryListEvent) => {
      setShowTouchControls(!event.matches);
    };
    orientation.addEventListener('change', clear);
    desktopPointer.addEventListener('change', handlePointerMedia);
    window.addEventListener('keyup', releaseKey);
    window.addEventListener('blur', clear);
    return () => {
      cancelled = true;
      orientation.removeEventListener('change', clear);
      desktopPointer.removeEventListener('change', handlePointerMedia);
      window.removeEventListener('keyup', releaseKey);
      window.removeEventListener('blur', clear);
      controls.clear();
      mounted?.destroy();
      scene.current = null;
    };
  }, [gymMode]);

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

  // 能力获取高醒目战术提示横幅（4.4 秒自动消退，不阻塞操作）
  useEffect(() => {
    const unlock = snapshot?.abilityUnlock;
    if (!unlock || unlock.at === lastAbilityUnlockAt.current) return;
    lastAbilityUnlockAt.current = unlock.at;
    setAbilityBanner(unlock);
    const timer = window.setTimeout(() => setAbilityBanner(null), 4400);
    return () => window.clearTimeout(timer);
  }, [snapshot?.abilityUnlock]);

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
    lastAbilityUnlockAt.current = undefined;
    setScareActive(false);
    setAbilityBanner(null);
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
    ? run.visitedRooms.filter((id) => !WORLD_ROOMS[id].secret).length
    : 1;
  const activeAbilityDef = abilityBanner && run?.status === 'playing' && !modalOpen
    ? ABILITY_UNLOCKS[abilityBanner.id]
    : undefined;

  return (
    <main className="m3-page">
      <div className="m3-shell">
        <section ref={playArea} className="m3-play" tabIndex={0} aria-label="横版跳跃营救行动" aria-describedby="m3-instructions"
          onPointerDown={(event) => {
            if (event.pointerType === 'touch') setShowTouchControls(true);
            scene.current?.unlockAudio?.();
          }}
          onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) input.current.clear(); }}
          onKeyDown={(event) => {
            scene.current?.unlockAudio?.();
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
          <div className={`m3-viewport ${run?.zoneIndex === 2 ? 'm3-viewport--sunlit' : ''} ${run?.currentRoomId === 'prts_core' ? 'm3-viewport--core' : ''}`}>
            <div ref={host} className="m3-canvas" aria-hidden="true" />
            <nav className="m3-tools" aria-label="游戏选项">
              <Link to="/index" className="m3-tool" aria-label="返回游戏菜单">‹</Link>
              <button type="button" className="m3-tool" onClick={toggleFullscreen} aria-label="切换全屏">⛶</button>
              {!gymMode && (
                <button type="button" className="m3-tool m3-tool--map" onClick={toggleMap} aria-label="切换战术地图">M</button>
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
              <Link
                to={gymMode ? '/m3' : '/m3?gym=1'}
                className={`m3-tool m3-tool--gym ${gymMode ? 'm3-tool--gym-on' : ''}`}
                aria-label={gymMode ? '返回正式主线' : '进入实验大仓库'}
                title={gymMode ? '返回正式主线' : '进入实验大仓库'}
              >
                {gymMode ? '主' : 'G'}
              </Link>
              <details className="m3-help"><summary aria-label="操作说明">?</summary><p>← → / A D 移动 · 空格 / Z / ↑ 跳跃<br />S / ↓ 蹲下与下劈方向 · J / C 猫爪挥击（空中 ↓+攻击 下劈弹跳）<br />W / S / ↓ 攀爬藤蔓与缆网 · Shift / K / X 工程冲刺<br />E / F 与可露希尔交易 · M / Tab 战术地图 · 右侧 G 键进出实验大仓库</p></details>
            </nav>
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
            {!gymMode && ready && run?.status === 'playing' && (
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
            )}
            {snapshot?.chaseTimeLeftMs !== undefined && run?.status === 'playing' && (
              <div className="m3-chase-hud" role="status" aria-live="off">
                <span className="m3-chase-hud__tag">KAL&apos;TSIT CHASE</span>
                <strong>{(snapshot.chaseTimeLeftMs / 1000).toFixed(1)}s · 冲进右侧逃生艇！</strong>
              </div>
            )}
            {snapshot?.prtsBoss?.active && run?.status === 'playing' && (
              <div
                className={`m3-boss-hud m3-boss-hud--p${snapshot.prtsBoss.phase}`}
                role="status"
                aria-label={`PRTS 底层核心生命值 ${snapshot.prtsBoss.hp}/${snapshot.prtsBoss.maxHp}`}
              >
                <div className="m3-boss-hud__head">
                  <span className="m3-boss-hud__name">PRTS // 底层核心</span>
                  <span className="m3-boss-hud__phase">
                    {snapshot.prtsBoss.phase === 3
                      ? 'OVERWRITE · 乱序'
                      : snapshot.prtsBoss.phase === 2
                        ? 'PHASE 02 · 重构'
                        : 'PHASE 01 · 防卫'}
                  </span>
                  <span className="m3-boss-hud__hp">
                    {snapshot.prtsBoss.hp}/{snapshot.prtsBoss.maxHp}
                  </span>
                </div>
                <div className="m3-boss-hud__track">
                  <div
                    className="m3-boss-hud__fill"
                    style={{ width: `${Math.max(0, Math.min(100, (snapshot.prtsBoss.hp / snapshot.prtsBoss.maxHp) * 100))}%` }}
                  />
                  <i className="m3-boss-hud__tick m3-boss-hud__tick--1" aria-hidden="true" />
                  <i className="m3-boss-hud__tick m3-boss-hud__tick--2" aria-hidden="true" />
                </div>
              </div>
            )}
            {quickRecallActive && (
              <div className="m3-quick-recall" role="status" aria-live="polite">
                <img src={portraitKaltsit} alt="" aria-hidden="true" className="m3-quick-recall__portrait" />
                <span>凯尔希回收 #{run?.recallCount ?? 1} · 已拎回舱门入口</span>
              </div>
            )}
            <div className="m3-location" aria-hidden="true">
              <span className="m3-location__eyebrow">RHODES ISLAND // PRTS-M3</span>
              <strong>{run?.sectionTitle ?? 'MED-01 · 医务室逃脱廊'}</strong>
              <div className="m3-vitals">
                <span className={`m3-hp ${hp <= 1 ? 'm3-hp--low' : ''}`}>
                  <img src={itemSanityIcon} alt="" className="m3-vitals__icon" />
                  <span className="m3-hp__pips">
                    {Array.from({ length: maxHp }, (_, i) => (
                      <i key={i} className={`m3-hp__pip ${i < hp ? 'm3-hp__pip--on' : ''}`} />
                    ))}
                  </span>
                </span>
                {shield > 0 && (
                  <span className="m3-chip m3-chip--shield">
                    <img src={itemDeviceIcon} alt="" className="m3-vitals__icon" />
                    SHIELD ×{shield}
                  </span>
                )}
                <span className="m3-chip m3-chip--lmd">
                  <img src={itemLmdIcon} alt="" className="m3-vitals__icon" />
                  {run?.lmd ?? 100}
                </span>
                <span className="m3-chip m3-chip--originite">
                  <img src={itemOriginiteIcon} alt="" className="m3-vitals__icon" />
                  {run?.originiteCount ?? 0}/{run?.totalOriginite ?? 8}
                </span>
              </div>
              <div className="m3-location__meta">
                <span className="m3-chip">RECALL {String(run?.recallCount ?? 0).padStart(2, '0')}</span>
                {run?.hasDoubleJump && (
                  <span className={`m3-chip m3-chip--boost ${activeAbilityDef?.id === 'double_jump' ? 'm3-just-unlocked' : ''}`}>
                    二段跳 [Space]
                  </span>
                )}
                {run?.hasDash && (
                  <span className={`m3-chip m3-chip--dash ${dashReady ? 'm3-chip--ready' : ''} ${activeAbilityDef?.id === 'dash' ? 'm3-just-unlocked' : ''}`}>
                    冲刺 [Shift/K/X] · {dashReady ? '就绪' : '充能'}
                  </span>
                )}
                {run?.metThorns && (
                  <span className={`m3-chip m3-chip--destreza ${activeAbilityDef?.id === 'destreza' ? 'm3-just-unlocked' : ''}`}>
                    至高之术 · HP+1/无敌疾冲
                  </span>
                )}
                {run?.hasWindBoots && <span className="m3-chip m3-chip--boots">磁力猫爪靴</span>}
                {run?.hasClawAmp && <span className="m3-chip m3-chip--boots">晶爪+伤</span>}
                {run?.hasClawReach && <span className="m3-chip m3-chip--boots">延伸刃</span>}
                {run?.hasClawHaste && <span className="m3-chip m3-chip--boots">高频攻速</span>}
                {windActive && <span className="m3-chip m3-chip--wind">WIND // 逆风</span>}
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
            {activeAbilityDef && (
              <div
                key={abilityBanner!.at}
                className={`m3-ability-banner m3-ability-banner--${activeAbilityDef.accent}`}
                role="status"
                aria-live="assertive"
              >
                <div className="m3-ability-banner__sheen" aria-hidden="true" />
                {SPEAKER_PORTRAIT[activeAbilityDef.speaker] && (
                  <div className="m3-ability-banner__portrait-wrap" aria-hidden="true">
                    <img
                      src={SPEAKER_PORTRAIT[activeAbilityDef.speaker]}
                      alt=""
                      className="m3-ability-banner__portrait"
                    />
                  </div>
                )}
                <div className="m3-ability-banner__body">
                  <div className="m3-ability-banner__head">
                    <span className="m3-ability-banner__badge">{activeAbilityDef.badge}</span>
                    <span className="m3-ability-banner__code">{activeAbilityDef.code}</span>
                  </div>
                  <strong className="m3-ability-banner__title">{activeAbilityDef.title}</strong>
                  <p className="m3-ability-banner__effect">{activeAbilityDef.effect}</p>
                  <div className="m3-ability-banner__keys">
                    {activeAbilityDef.keys.map((keyText) => (
                      <span key={keyText} className="m3-ability-banner__key">{keyText}</span>
                    ))}
                  </div>
                </div>
                <span className="m3-ability-banner__bar" aria-hidden="true" />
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
            {showTouchControls && (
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
                    攻击 ⚔
                  </button>
                  {run?.hasDash && (
                    <button type="button" className={`m3-control m3-control--dash ${dashReady ? '' : 'm3-control--cooling'} ${activeAbilityDef?.id === 'dash' ? 'm3-just-unlocked' : ''}`}
                      disabled={!active} aria-label="冲刺"
                      onPointerDown={(event) => press(event, 'dash')} onPointerUp={(event) => release(event, 'dash')}
                      onPointerCancel={(event) => release(event, 'dash')} onLostPointerCapture={(event) => release(event, 'dash')}>
                      冲刺 ⚡
                    </button>
                  )}
                  <button type="button" className="m3-control m3-control--jump" disabled={!active} aria-label="跳跃"
                    onPointerDown={(event) => press(event, 'jump')} onPointerUp={(event) => release(event, 'jump')}
                    onPointerCancel={(event) => release(event, 'jump')} onLostPointerCapture={(event) => release(event, 'jump')}>
                    跳跃 ↑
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
            {(!ready || error) && <div className="m3-overlay" role="status"><div className="m3-overlay__panel"><p>{error ? '画面加载失败，请检查浏览器的 WebGL 支持。' : '小猫正在溜出医务室…'}</p></div></div>}
            {ready && run?.status === 'recalled' && <div className="m3-overlay">
              <div className="m3-overlay__panel">
                <span className="m3-eyebrow">PRTS // ASSET RECALLED</span>
                <img src={recallImage} className="m3-recall-image" loading="eager" alt="回收完成：凯尔希面无表情地拎起小猫 M3。" />
                <p className="m3-overlay__sub">
                  {hasCheckpoint
                    ? `已送回最近检查点 CP-0${run.checkpointIndex + 1} · 累计回收 ${run.recallCount} 次`
                    : `代管对象已收回医务室 · 累计回收 ${run.recallCount} 次`}
                </p>
                <div className="m3-overlay__actions">
                  <button ref={retry} type="button" className="m3-action" onClick={restart}>
                    {hasCheckpoint ? '从检查点继续' : '重新出发'}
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
              <div className="m3-overlay__panel">
                <span className="m3-eyebrow">OPERATION CLEAR // RHODES ISLAND</span>
                <h2>营救博士成功！</h2>
                <div className="m3-result">
                  <span>探索区域 <strong>{normalVisitedCount}/{NORMAL_ROOM_COUNT}</strong></span>
                  <span>至纯源石 <strong>{run.originiteCount}/{run.totalOriginite}</strong></span>
                  <span>结余龙门币 <strong>{run.lmd}</strong></span>
                  <span>回收次数 <strong>{run.recallCount}</strong></span>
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
          </div>
        </section>
        <p className="m3-instructions" id="m3-instructions">M3 营救行动。方向键 / A·D 移动，W / S / ↓ 攀爬与下劈方向，空格 / Z / ↑ 跳跃，J / C 猫爪攻击（空中 ↓+攻击 下劈弹跳），Shift / K / X 冲刺，E / F 打开可露希尔商店，M / Tab 打开罗德岛战术地图；触屏使用屏幕按钮。</p>
      </div>
    </main>
  );
}
