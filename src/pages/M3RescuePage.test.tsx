/* @vitest-environment jsdom */
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createM3Scene, type M3Scene, type M3SceneSnapshot } from '../m3/createM3Scene';
import { createRun, unlockClosureGear, unlockDoubleJump } from '../m3/core/progress';
import { buyShopItem } from '../m3/core/shop';
import type { GameInput } from '../m3/core/input';
import type { StoryLine } from '../m3/core/story';
import { computeJoystickState } from '../m3/ui/M3TouchJoystick';
import { detectInAppBrowser, enterLandscapeFullscreen } from '../m3/ui/mobileFullscreen';
import IndexPage from './IndexPage';
import M3RescuePage, { getClearRating } from './M3RescuePage';

vi.mock('../m3/createM3Scene', () => ({ createM3Scene: vi.fn() }));
(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const snap = (
  run = createRun(),
  activeStory?: StoryLine,
  extra?: Partial<Pick<
    M3SceneSnapshot,
    'dashReady' | 'windActive' | 'nearClosure' | 'nearVine' | 'prtsScareAt' | 'prtsBoss' | 'prtsBossRewardModalAt' | 'abilityUnlock'
  >>,
): M3SceneSnapshot => ({ run, activeStory, ...extra });
let root: Root | undefined;
let container: HTMLDivElement | undefined;
beforeEach(() => {
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    value: vi.fn(() => ({ addEventListener: vi.fn(), matches: false, removeEventListener: vi.fn() })),
  });
});
afterEach(async () => {
  await act(async () => root?.unmount());
  container?.remove();
  root = undefined;
  vi.resetAllMocks();
});

async function enterFromTitle(container: HTMLElement) {
  const start = container.querySelector<HTMLButtonElement>('.m3-title-hit--start');
  if (start) await act(async () => start.click());
}

it('clears held keyboard input on blur and retry, focuses retry, destroys on unmount', async () => {
  let input!: GameInput;
  let report!: Parameters<typeof createM3Scene>[2];
  const scene: M3Scene = {
    destroy: vi.fn(),
    startGame: vi.fn(),
    retry: vi.fn(() => report(snap({ ...createRun(), recallCount: 1 }))),
    restartFull: vi.fn(() => report(snap(createRun()))),
  };
  vi.mocked(createM3Scene).mockImplementation(async (_host, controls, onStatus) => {
    input = controls;
    report = onStatus;
    report(snap());
    return scene;
  });
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => root!.render(<MemoryRouter><M3RescuePage /></MemoryRouter>));
  await enterFromTitle(container);
  const area = container.querySelector<HTMLElement>('.m3-play')!;
  expect(container.querySelector('.terminal-header, .terminal-footer')).toBeNull();
  const fullscreen = container.querySelector<HTMLButtonElement>('[aria-label="切换全屏"]')!;
  const requestFullscreen = vi.fn().mockResolvedValue(undefined);
  Object.defineProperty(area, 'requestFullscreen', { configurable: true, value: requestFullscreen });
  await act(async () => fullscreen.click());
  expect(requestFullscreen).toHaveBeenCalledOnce();
  requestFullscreen.mockRejectedValueOnce(new Error('denied'));
  await act(async () => fullscreen.click());
  expect(container.textContent).toContain('未能进入全屏，可横屏继续游玩。');
  Object.defineProperty(area, 'requestFullscreen', { configurable: true, value: undefined });
  await act(async () => fullscreen.click());
  expect(container.textContent).toContain('当前浏览器不支持全屏，可横屏继续游玩。');
  const key = (code: string) => area.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true }));
  key('ArrowRight'); key('Space'); key('ShiftLeft');
  expect(input.sample()).toMatchObject({ right: true, jump: true, pressed: true, dash: true, dashPressed: true });
  window.dispatchEvent(new Event('blur'));
  expect(input.sample()).toMatchObject({ right: false, jump: false, dash: false });
  key('ArrowLeft');
  await act(async () => report(snap({ ...createRun(), status: 'recalled', recallCount: 1 })));
  const retry = container.querySelector<HTMLButtonElement>('.m3-action')!;
  expect(document.activeElement).toBe(retry);
  const recallImg = container.querySelector<HTMLImageElement>('.m3-recall-image');
  expect(recallImg?.tagName).toBe('IMG');
  expect(recallImg?.getAttribute('src')).toBeTruthy();
  expect(container.querySelector('svg.m3-recall-image')).toBeNull();
  expect(container.textContent).toContain('回到医务室起点 · 已失败 1 次');
  await act(async () => retry.click());
  expect(scene.retry).toHaveBeenCalledOnce();
  expect(input.sample()).toMatchObject({ left: false, pressed: false });
  expect(document.activeElement).toBe(area);
  await act(async () => root!.unmount());
  root = undefined;
  expect(scene.destroy).toHaveBeenCalledOnce();
});

