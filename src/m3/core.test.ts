import { describe, expect, it } from 'vitest';
import { createCatAnimState, updateCatAnim } from './core/animation';
import { createInput, type InputFrame } from './core/input';
import { createFixedLoop } from './core/loop';
import { createMovement, decideMovement } from './core/movement';
import { createRun, finishStep, markThornsMet, retryRun, setSectionTitle, unlockDoubleJump } from './core/progress';
import { RULES } from './core/rules';
import { createStoryFeed, getActiveStoryLine, STORY_TRIGGERS, triggerStory, type StoryTriggerKey } from './core/story';
import { DECK_LEVEL, DECK_ROWS, DECK_SECTIONS } from './world/deckLevel';
import { parseLevel } from './world/level';
import { SANDBOX, SANDBOX_ROWS } from './world/sandbox';

const idle: InputFrame = { left: false, right: false, jump: false, pressed: false, released: false };
const jump = { ...idle, jump: true, pressed: true };

function trajectory(heldFrames: number) {
  let movement = createMovement();
  let y = 0;
  let vy = 0;
  const positions: number[] = [];
  for (let frame = 0; frame < 60; frame += 1) {
    const result = decideMovement(movement, { ...idle, jump: frame < heldFrames, pressed: frame === 0, released: frame === heldFrames }, frame === 0, vy);
    movement = result.state;
    vy = Math.min(result.vy + RULES.gravity * 60, RULES.maxFall * 60);
    y += vy / 60;
    positions.push(y);
  }
  return positions;
}

describe('M3 fixed-step movement', () => {
  it('has instant horizontal movement and cancellation', () => {
    expect(decideMovement(createMovement(), { ...idle, right: true }, true, 0).vx).toBe(210);
    expect(decideMovement(createMovement(), { ...idle, left: true, right: true }, true, 0).vx).toBe(0);
    expect(decideMovement(createMovement(), idle, true, 0).vx).toBe(0);
  });
  it('simulates hold, release, apex and descent using discrete integration', () => {
    const short = trajectory(1);
    const long = trajectory(20);
    long.slice(0, 4).forEach((y, i) => expect(y).toBeCloseTo(-8.4 * (i + 1)));
    expect(Math.min(...long)).toBeCloseTo(-88.2);
    expect(Math.min(...short)).toBeCloseTo(-57.8);
    expect(long[59]).toBeGreaterThan(0);
    const first = decideMovement(createMovement(), jump, true, 0);
    const cut = decideMovement(first.state, { ...idle, released: true }, false, -504);
    expect(cut.vy).toBe(-480);
    expect(decideMovement(cut.state, idle, false, -444).vy).toBe(-444);
  });
  it('allows coyote jump for exactly five off-ground steps', () => {
    const grounded = decideMovement(createMovement(), idle, true, 0).state;
    for (const delay of [4, 5]) {
      let state = grounded;
      for (let frame = 0; frame < delay; frame += 1) state = decideMovement(state, idle, false, 60).state;
      const result = decideMovement(state, jump, false, 60);
      expect(result.vy < 0).toBe(delay === 4);
    }
  });
  it('keeps a jump buffer through five steps, expires on the sixth', () => {
    for (const delay of [4, 5]) {
      let state = createMovement();
      for (let frame = 0; frame < delay; frame += 1) state = decideMovement(state, frame === 0 ? jump : { ...idle, jump: true }, false, 60).state;
      const result = decideMovement(state, { ...idle, jump: true }, true, 0);
      expect(result.vy < 0).toBe(delay === 4);
    }
  });
  it('permits only one air jump when the ability is enabled', () => {
    const first = decideMovement(createMovement(), jump, false, 60, true);
    expect(first.vy).toBe(-540);
    expect(decideMovement(first.state, jump, false, 60, true).vy).toBe(60);
    expect(decideMovement(createMovement(), jump, false, 60, false).vy).toBe(60);
  });
  it('steps equally at 30/60/120 render Hz and limits catch-up to five', () => {
    for (const fps of [30, 60, 120]) {
      let count = 0;
      const loop = createFixedLoop(() => count++);
      for (let i = 0; i < fps; i += 1) loop.advance(1000 / fps);
      expect(count).toBe(60);
    }
    let count = 0;
    const loop = createFixedLoop(() => count++);
    loop.advance(5000);
    expect(count).toBe(5);
    loop.advance(RULES.stepMs / 2);
    loop.reset();
    loop.advance(RULES.stepMs / 2);
    expect(count).toBe(5);
  });
});

