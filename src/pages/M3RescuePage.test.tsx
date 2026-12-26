/* @vitest-environment jsdom */
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createM3Scene, type M3Scene, type M3SceneSnapshot } from '../m3/createM3Scene';
import { createRun, unlockDoubleJump } from '../m3/core/progress';
import type { GameInput } from '../m3/core/input';
import type { StoryLine } from '../m3/core/story';
import M3RescuePage, { getClearRating } from './M3RescuePage';

vi.mock('../m3/createM3Scene', () => ({ createM3Scene: vi.fn() }));
(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const snap = (run = createRun(), activeStory?: StoryLine): M3SceneSnapshot => ({ run, activeStory });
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

it('clears held keyboard input on blur and retry, focuses retry, destroys on unmount', async () => {
  let input!: GameInput;
  let report!: Parameters<typeof createM3Scene>[2];
  const scene: M3Scene = { destroy: vi.fn(), retry: vi.fn(() => report(snap({ ...createRun(), recallCount: 1 }))) };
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
  key('ArrowRight'); key('Space');
  expect(input.sample()).toMatchObject({ right: true, jump: true, pressed: true });
  window.dispatchEvent(new Event('blur'));
  expect(input.sample()).toMatchObject({ right: false, jump: false });
  key('ArrowLeft');
  await act(async () => report(snap({ ...createRun(), status: 'recalled', recallCount: 1 })));
  const retry = container.querySelector<HTMLButtonElement>('.m3-action')!;
  expect(document.activeElement).toBe(retry);
  expect(container.querySelector('.m3-recall-image')?.tagName).toBe('IMG');
  expect(container.querySelector('svg.m3-recall-image')).toBeNull();
  expect(container.textContent).toContain('代管对象已收回医务室 · 累计回收 1 次');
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
  vi.mocked(createM3Scene).mockImplementation(() => new Promise((resolve) => { finish = resolve; }));
  container = document.createElement('div');
  root = createRoot(container);
  await act(async () => root!.render(<MemoryRouter><M3RescuePage /></MemoryRouter>));
  await act(async () => root!.unmount());
  root = undefined;
  const scene = { retry: vi.fn(), destroy: vi.fn() };
  await act(async () => finish(scene));
  expect(scene.destroy).toHaveBeenCalledOnce();
});

it('shows tactical HUD, story comms, double jump badge and clear summary', async () => {
  let report!: (next: M3SceneSnapshot) => void;
  vi.mocked(createM3Scene).mockImplementation(async (_host, _controls, onStatus) => {
    report = onStatus;
    report(snap());
    return { retry: vi.fn(), destroy: vi.fn() };
  });
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => root!.render(<MemoryRouter><M3RescuePage /></MemoryRouter>));
  expect(container.querySelector('.m3-location')?.textContent).toContain('RHODES ISLAND // PRTS-M3');
  expect(container.querySelector('.m3-location')?.textContent).toContain('DECK-01 · 外廊甲板');
  expect(container.textContent).toContain('RECALL 00');
  expect(container.querySelector('.m3-chip--boost')).toBeNull();
  await act(async () => report(snap(unlockDoubleJump(createRun()), {
    id: 'elysium-rescue-1',
    speaker: 'elysium',
    speakerName: '极境',
    speakerCode: 'ELYSIUM',
    text: '抓稳了！二段跳，拿去用！',
    durationMs: 3600,
  })));
  expect(container.querySelector('.m3-chip--boost')?.textContent).toContain('SIGNAL BOOST // 二段跳已上线');
  const comms = container.querySelector('.m3-comms')!;
  expect(comms.className).toContain('m3-comms--elysium');
  expect(comms.querySelector('img.m3-comms__portrait')).not.toBeNull();
  expect(comms.textContent).toContain('ELYSIUM // 极境');
  expect(comms.textContent).toContain('抓稳了！二段跳，拿去用！');
  await act(async () => report(snap({
    ...createRun(),
    status: 'complete',
    recallCount: 4,
    rescuedElysium: true,
    metThorns: true,
  })));
  expect(container.querySelector('.m3-comms')).toBeNull();
  const overlay = container.querySelector('.m3-overlay')!;
  expect(overlay.textContent).toContain('OPERATION CLEAR // RHODES ISLAND');
  expect(overlay.textContent).toContain('营救博士成功！');
  expect(overlay.textContent).toContain('A');
  expect(overlay.querySelectorAll('.m3-badge--on')).toHaveLength(2);
  expect(overlay.querySelector('.m3-action')?.textContent).toBe('再次潜入');
});

it('maps recall counts to clear ratings', () => {
  expect([0, 2, 3, 6, 7, 12, 13].map(getClearRating)).toEqual(['S', 'S', 'A', 'A', 'B', 'B', 'C']);
});