it('destroys a scene that finishes loading after route unmount', async () => {
  let finish!: (scene: M3Scene) => void;
  let reportProgress!: (progress: number) => void;
  vi.mocked(createM3Scene).mockImplementation((_host, _controls, _onStatus, options) => new Promise((resolve) => {
    reportProgress = options?.onLoadProgress ?? (() => {});
    finish = resolve;
  }));
  container = document.createElement('div');
  root = createRoot(container);
  await act(async () => root!.render(<MemoryRouter><M3RescuePage /></MemoryRouter>));
  expect(container.textContent).toContain('Mon3tr正在溜出医务室…');
  const bar = container.querySelector<HTMLElement>('[role="progressbar"]');
  expect(bar).not.toBeNull();
  await act(async () => reportProgress(0.5));
  expect(Number(bar!.getAttribute('aria-valuenow'))).toBeGreaterThanOrEqual(69);
  await act(async () => root!.unmount());
  root = undefined;
  const scene = { retry: vi.fn(), destroy: vi.fn() };
  await act(async () => finish(scene));
  expect(scene.destroy).toHaveBeenCalledOnce();
});

it('shows tactical HUD, minimap, Closure shop, vine controls, Priestess scare, checkpoint retry and clear summary', async () => {
  let report!: (next: M3SceneSnapshot) => void;
  let currentRun = createRun();
  const scene: M3Scene = {
    retry: vi.fn(),
    restartFull: vi.fn(),
    setPaused: vi.fn(),
    unlockAudio: vi.fn(),
    setMuted: vi.fn(),
    buyItem: vi.fn((itemId) => {
      const res = buyShopItem(currentRun, itemId);
      currentRun = res.run;
      report(snap(currentRun, undefined, { nearClosure: true }));
      return res;
    }),
    destroy: vi.fn(),
  };
  vi.mocked(createM3Scene).mockImplementation(async (_host, _controls, onStatus) => {
    report = onStatus;
    report(snap(currentRun));
    return scene;
  });
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => root!.render(<MemoryRouter><M3RescuePage /></MemoryRouter>));
  await enterFromTitle(container);
  expect(container.querySelector('.m3-location, .m3-comms, .m3-ability-banner, .m3-minimap svg')).toBeNull();
  const status = container.querySelector('.m3-status-text')!;
  expect(status.textContent).toContain('MED-01 · 医务室逃脱廊');
  expect(status.textContent).toContain('生命 3/3');
  expect(status.textContent).toContain('龙门币 100');
  expect(status.textContent).not.toContain('二段跳');
  expect(container.querySelector('.m3-control--dash')).toBeNull();
  expect(container.querySelector('.m3-minimap')?.textContent).toContain('1/12');

  // 点击或按 M 展开罗德岛战术大地图并暂停场景，同时隐藏浮动小地图且未解锁能力不剧透获取来源
  const minimapBtn = container.querySelector<HTMLButtonElement>('.m3-minimap')!;
  await act(async () => minimapBtn.click());
  expect(container.querySelector('.m3-minimap')).toBeNull();
  expect(container.querySelector('.m3-map-modal')).not.toBeNull();
  expect(document.activeElement?.textContent).toBe('关闭 (M)');
  expect(container.querySelector('.m3-map-canvas-wrap')).not.toBeNull();
  expect(container.querySelector('.m3-map-modal')?.textContent).not.toMatch(/寻极境|寻可露希尔|需冲刺/);
  expect(scene.setPaused).toHaveBeenLastCalledWith(true, 'map');
  const area = container.querySelector<HTMLElement>('.m3-play')!;
  await act(async () => {
    area.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyM', bubbles: true }));
  });
  expect(container.querySelector('.m3-map-modal')).toBeNull();
  expect(container.querySelector('.m3-minimap')).not.toBeNull();
  expect(scene.setPaused).toHaveBeenLastCalledWith(false, 'map');

  // 静音按钮切换音频状态且不推进游戏流程
  const muteBtn = container.querySelector<HTMLButtonElement>('.m3-tool--audio')!;
  expect(muteBtn.getAttribute('aria-pressed')).toBe('false');
  await act(async () => muteBtn.click());
  expect(muteBtn.getAttribute('aria-pressed')).toBe('true');
  expect(scene.setMuted).toHaveBeenLastCalledWith(true);
  await act(async () => muteBtn.click());
  expect(muteBtn.getAttribute('aria-pressed')).toBe('false');
  expect(scene.setMuted).toHaveBeenLastCalledWith(false);
  expect(scene.unlockAudio).toHaveBeenCalled();

  // 靠近可露希尔时显示商店按钮，支持点击与 E 键打开并购买道具；靠近藤蔓时摇杆点亮上爬提示
  currentRun = { ...unlockClosureGear(unlockDoubleJump(createRun())), lmd: 500 };
  await act(async () => report(snap(currentRun, undefined, { nearClosure: true, nearVine: true })));
  expect(container.querySelector('.m3-joystick--vine')).not.toBeNull();
  const shopBtn = container.querySelector<HTMLButtonElement>('.m3-shop-trigger')!;
  expect(shopBtn.textContent).toContain('可露希尔商店');
  await act(async () => shopBtn.click());
  expect(container.querySelector('.m3-shop-modal')).not.toBeNull();
  expect(container.querySelector('.m3-shop-modal__mon3tr')).not.toBeNull();
  expect(container.querySelector('img.m3-shop-modal__mon3tr-portrait')).not.toBeNull();
  expect(scene.setPaused).toHaveBeenLastCalledWith(true, 'shop');
  const buyButtons = container.querySelectorAll<HTMLButtonElement>('.m3-shop-card__btn--ready');
  expect(buyButtons.length).toBeGreaterThan(0);
  await act(async () => buyButtons[0].click());
  expect(scene.buyItem).toHaveBeenCalledOnce();
  expect(container.querySelector('.m3-shop-modal__mon3tr')?.textContent).toContain('凯尔希');
  await act(async () => {
    area.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyE', bubbles: true }));
  });
  expect(container.querySelector('.m3-shop-modal')).toBeNull();
  expect(scene.setPaused).toHaveBeenLastCalledWith(false, 'shop');

  // 触发 PRTS 核心隐藏房普瑞赛斯微恐闪现
  await act(async () => report(snap(
    { ...currentRun, currentRoomId: 'prts_core', discoveredPrtsCore: true },
    {
      id: 'prts-core-scare-1',
      speaker: 'priestess',
      speakerName: '普瑞赛斯',
      speakerCode: 'PRIESTESS',
      text: '……小东西，别乱碰我的终端。',
      durationMs: 2600,
    },
    { prtsScareAt: 12345 },
  )));
  expect(container.querySelector('.m3-priestess-scare')).not.toBeNull();
  expect(container.querySelector('.m3-story-text')?.textContent).toContain('普瑞赛斯');

  // PRTS 隐藏核心高难 Boss 血条与击败后的「无奖励」弹窗
  await act(async () => report(snap(
    { ...currentRun, currentRoomId: 'prts_core', discoveredPrtsCore: true },
    undefined,
    { prtsBoss: { active: true, hp: 24, maxHp: 36, phase: 2, mode: 'fighting' } },
  )));
  const bossHud = container.querySelector('.m3-boss-text')!;
  expect(bossHud).not.toBeNull();
  expect(bossHud.textContent).toContain('PRTS // 底层核心');
  expect(bossHud.textContent).toContain('24/36');

  await act(async () => report(snap(
    { ...currentRun, currentRoomId: 'prts_core', discoveredPrtsCore: true, defeatedPrtsBoss: true },
    undefined,
    { prtsBossRewardModalAt: 54321 },
  )));
  const rewardModal = container.querySelector('.m3-boss-reward-modal')!;
  expect(rewardModal).not.toBeNull();
  expect(rewardModal.textContent).toContain('恭喜打败了PRTS，但是没有奖励');
  expect(scene.setPaused).toHaveBeenLastCalledWith(true, 'map');
  await act(async () => rewardModal.querySelector<HTMLButtonElement>('button')!.click());
  expect(container.querySelector('.m3-boss-reward-modal')).toBeNull();
  expect(scene.setPaused).toHaveBeenLastCalledWith(false);

  const geared = unlockClosureGear(unlockDoubleJump(createRun()));
  await act(async () => report(snap(
    {
      ...geared,
      zoneIndex: 2,
      sectionTitle: 'UPPERDECK-08 · 露天阳光甲板',
      checkpointIndex: 1,
      originiteCount: 4,
      visitedRooms: ['med_corridor', 'central_hub', 'signal_shaft', 'greenhouse', 'training_room', 'sunlit_west'],
      visitedGreenhouse: true,
      visitedTraining: true,
    },
    {
      id: 'closure-gift-1',
      speaker: 'closure',
      speakerName: '可露希尔',
      speakerCode: 'CLOSURE',
      text: '冲刺推进器送你啦！顺便来采购部逛逛~',
      durationMs: 2800,
    },
    { dashReady: true, windActive: true, abilityUnlock: { id: 'dash', at: 99999 } },
  )));
  expect(container.querySelector('.m3-viewport--sunlit')).not.toBeNull();
  const gearedStatus = container.querySelector('.m3-status-text')!;
  for (const label of ['二段跳', '护盾 ×1', '4/8', '冲刺就绪', '逆风']) expect(gearedStatus.textContent).toContain(label);
  expect(container.querySelector('.m3-control--dash')?.className).toContain('m3-just-unlocked');
  expect(container.querySelector('.m3-control--dash')).not.toBeNull();
  expect(container.querySelector('.m3-minimap')?.textContent).toContain('6/12');

  const abilityBanner = container.querySelector('.m3-ability-text')!;
  expect(abilityBanner).not.toBeNull();
  expect(abilityBanner.textContent).toContain('工程冲刺');
  expect(abilityBanner.textContent).toContain('Shift / K / X');

  const comms = container.querySelector('.m3-story-text')!;
  expect(comms.textContent).toContain('CLOSURE // 可露希尔');

  // 画布中的通讯同步到读屏区域
  await act(async () => report(snap(
    geared,
    {
      id: 'mon3tr-hurt-1',
      speaker: 'mon3tr',
      speakerName: 'Mon3tr',
      speakerCode: 'MON3TR',
      text: '嗷！好痛……我的晶簇差点磕掉一块！',
      durationMs: 2200,
    },
  )));
  const mon3trComms = container.querySelector('.m3-story-text')!;
  expect(mon3trComms.textContent).toContain('MON3TR // Mon3tr');

  // Checkpoint recall offers both checkpoint continue and full restart
  await act(async () => report(snap({ ...geared, status: 'recalled', recallCount: 2, checkpointIndex: 1 })));
  expect(container.textContent).toContain('回到最近检查点 CP-02 · 已失败 2 次');
  const buttons = container.querySelectorAll<HTMLButtonElement>('.m3-overlay__actions button');
  expect(buttons).toHaveLength(2);
  await act(async () => buttons[1].click());
  expect(scene.restartFull).toHaveBeenCalledOnce();

  await act(async () => report(snap({
    ...geared,
    status: 'complete',
    recallCount: 4,
    rescuedElysium: true,
    metThorns: true,
    metClosure: true,
    visitedGreenhouse: true,
    visitedTraining: true,
    discoveredPrtsCore: true,
    hitFakeGoal: true,
    originiteCount: 8,
    visitedRooms: [
      'med_corridor', 'central_hub', 'greenhouse', 'signal_shaft', 'lower_cargo',
      'closure_workshop', 'reactor_conduit', 'command_deck', 'training_room', 'pipeway',
      'sunlit_west', 'sunlit_bow', 'prts_core',
    ],
  })));
  expect(container.querySelector('.m3-story-text')).toBeNull();
  const overlay = container.querySelector('.m3-overlay')!;
  expect(overlay.textContent).toContain('OPERATION CLEAR // RHODES ISLAND');
  expect(overlay.textContent).toContain('营救博士成功！');
  expect(overlay.textContent).toContain('12/12');
  expect(overlay.textContent).toContain('8/8');
  expect(overlay.textContent).toContain('A');
  expect(overlay.textContent).toContain('PRTS 核心 // 已被注视');
  expect(overlay.querySelectorAll('.m3-badge--on')).toHaveLength(5);
  expect(overlay.querySelector('.m3-badge--prank')?.textContent).toContain('已中计');
  const qrImages = overlay.querySelectorAll<HTMLImageElement>('.m3-clear-qr__img');
  expect(qrImages).toHaveLength(2);
  expect(qrImages[0].alt).toBe('QQ 二维码');
  expect(qrImages[1].alt).toBe('森空岛二维码');
  expect(overlay.textContent).toContain('QQ');
  expect(overlay.textContent).toContain('森空岛');
  expect(overlay.querySelector('.m3-action')?.textContent).toBe('再次潜入');
});