describe('M3 input and run state', () => {
  it('merges multi-touch and keyboard, consumes edges once and clears retry input', () => {
    const input = createInput();
    input.set('pointer:1', 'right', true);
    input.set('pointer:2', 'jump', true);
    input.set('Space', 'jump', true);
    expect(input.sample()).toMatchObject({ right: true, jump: true, pressed: true });
    expect(input.sample().pressed).toBe(false);
    input.set('pointer:2', 'jump', false);
    expect(input.sample()).toMatchObject({ jump: true, released: false });
    input.set('Space', 'jump', false);
    expect(input.sample().released).toBe(true);
    input.clear();
    expect(input.sample()).toEqual(idle);
  });
  it('counts recall once, prioritizes failure and preserves progress on retry', () => {
    const run = finishStep({ ...createRun(), hasDoubleJump: true }, true, true);
    expect(run).toMatchObject({ status: 'recalled', recallCount: 1 });
    expect(finishStep(run, true, false)).toBe(run);
    expect(retryRun(run)).toEqual({
      status: 'playing',
      recallCount: 1,
      hasDoubleJump: true,
      rescuedElysium: false,
      metThorns: false,
      sectionTitle: 'DECK-01 · 外廊甲板',
    });
    expect(finishStep(createRun(), false, true).status).toBe('complete');
  });
});

describe('M3 ASCII levels', () => {
  it('loads the 48×27 sandbox and rejects malformed and unsupported data', () => {
    expect(parseLevel(SANDBOX_ROWS).platforms.length).toBeGreaterThan(0);
    expect(() => parseLevel(SANDBOX_ROWS.slice(1))).toThrow('48 × 27');
    const invalid = [...SANDBOX_ROWS] as string[];
    invalid[0] = `X${invalid[0].slice(1)}`;
    expect(() => parseLevel(invalid)).toThrow('未实现');
    invalid[0] = `S${invalid[0].slice(1)}`;
    expect(() => parseLevel(invalid)).toThrow('唯一');
    expect(() => parseLevel(SANDBOX_ROWS.map((row) => row.replace('G', '.')))).toThrow('终点');
  });
  it('keeps the frame 16:9 landscape and the course left-to-right', () => {
    expect(RULES.width / RULES.height).toBeCloseTo(16 / 9);
    expect(RULES.width % RULES.tile).toBe(0);
    expect(RULES.height % RULES.tile).toBe(0);
    expect(SANDBOX.goal.x).toBeGreaterThan(SANDBOX.spawn.x);
  });

  it('centers the 20×26 collision body on the spawn tile and seats it above the floor', () => {
    expect(RULES.bodyWidth).toBe(20);
    expect(RULES.bodyHeight).toBe(26);
    expect(SANDBOX.spawn.x + RULES.bodyWidth / 2).toBe(2.5 * RULES.tile);
    expect(SANDBOX.spawn.y + RULES.bodyHeight).toBe(25 * RULES.tile);
  });
});