it('maps recall counts to clear ratings', () => {
  expect([0, 2, 3, 6, 7, 12, 13].map(getClearRating)).toEqual(['S', 'S', 'A', 'A', 'B', 'B', 'C']);
});

it('renders virtual joystick + attack controls and supports ?gym=1 quick bar', async () => {
  const scene: M3Scene = {
    retry: vi.fn(),
    destroy: vi.fn(),
    gymToggleDoubleJump: vi.fn(),
    gymToggleDash: vi.fn(),
    gymToggleWind: vi.fn(),
    gymTeleport: vi.fn(),
    gymResetTargets: vi.fn(),
  };
  vi.mocked(createM3Scene).mockImplementation(async (_host, _controls, onStatus, options) => {
    expect(options).toMatchObject({ gymMode: true });
    onStatus({
      run: { ...createRun(), hasDoubleJump: true, hasDash: true, sectionTitle: 'GYM-00 · 罗德岛实验大仓库' },
      gymMode: true,
      gymWindEnabled: false,
      dashReady: true,
    });
    return scene;
  });
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => root!.render(
    <MemoryRouter initialEntries={['/m3?gym=1']}>
      <M3RescuePage />
    </MemoryRouter>,
  ));

  expect(container.querySelector('[aria-label="移动摇杆"]')).not.toBeNull();
  expect(container.querySelector('[aria-label="猫爪攻击"]')).not.toBeNull();
  expect(container.querySelector('.m3-controls--tri')).not.toBeNull();
  expect(container.querySelector('.m3-minimap')).toBeNull();
  const gymBar = container.querySelector('.m3-gym-bar')!;
  expect(gymBar).not.toBeNull();
  const buttons = [...gymBar.querySelectorAll('button')];
  await act(async () => buttons.find((b) => b.textContent?.includes('二段跳'))?.click());
  await act(async () => buttons.find((b) => b.textContent?.includes('冲刺'))?.click());
  await act(async () => buttons.find((b) => b.textContent?.includes('逆风'))?.click());
  await act(async () => buttons.find((b) => b.textContent?.includes('重置'))?.click());
  await act(async () => buttons.find((b) => b.textContent === 'C1')?.click());
  expect(scene.gymToggleDoubleJump).toHaveBeenCalledOnce();
  expect(scene.gymToggleDash).toHaveBeenCalledOnce();
  expect(scene.gymToggleWind).toHaveBeenCalledOnce();
  expect(scene.gymResetTargets).toHaveBeenCalledOnce();
  expect(scene.gymTeleport).toHaveBeenCalledWith('C1');
});

it('maps virtual joystick vectors cleanly across deadzone, horizontal run, diagonal pogo down and vine climb up', () => {
  expect(computeJoystickState(3, 2, 40).directions).toEqual({ left: false, right: false, up: false, down: false });
  // 纯右拉微偏下不误触蹲下/下劈
  expect(computeJoystickState(36, 12, 40).directions).toEqual({ left: false, right: true, up: false, down: false });
  // 明显斜下拉同时触发左移与下劈方向
  expect(computeJoystickState(-24, 30, 40).directions).toEqual({ left: true, right: false, up: false, down: true });
  // 明显上推触发藤蔓攀爬方向
  expect(computeJoystickState(0, -34, 40).directions).toEqual({ left: false, right: false, up: true, down: false });
  // 位移被限制在 maxRadius 内
  const clamped = computeJoystickState(80, 0, 40);
  expect(clamped.knobX).toBeCloseTo(40);
  expect(clamped.knobY).toBeCloseTo(0);
});

it('hides on-screen touch controls on desktop fine-pointer devices until touch input occurs', async () => {
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    value: vi.fn((query: string) => ({
      matches: query === '(hover: hover) and (pointer: fine)',
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  });
  const scene: M3Scene = { retry: vi.fn(), destroy: vi.fn() };
  vi.mocked(createM3Scene).mockImplementation(async (_host, _controls, onStatus) => {
    onStatus(snap(unlockClosureGear(createRun()), undefined, { nearVine: true }));
    return scene;
  });

  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => root!.render(<MemoryRouter><M3RescuePage /></MemoryRouter>));
  await enterFromTitle(container);

  expect(container.querySelector('.m3-controls--move')).toBeNull();
  expect(container.querySelector('.m3-controls--jump')).toBeNull();

  // 若在支持触屏的二合一设备上用手指点击画面，则重新唤出触控摇杆与动作键
  const area = container.querySelector<HTMLElement>('.m3-play')!;
  const touchDown = new Event('pointerdown', { bubbles: true });
  Object.defineProperty(touchDown, 'pointerType', { value: 'touch' });
  await act(async () => { area.dispatchEvent(touchDown); });

  expect(container.querySelector('.m3-controls--move')).not.toBeNull();
  expect(container.querySelector('.m3-controls--jump')).not.toBeNull();
  expect(container.querySelector('.m3-joystick--vine')).not.toBeNull();
});