describe('M3 cat animation state', () => {
  const base = { vx: 0, vy: 0, grounded: true, justLanded: false, justAirJumped: false, completed: false, dtMs: 16.7 };

  it('starts idle and flips facing only on horizontal input', () => {
    let state = createCatAnimState();
    expect(state).toEqual({ anim: 'idle', facing: 1, landTimer: 0, airJumpTimer: 0 });
    state = updateCatAnim(state, { ...base, vx: 210 });
    expect(state).toMatchObject({ anim: 'run', facing: 1 });
    state = updateCatAnim(state, { ...base, vx: -210 });
    expect(state).toMatchObject({ anim: 'run', facing: -1 });
    state = updateCatAnim(state, { ...base, vx: 0 });
    expect(state).toMatchObject({ anim: 'idle', facing: -1 });
  });

  it('maps vertical velocity to rise, apex and fall thresholds', () => {
    let state = updateCatAnim(createCatAnimState(), { ...base, grounded: false, vy: -91 });
    expect(state.anim).toBe('jump_rise');
    state = updateCatAnim(state, { ...base, grounded: false, vy: -90 });
    expect(state.anim).toBe('jump_apex');
    state = updateCatAnim(state, { ...base, grounded: false, vy: 90 });
    expect(state.anim).toBe('jump_apex');
    state = updateCatAnim(state, { ...base, grounded: false, vy: 91 });
    expect(state.anim).toBe('jump_fall');
  });

  it('holds air_jump and land timers, and lets run cut landing short', () => {
    let state = updateCatAnim(createCatAnimState(), { ...base, grounded: false, justAirJumped: true, vx: 210 });
    expect(state).toMatchObject({ anim: 'air_jump', airJumpTimer: 260 });
    state = updateCatAnim(state, { ...base, grounded: false, vx: 210, vy: -300, dtMs: 100 });
    expect(state).toMatchObject({ anim: 'air_jump', airJumpTimer: 160 });
    state = updateCatAnim(state, { ...base, grounded: false, vx: 210, vy: -300, dtMs: 200 });
    expect(state).toMatchObject({ anim: 'jump_rise', airJumpTimer: 0 });

    let landed = updateCatAnim(createCatAnimState(), { ...base, justLanded: true, dtMs: 16.7 });
    expect(landed).toMatchObject({ anim: 'land', landTimer: 140 });
    landed = updateCatAnim(landed, { ...base, dtMs: 100 });
    expect(landed).toMatchObject({ anim: 'land', landTimer: 40 });
    landed = updateCatAnim(landed, { ...base, dtMs: 50 });
    expect(landed).toMatchObject({ anim: 'idle', landTimer: 0 });

    const landingRun = updateCatAnim(createCatAnimState(), { ...base, vx: 210, justLanded: true });
    expect(landingRun).toMatchObject({ anim: 'run', landTimer: 140 });
  });

  it('cheers on completion regardless of velocity', () => {
    const state = updateCatAnim(createCatAnimState(), { ...base, completed: true, vx: 210, vy: 100 });
    expect(state).toMatchObject({ anim: 'cheer', facing: 1, landTimer: 0, airJumpTimer: 0 });
  });
});

describe('M3 story feed', () => {
  const keys = Object.keys(STORY_TRIGGERS) as StoryTriggerKey[];

  it('provides Chinese lines for every trigger', () => {
    expect(keys).toEqual(expect.arrayContaining(['start', 'elysium_near', 'elysium_rescue', 'thorns_cameo', 'decoy_trap', 'goal_doctor']));
    for (const key of keys) {
      expect(STORY_TRIGGERS[key].length).toBeGreaterThan(0);
      for (const line of STORY_TRIGGERS[key]) {
        expect(line.text).toMatch(/[\u4e00-\u9fff]/);
        expect(line.durationMs).toBeGreaterThan(0);
        expect(line.speakerName.length).toBeGreaterThan(0);
        expect(line.speakerCode.length).toBeGreaterThan(0);
      }
    }
  });

  it('dedupes triggers per run and schedules sequential lines', () => {
    let feed = createStoryFeed();
    expect(getActiveStoryLine(feed, 0)).toBeUndefined();
    feed = triggerStory(feed, 'start', 1000);
    expect(feed.triggered).toEqual(['start']);
    expect(getActiveStoryLine(feed, 999)).toBeUndefined();
    expect(getActiveStoryLine(feed, 1000)?.id).toBe('start-1');
    const startEnd = STORY_TRIGGERS.start[0].durationMs;
    expect(getActiveStoryLine(feed, 1000 + startEnd)?.id).toBe('start-2');
    expect(triggerStory(feed, 'start', 5000)).toBe(feed);

    const total = STORY_TRIGGERS.start.reduce((sum, line) => sum + line.durationMs, 0);
    const next = triggerStory(feed, 'elysium_near', 1000);
    expect(next.entries[2].startsAt).toBe(1000 + total);
    expect(getActiveStoryLine(next, 1000 + total)?.id).toBe('elysium-near-1');
    expect(triggerStory(createStoryFeed(), 'start', 0).triggered).toEqual(['start']);
  });

  it('returns undefined after all lines expire', () => {
    const feed = triggerStory(createStoryFeed(), 'thorns_cameo', 0);
    const total = STORY_TRIGGERS.thorns_cameo.reduce((sum, line) => sum + line.durationMs, 0);
    expect(getActiveStoryLine(feed, total - 1)).toBeDefined();
    expect(getActiveStoryLine(feed, total)).toBeUndefined();
  });
});