it('auto-requests landscape fullscreen from IndexPage on coarse touch devices and degrades silently on iOS', async () => {
  const docEl = document.documentElement;
  const origReq = docEl.requestFullscreen;
  const origOrientation = screen.orientation;
  const origExit = document.exitFullscreen;
  const origFsEl = Object.getOwnPropertyDescriptor(document, 'fullscreenElement');

  const requestFullscreen = vi.fn().mockResolvedValue(undefined);
  const lock = vi.fn().mockResolvedValue(undefined);
  const unlock = vi.fn();
  const exitFullscreen = vi.fn().mockResolvedValue(undefined);

  try {
    Object.defineProperty(docEl, 'requestFullscreen', { configurable: true, value: requestFullscreen });
    Object.defineProperty(screen, 'orientation', { configurable: true, value: { lock, unlock } });
    Object.defineProperty(document, 'exitFullscreen', { configurable: true, value: exitFullscreen });

    // 1. 手机触屏（Android 能力完整）：从 IndexPage 点击 M3 入口自动触发全屏 + 锁横屏
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      value: vi.fn((query: string) => ({
        matches: query === '(pointer: coarse)',
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    });
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () => root!.render(<MemoryRouter><IndexPage /></MemoryRouter>));
    const m3Link = container.querySelector<HTMLAnchorElement>('.terminal-module--m3')!;
    expect(m3Link.textContent).toContain('拯救大兵博士');
    await act(async () => { m3Link.click(); });
    expect(requestFullscreen).toHaveBeenCalledOnce();
    expect(lock).toHaveBeenCalledWith('landscape');

    // 2. PC 端点击不触发自动全屏
    requestFullscreen.mockClear();
    lock.mockClear();
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      value: vi.fn((query: string) => ({
        matches: query === '(hover: hover) and (pointer: fine)',
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    });
    await act(async () => { m3Link.click(); });
    expect(requestFullscreen).not.toHaveBeenCalled();
    expect(lock).not.toHaveBeenCalled();

    // 3. iOS 不支持全屏与锁屏方向：静默降级且不展示一键全屏横屏按钮
    Object.defineProperty(docEl, 'requestFullscreen', { configurable: true, value: undefined });
    Object.defineProperty(screen, 'orientation', { configurable: true, value: undefined });
    const res = await enterLandscapeFullscreen();
    expect(res).toEqual({ fullscreen: false, locked: false });

    const scene: M3Scene = { retry: vi.fn(), destroy: vi.fn() };
    vi.mocked(createM3Scene).mockImplementation(async (_host, _controls, onStatus) => {
      onStatus(snap());
      return scene;
    });
    await act(async () => root!.render(<MemoryRouter><M3RescuePage /></MemoryRouter>));
    expect(container.querySelector('.m3-rotate__btn')).toBeNull();

    // 4. 支持全屏的 Android 设备在竖屏遮罩提供一键全屏横屏按钮，卸载离开时自动解锁并退出全屏
    Object.defineProperty(docEl, 'requestFullscreen', { configurable: true, value: requestFullscreen });
    Object.defineProperty(screen, 'orientation', { configurable: true, value: { lock, unlock } });
    Object.defineProperty(document, 'fullscreenElement', { configurable: true, value: docEl });
    await act(async () => root!.render(<MemoryRouter><M3RescuePage /></MemoryRouter>));
    expect(container.querySelector('.m3-rotate__btn')).not.toBeNull();

    await act(async () => root!.unmount());
    root = undefined;
    expect(unlock).toHaveBeenCalledOnce();
    expect(exitFullscreen).toHaveBeenCalledOnce();
  } finally {
    Object.defineProperty(docEl, 'requestFullscreen', { configurable: true, value: origReq });
    Object.defineProperty(screen, 'orientation', { configurable: true, value: origOrientation });
    Object.defineProperty(document, 'exitFullscreen', { configurable: true, value: origExit });
    if (origFsEl) Object.defineProperty(document, 'fullscreenElement', origFsEl);
    else delete (document as { fullscreenElement?: Element | null }).fullscreenElement;
  }
});

it('shows title screen actions (start, settings, back) and persists audio/touch settings', async () => {
  window.localStorage.clear();
  const scene: M3Scene = {
    retry: vi.fn(),
    startGame: vi.fn(),
    setTitleModalOpen: vi.fn(),
    unlockAudio: vi.fn(),
    setMuted: vi.fn(),
    setBgmVolume: vi.fn(),
    setSfxVolume: vi.fn(),
    destroy: vi.fn(),
  };
  vi.mocked(createM3Scene).mockImplementation(async (_host, _controls, onStatus, options) => {
    expect(options?.showTitle).toBe(true);
    onStatus(snap());
    return scene;
  });

  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => root!.render(<MemoryRouter><M3RescuePage /></MemoryRouter>));

  expect(container.querySelector('.m3-title-hit--start')?.textContent).toBe('开始游戏');
  expect(container.querySelector('.m3-title-hit--settings')?.textContent).toBe('设置');
  expect(container.querySelector('.m3-title-hit--back')?.getAttribute('href')).toBe('/index');
  expect(container.querySelector('.m3-tools')).toBeNull();
  expect(container.querySelector('.m3-controls--move')).toBeNull();

  // 打开设置弹窗并调整音量与触控显示
  await act(async () => container!.querySelector<HTMLButtonElement>('.m3-title-hit--settings')!.click());
  expect(container.querySelector('.m3-settings-modal')).not.toBeNull();
  expect(scene.setTitleModalOpen).toHaveBeenLastCalledWith(true);

  const bgmSlider = container.querySelector<HTMLInputElement>('[aria-label="背景音乐音量"]')!;
  await act(async () => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
    setter.call(bgmSlider, '40');
    bgmSlider.dispatchEvent(new Event('input', { bubbles: true }));
    bgmSlider.dispatchEvent(new Event('change', { bubbles: true }));
  });
  expect(scene.setBgmVolume).toHaveBeenLastCalledWith(0.4);

  const muteBtn = container.querySelector<HTMLButtonElement>('.m3-setting-toggle')!;
  await act(async () => muteBtn.click());
  expect(scene.setMuted).toHaveBeenLastCalledWith(true);

  const alwaysTouchBtn = [...container.querySelectorAll<HTMLButtonElement>('.m3-setting-seg__btn')]
    .find((b) => b.textContent === '始终显示')!;
  await act(async () => alwaysTouchBtn.click());

  await act(async () => container!.querySelector<HTMLButtonElement>('.m3-settings-close')!.click());
  expect(container.querySelector('.m3-settings-modal')).toBeNull();
  expect(scene.setTitleModalOpen).toHaveBeenLastCalledWith(false);

  // 点击开始游戏进入实机画面，且「始终显示」触控按键已生效、无 G 调试按钮、左上角返回回到标题页
  await act(async () => container!.querySelector<HTMLButtonElement>('.m3-title-hit--start')!.click());
  expect(scene.startGame).toHaveBeenCalledOnce();
  expect(scene.unlockAudio).toHaveBeenCalled();
  expect(container.querySelector('.m3-title-hits')).toBeNull();
  expect(container.querySelector('.m3-tools')).not.toBeNull();
  expect(container.querySelector('.m3-tool--gym')).toBeNull();
  expect(container.querySelector('.m3-controls--move')).not.toBeNull();
  expect(window.localStorage.getItem('prts-m3-settings-v1')).toContain('"bgmVolume":0.4');

  // 有检查点存档时返回标题画面应显示「继续游戏」并支持从存档点继续
  scene.returnToTitle = vi.fn();
  scene.continueGame = vi.fn(() => true);
  window.localStorage.setItem('prts-m3-save-v1', JSON.stringify({
    version: 1,
    run: {
      ...createRun(),
      checkpointIndex: 1,
      checkpointRoomId: 'lower_cargo',
      checkpointPos: { x: 120, y: 340 },
    },
    activatedCheckpoints: ['lower_cargo:0'],
    unlockedCheckpointRooms: ['lower_cargo'],
    collectedSanity: [],
    collectedShield: [],
    savedAt: Date.now(),
  }));
  const backBtn = container.querySelector<HTMLButtonElement>('[aria-label="返回标题画面"]')!;
  await act(async () => backBtn.click());
  expect(scene.returnToTitle).toHaveBeenCalledOnce();
  const continueBtn = container.querySelector<HTMLButtonElement>('.m3-title-hit--continue')!;
  expect(continueBtn.textContent).toBe('继续游戏');
  await act(async () => continueBtn.click());
  expect(scene.continueGame).toHaveBeenCalledOnce();
  expect(container.querySelector('.m3-title-hits')).toBeNull();
});

it('detects common in-app WebViews without flagging standalone browsers', () => {
  expect(detectInAppBrowser('Mozilla/5.0 MicroMessenger/8.0.49 NetType/WIFI')).toEqual({
    isInApp: true,
    appName: '微信',
  });
  expect(detectInAppBrowser('Mozilla/5.0 wxwork/4.1.0 MicroMessenger/7.0')).toEqual({
    isInApp: true,
    appName: '企业微信',
  });
  expect(detectInAppBrowser('Mozilla/5.0 V1_AND_SQ_9.0.0 QQ/9.0.0.1')).toEqual({
    isInApp: true,
    appName: 'QQ',
  });
  expect(detectInAppBrowser('Mozilla/5.0 Mobile MQQBrowser/14.0 Chrome/109 Safari/537.36')).toEqual({
    isInApp: false,
    appName: '',
  });
  expect(detectInAppBrowser('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Safari/604.1')).toEqual({
    isInApp: false,
    appName: '',
  });
});

it('shows dismissible open-in-browser prompt inside WeChat WebView', async () => {
  const originalUa = navigator.userAgent;
  Object.defineProperty(navigator, 'userAgent', {
    configurable: true,
    value: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0) MicroMessenger/8.0.49',
  });
  vi.mocked(createM3Scene).mockResolvedValue({
    destroy: vi.fn(),
    retry: vi.fn(),
    startGame: vi.fn(),
  });
  try {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () => root!.render(<MemoryRouter><M3RescuePage /></MemoryRouter>));
    const tip = container.querySelector('.m3-inapp-tip');
    expect(tip).not.toBeNull();
    expect(tip?.textContent).toContain('微信');
    expect(tip?.textContent).toContain('在浏览器中打开');
    await act(async () => tip!.querySelector<HTMLButtonElement>('.m3-inapp-tip__btn')!.click());
    expect(container.querySelector('.m3-inapp-tip')).toBeNull();
  } finally {
    Object.defineProperty(navigator, 'userAgent', { configurable: true, value: originalUa });
  }
});