describe('M3 run progress additions', () => {
  it('unlocks double jump from Elysium, marks Thorns and updates the section title', () => {
    const base = createRun();
    expect(base).toMatchObject({
      rescuedElysium: false,
      metThorns: false,
      hasDoubleJump: false,
      sectionTitle: 'DECK-01 · 外廊甲板',
    });
    const unlocked = unlockDoubleJump(base);
    expect(unlocked).toMatchObject({ hasDoubleJump: true, rescuedElysium: true, status: 'playing', recallCount: 0 });
    expect(unlockDoubleJump(unlocked)).toBe(unlocked);
    const met = markThornsMet(unlocked);
    expect(met.metThorns).toBe(true);
    expect(markThornsMet(met)).toBe(met);
    const titled = setSectionTitle(met, 'BRIDGE-03 · 舰桥吊臂');
    expect(titled.sectionTitle).toBe('BRIDGE-03 · 舰桥吊臂');
    expect(setSectionTitle(titled, 'BRIDGE-03 · 舰桥吊臂')).toBe(titled);
    expect(retryRun(finishStep(titled, true, false))).toMatchObject({
      status: 'playing',
      hasDoubleJump: true,
      rescuedElysium: true,
      metThorns: true,
      sectionTitle: 'BRIDGE-03 · 舰桥吊臂',
    });
  });
});

describe('M3 wide deck level', () => {
  it('parses wide levels and the E/T/L/B symbols', () => {
    expect(DECK_ROWS).toHaveLength(27);
    expect(new Set(DECK_ROWS.map((row) => row.length))).toEqual(new Set([144]));
    expect(DECK_LEVEL.width).toBe(2304);
    expect(DECK_LEVEL.height).toBe(432);
    expect(DECK_LEVEL.elysium).toBeDefined();
    expect(DECK_LEVEL.thorns).toBeDefined();
    expect(DECK_LEVEL.lamps.length).toBeGreaterThan(0);
    expect(DECK_LEVEL.decoys.length).toBeGreaterThan(0);

    expect(() => parseLevel(DECK_ROWS.map((row, index) => (index === 0 ? row.slice(1) : row)))).toThrow('48 × 27');
    const duplicateElysium = [...DECK_ROWS] as string[];
    duplicateElysium[0] = `E${duplicateElysium[0].slice(1)}`;
    expect(() => parseLevel(duplicateElysium)).toThrow('极境');
    const duplicateThorns = [...DECK_ROWS] as string[];
    duplicateThorns[0] = `T${duplicateThorns[0].slice(1)}`;
    expect(() => parseLevel(duplicateThorns)).toThrow('棘刺');
    const badTile = [...DECK_ROWS] as string[];
    badTile[0] = `X${badTile[0].slice(1)}`;
    expect(() => parseLevel(badTile)).toThrow('未实现');

    expect(SANDBOX.width).toBe(768);
    expect(SANDBOX.height).toBe(432);
    expect(SANDBOX.lamps).toEqual([]);
    expect(SANDBOX.decoys).toEqual([]);
    expect(SANDBOX.elysium).toBeUndefined();
    expect(SANDBOX.thorns).toBeUndefined();
  });

  it('orders deck milestones across the three sections', () => {
    const { spawn, elysium, thorns, goal } = DECK_LEVEL;
    expect(elysium).toBeDefined();
    expect(thorns).toBeDefined();
    if (!elysium || !thorns) throw new Error('deck level requires E and T');
    expect(spawn.x).toBeLessThan(elysium.x);
    expect(elysium.x).toBeLessThan(thorns.x);
    expect(thorns.x).toBeLessThan(goal.x);
    expect(elysium.x / RULES.tile).toBeGreaterThanOrEqual(48);
    expect(thorns.x / RULES.tile).toBeGreaterThanOrEqual(48);
    expect(goal.x / RULES.tile).toBeGreaterThanOrEqual(96);
    expect(DECK_SECTIONS.map((section) => section.title)).toEqual([
      'DECK-01 · 外廊甲板',
      'BAY-02 · 货舱桁架',
      'BRIDGE-03 · 舰桥吊臂',
    ]);
  });
});
