import { describe, expect, it } from 'vitest';
import { createCatAnimState, updateCatAnim } from './core/animation';
import { computeCrossfadeGains, getRoomBgmTrack, getTrackBaseVolume } from './core/audioPlan';
import {
  CHASE_RULES,
  createChaseState,
  stepChase,
} from './core/chase';
import {
  COMBAT_RULES,
  createClosureDrone,
  createCombatState,
  createPatrolEnemy,
  getSlashHitbox,
  isPlayerInBlast,
  markBlastHitPlayer,
  resolvePlayerOrbsOnTargets,
  resolveSlashOnDronesAndOrbs,
  resolveSlashOnEnemies,
  stepClosureDrones,
  stepCombat,
  stepPatrolEnemy,
  stepProjectiles,
} from './core/combat';
import {
  MIMIC_RULES,
  createMimicCreature,
  resolveSlashOnMimics,
  stepMimics,
} from './core/mimics';
import {
  createFakeDoctorTrap,
  FAKE_DOCTOR_TRAP_RULES,
  PRANK_RULES,
  createPrankWorldState,
  stepFakeDoctorTrap,
  stepPrankWorld,
  triggerDropFloor,
  triggerFakeDoctorTrap,
} from './core/pranks';
import { createInput, KEY_ACTIONS, type InputFrame } from './core/input';
import { createFixedLoop } from './core/loop';
import { createMovement, decideMovement, isDashInvulnerable, type MovementOptions } from './core/movement';
import {
  activateCheckpoint,
  activateRoomCheckpoint,
  addLmd,
  applyDamage,
  collectLmdById,
  collectOriginite,
  collectOriginiteById,
  createRun,
  enterRoom,
  finishStep,
  grantShield,
  healOrShield,
  markFakeGoalHit,
  markPrtsBossDefeated,
  markPrtsCoreDiscovered,
  markThornsMet,
  refillAtCheckpoint,
  retryRun,
  setSection,
  setSectionTitle,
  unlockClosureGear,
  unlockDoubleJump,
} from './core/progress';
import {
  awakenPrtsBoss,
  createPrtsBoss,
  getPlayerBossCorePoint,
  getPrtsBossPhaseForHp,
  PRTS_BOSS_RULES,
  resolveSlashOnPrtsBoss,
  stepPrtsBoss,
  type PrtsBossPattern,
  type PrtsBossState,
} from './core/prtsBoss';
import { RULES } from './core/rules';
import { buyShopItem, canBuyShopItem, getShopItem, SHOP_CATALOG } from './core/shop';
import {
  ABILITY_UNLOCKS,
  createStoryFeed,
  getActiveStoryLine,
  MON3TR_HURT_COOLDOWN_MS,
  MON3TR_HURT_LINES,
  MON3TR_LOW_HP_LINE,
  MON3TR_SHIELD_BREAK_LINES,
  STORY_TRIGGERS,
  triggerMon3trHurtLine,
  triggerStory,
  type StoryTriggerKey,
} from './core/story';
import { DECK_LEVEL, DECK_ROWS, DECK_SECTIONS } from './world/deckLevel';
import { overlaps, parseLevel, parseRoom, type Rect, type RoomLevel } from './world/level';
import {
  INITIAL_ROOM_ID,
  NORMAL_ROOM_COUNT,
  TOTAL_ORIGINITE_COUNT,
  WORLD_ROOMS,
  WORLD_ROOM_LIST,
  WORLD_ROOM_ROW_MAP,
  type RoomExit,
  type RoomId,
  type WorldRoom,
} from './world/worldMap';
import { loadLdtkWorld, serializeWorldToLdtk } from './world/ldtkWorld';
import { CHASE_CORRIDOR } from './world/chaseCorridor';
import { GYM_WAREHOUSE, GYM_ZONES } from './world/gymWarehouse';
import rhodesWorldRaw from './world/rhodes-world.ldtk?raw';
import { SANDBOX, SANDBOX_ROWS } from './world/sandbox';
import { validateWorld } from './world/validateWorld';

const idle: InputFrame = {
  left: false, right: false, up: false, down: false, jump: false, pressed: false, released: false,
  dash: false, dashPressed: false, attack: false, attackPressed: false,
};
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

type JumpOptions = Readonly<{
  hold1?: number;
  secondJumpAt?: number | null;
  hold2?: number;
  dashAt?: number | null;
  hasDash?: boolean;
  hasDoubleJump?: boolean;
  windVx?: number;
  frames?: number;
}>;

type SimPoint = Readonly<{ frame: number; x: number; y: number; vy: number; dashing: boolean }>;

/** 用真实 decideMovement 做固定步积分，验证关卡落差与水平间距是否可达。 */
function simulateJump(options: JumpOptions = {}): SimPoint[] {
  const opts = { hold1: 20, secondJumpAt: null, hold2: 20, dashAt: null, hasDash: false, hasDoubleJump: false, windVx: 0, frames: 240, ...options };
  let movement = createMovement();
  let vy = 0;
  let x = 0;
  let y = 0;
  const points: SimPoint[] = [];
  for (let frame = 0; frame < opts.frames; frame += 1) {
    const second = opts.secondJumpAt;
    const jumpHeld = frame < opts.hold1 || (second !== null && frame >= second && frame < second + opts.hold2);
    const released = frame === opts.hold1 || (second !== null && frame === second + opts.hold2);
    const dashPressed = opts.dashAt !== null && frame === opts.dashAt;
    const input: InputFrame = {
      ...idle,
      right: true,
      jump: jumpHeld,
      pressed: frame === 0 || frame === second,
      released,
      dash: dashPressed,
      dashPressed,
    };
    const movementOptions: MovementOptions = { hasDash: opts.hasDash, windVx: opts.windVx };
    const result = decideMovement(movement, input, frame === 0, vy, opts.hasDoubleJump, movementOptions);
    movement = result.state;
    if (result.dashing) {
      vy = 0;
    } else {
      vy = Math.min(result.vy + RULES.gravity * 60, RULES.maxFall * 60);
      y += vy / 60;
    }
    x += result.vx / 60;
    points.push({ frame, x, y, vy, dashing: result.dashing });
  }
  return points;
}

function maxRise(points: readonly SimPoint[]): number {
  return -Math.min(...points.map((point) => point.y));
}

/** 越过最高点后下降到指定抬升高度时的累计水平位移。 */
function travelAtRise(points: readonly SimPoint[], rise: number): number {
  let apex = 0;
  points.forEach((point, index) => { if (point.y < points[apex].y) apex = index; });
  for (let index = apex; index < points.length; index += 1) {
    if (points[index].y >= -rise) return points[index].x;
  }
  return Number.NaN;
}

describe('M3 fixed-step movement', () => {
  it('has instant horizontal movement and cancellation', () => {
    expect(decideMovement(createMovement(), { ...idle, right: true }, true, 0).vx).toBe(210);
    expect(decideMovement(createMovement(), { ...idle, left: true, right: true }, true, 0).vx).toBe(0);
    expect(decideMovement(createMovement(), idle, true, 0).vx).toBe(0);
  });
  it('simulates variable jump height by hold duration using discrete integration', () => {
    const tap1 = trajectory(1);
    const tap3 = trajectory(3);
    const tap6 = trajectory(6);
    const tap10 = trajectory(10);
    const long = trajectory(20);
    long.slice(0, 4).forEach((y, i) => expect(y).toBeCloseTo(-8.4 * (i + 1)));
    // 满按高度维持锁定包络 88.2px，短按/中按/长按高度随按键时长平滑递增
    expect(Math.min(...long)).toBeCloseTo(-88.2);
    expect(Math.abs(Math.min(...tap1))).toBeLessThan(32);
    expect(Math.min(...tap1)).toBeGreaterThan(Math.min(...tap3));
    expect(Math.min(...tap3)).toBeGreaterThan(Math.min(...tap6));
    expect(Math.min(...tap6)).toBeGreaterThan(Math.min(...tap10));
    expect(Math.min(...tap10)).toBeGreaterThan(Math.min(...long));
    expect(long[59]).toBeGreaterThan(0);
    const first = decideMovement(createMovement(), jump, true, 0);
    const cut = decideMovement(first.state, { ...idle, released: true }, false, -504);
    expect(cut.vy).toBeCloseTo(-504 * RULES.jumpCutMultiplier);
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
  it('tracks facing and applies wind only when provided', () => {
    const right = decideMovement(createMovement(), { ...idle, right: true }, true, 0);
    expect(right.state.facing).toBe(1);
    const left = decideMovement(right.state, { ...idle, left: true }, true, 0);
    expect(left.state.facing).toBe(-1);
    expect(decideMovement(left.state, idle, true, 0).state.facing).toBe(-1);
    expect(decideMovement(left.state, { ...idle, left: true, right: true }, true, 0).state.facing).toBe(-1);
    expect(decideMovement(right.state, { ...idle, right: true }, true, 0, false, { windVx: 0 }).vx).toBe(210);
    expect(decideMovement(right.state, { ...idle, right: true }, true, 0, false, { windVx: -RULES.windForce * 60 }).vx)
      .toBeCloseTo((RULES.runSpeed - RULES.windForce) * 60);
  });
  it('starts a dash only with the ability, respects cooldown and air dash limit', () => {
    expect(decideMovement(createMovement(), { ...idle, dashPressed: true }, true, 0).dashing).toBe(false);
    const started = decideMovement(createMovement(), { ...idle, dashPressed: true }, true, 0, false, { hasDash: true });
    expect(started).toMatchObject({ dashing: true, vx: RULES.dashSpeed * 60, vy: 0 });
    expect(started.state).toMatchObject({ dashTimer: RULES.dashFrames - 1, dashCooldown: RULES.dashCooldownFrames, dashDir: 1 });

    let state = started.state;
    let dashFrames = 1;
    while (state.dashTimer > 0) {
      const step = decideMovement(state, idle, false, 0, false, { hasDash: true });
      expect(step.dashing).toBe(true);
      expect(step.vx).toBe(RULES.dashSpeed * 60);
      expect(step.vy).toBe(0);
      state = step.state;
      dashFrames += 1;
    }
    expect(dashFrames).toBe(RULES.dashFrames);
    const cooling = decideMovement(state, { ...idle, dashPressed: true }, true, 0, false, { hasDash: true });
    expect(cooling.dashing).toBe(false);
    expect(cooling.vx).toBe(0);

    let airState = createMovement();
    const airDash = decideMovement(airState, { ...idle, left: true, dashPressed: true }, false, 0, false, { hasDash: true });
    expect(airDash).toMatchObject({ dashing: true, vx: -RULES.dashSpeed * 60 });
    expect(airDash.state.airDashUsed).toBe(true);
    airState = airDash.state;
    for (let frame = 0; frame < RULES.dashFrames; frame += 1) airState = decideMovement(airState, idle, false, 0, false, { hasDash: true }).state;
    for (let frame = 0; frame < RULES.dashCooldownFrames; frame += 1) airState = decideMovement(airState, idle, false, 0, false, { hasDash: true }).state;
    expect(decideMovement(airState, { ...idle, dashPressed: true }, false, 0, false, { hasDash: true }).dashing).toBe(false);
    const landed = decideMovement(airState, idle, true, 0, false, { hasDash: true }).state;
    expect(landed.airDashUsed).toBe(false);
    expect(decideMovement(landed, { ...idle, dashPressed: true }, true, 0, false, { hasDash: true }).dashing).toBe(true);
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
  it('supports dash keys and consumes dashPressed once per sample', () => {
    expect(KEY_ACTIONS).toMatchObject({
      ShiftLeft: 'dash', ShiftRight: 'dash', KeyK: 'dash', KeyX: 'dash',
      ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
      Space: 'jump', KeyZ: 'jump', ArrowUp: 'jump',
    });
    const input = createInput();
    input.set('ShiftLeft', 'dash', true);
    input.set('KeyK', 'dash', true);
    expect(input.sample()).toMatchObject({ dash: true, dashPressed: true });
    expect(input.sample()).toMatchObject({ dash: true, dashPressed: false });
    input.set('ShiftLeft', 'dash', false);
    expect(input.sample()).toMatchObject({ dash: true, dashPressed: false });
    input.set('KeyK', 'dash', false);
    expect(input.sample()).toMatchObject({ dash: false, dashPressed: false });
    input.set('KeyX', 'dash', true);
    input.clear();
    expect(input.sample()).toEqual(idle);
  });
  it('counts recall once, prioritizes failure and preserves progress on retry', () => {
    const run = finishStep({ ...createRun(), hasDoubleJump: true }, true, true);
    expect(run).toMatchObject({ status: 'recalled', recallCount: 1 });
    expect(finishStep(run, true, false)).toBe(run);
    expect(retryRun(run)).toEqual({
      status: 'playing',
      hp: RULES.maxHp,
      maxHp: RULES.maxHp,
      shield: 0,
      recallCount: 1,
      hasDoubleJump: true,
      hasDash: false,
      rescuedElysium: false,
      metThorns: false,
      metClosure: false,
      hitFakeGoal: false,
      originiteCount: 0,
      totalOriginite: 8,
      checkpointIndex: -1,
      zoneIndex: 0,
      sectionTitle: 'MED-01 · 医务室逃脱廊',
      currentRoomId: 'med_corridor',
      visitedRooms: ['med_corridor'],
      collectedOriginiteIds: [],
      visitedGreenhouse: false,
      visitedTraining: false,
      lmd: RULES.startingLmd,
      maxShield: 2,
      purchasedShopItems: [],
      hasRadar: false,
      hasWindBoots: false,
      hasClawAmp: false,
      hasClawReach: false,
      hasClawHaste: false,
      collectedLmdIds: [],
      discoveredPrtsCore: false,
      defeatedPrtsBoss: false,
    });
    expect(finishStep(createRun(), false, true).status).toBe('complete');
  });
});

describe('M3 damage, pickups and progression', () => {
  it('creates a fresh run with expected defaults', () => {
    expect(createRun()).toEqual({
      status: 'playing',
      hp: 3,
      maxHp: 3,
      shield: 0,
      hasDoubleJump: false,
      hasDash: false,
      recallCount: 0,
      rescuedElysium: false,
      metThorns: false,
      metClosure: false,
      hitFakeGoal: false,
      originiteCount: 0,
      totalOriginite: 8,
      checkpointIndex: -1,
      zoneIndex: 0,
      sectionTitle: 'MED-01 · 医务室逃脱廊',
      currentRoomId: 'med_corridor',
      visitedRooms: ['med_corridor'],
      collectedOriginiteIds: [],
      visitedGreenhouse: false,
      visitedTraining: false,
      lmd: RULES.startingLmd,
      maxShield: 2,
      purchasedShopItems: [],
      hasRadar: false,
      hasWindBoots: false,
      hasClawAmp: false,
      hasClawReach: false,
      hasClawHaste: false,
      collectedLmdIds: [],
      discoveredPrtsCore: false,
      defeatedPrtsBoss: false,
    });
    expect(TOTAL_ORIGINITE_COUNT).toBe(8);
    expect(createRun(5).totalOriginite).toBe(5);
  });
  it('absorbs damage with shield first, then loses hp and recalls at zero', () => {
    const shielded = { ...createRun(), shield: 1 };
    const absorbed = applyDamage(shielded, 2);
    expect(absorbed).toMatchObject({ absorbedByShield: true, recalled: false });
    expect(absorbed.run).toMatchObject({ hp: 3, shield: 0, status: 'playing', recallCount: 0 });

    const hit = applyDamage(absorbed.run, 2);
    expect(hit).toMatchObject({ absorbedByShield: false, recalled: false });
    expect(hit.run).toMatchObject({ hp: 1, status: 'playing', recallCount: 0 });

    const down = applyDamage(hit.run, 1);
    expect(down).toMatchObject({ absorbedByShield: false, recalled: true });
    expect(down.run).toMatchObject({ hp: 0, status: 'recalled', recallCount: 1 });

    const finished = applyDamage({ ...createRun(), status: 'complete' }, 1);
    expect(finished.run.status).toBe('complete');
    expect(finished.recalled).toBe(false);
  });
  it('heals hp before granting shield and caps shield at two', () => {
    const damaged = { ...createRun(), hp: 1 };
    const healed = healOrShield(damaged);
    expect(healed.granted).toBe('hp');
    expect(healed.run.hp).toBe(2);

    const full = createRun();
    const firstShield = healOrShield(full);
    expect(firstShield.granted).toBe('shield');
    expect(firstShield.run.shield).toBe(1);
    const secondShield = healOrShield(firstShield.run);
    expect(secondShield.granted).toBe('shield');
    expect(secondShield.run.shield).toBe(2);
    const capped = healOrShield(secondShield.run);
    expect(capped.granted).toBe('none');
    expect(capped.run).toBe(secondShield.run);

    expect(grantShield(secondShield.run)).toBe(secondShield.run);
    expect(grantShield(firstShield.run).shield).toBe(2);
  });
  it('unlocks double jump, Closure gear, fake goal, originite, checkpoints and sections', () => {
    const base = createRun();
    const doubleJump = unlockDoubleJump(base);
    expect(doubleJump).toMatchObject({ hasDoubleJump: true, rescuedElysium: true });
    expect(unlockDoubleJump(doubleJump)).toBe(doubleJump);

    const gear = unlockClosureGear(base);
    expect(gear).toMatchObject({ hasDash: true, metClosure: true, shield: 1 });
    expect(unlockClosureGear(gear)).toBe(gear);
    expect(unlockClosureGear({ ...createRun(), shield: 2 }).shield).toBe(2);

    const thorns = markThornsMet(base);
    expect(thorns).toMatchObject({ metThorns: true, maxHp: 4, hp: 4, shield: 1 });
    expect(markThornsMet(thorns)).toBe(thorns);
    const fake = markFakeGoalHit(base);
    expect(fake.hitFakeGoal).toBe(true);
    expect(markFakeGoalHit(fake)).toBe(fake);

    expect(collectOriginite(base).originiteCount).toBe(1);
    expect(collectOriginite(collectOriginite(base)).originiteCount).toBe(2);

    const checked = activateCheckpoint(base, 1);
    expect(checked.checkpointIndex).toBe(1);
    expect(activateCheckpoint(checked, 1)).toBe(checked);
    expect(activateCheckpoint(checked, 0)).toBe(checked);
    expect(activateCheckpoint(checked, 2).checkpointIndex).toBe(2);

    const section = setSection(checked, 'ENGINEERING-02 · 工程部机库', 1);
    expect(section).toMatchObject({ sectionTitle: 'ENGINEERING-02 · 工程部机库', zoneIndex: 1 });
    expect(setSection(section, 'ENGINEERING-02 · 工程部机库', 1)).toBe(section);
    expect(setSectionTitle(section, 'UPPERDECK-03 · 露天阳光甲板').sectionTitle).toBe('UPPERDECK-03 · 露天阳光甲板');
    expect(setSectionTitle(section, section.sectionTitle)).toBe(section);
  });
  it('restores hp and playing state on retry while keeping unlocks and progress', () => {
    let run = unlockClosureGear(unlockDoubleJump(createRun()));
    run = markThornsMet(run);
    run = markFakeGoalHit(run);
    run = collectOriginite(run);
    run = activateCheckpoint(run, 2);
    run = setSection(run, 'UPPERDECK-03 · 露天阳光甲板', 2);
    const recalled = finishStep({ ...run, hp: 0 }, true, false);
    const retried = retryRun(recalled);
    expect(retried).toMatchObject({
      status: 'playing', hp: 4, maxHp: 4,
      hasDoubleJump: true, hasDash: true, rescuedElysium: true, metClosure: true,
      metThorns: true, hitFakeGoal: true, originiteCount: 1, checkpointIndex: 2,
      recallCount: 1, zoneIndex: 2, sectionTitle: 'UPPERDECK-03 · 露天阳光甲板', shield: 2,
    });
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
  it('keeps sandbox free of new-symbol data', () => {
    expect(SANDBOX.width).toBe(768);
    expect(SANDBOX.height).toBe(432);
    expect(SANDBOX.lamps).toEqual([]);
    expect(SANDBOX.decoys).toEqual([]);
    expect(SANDBOX.invisibles).toEqual([]);
    expect(SANDBOX.fallingTraps).toEqual([]);
    expect(SANDBOX.checkpoints).toEqual([]);
    expect(SANDBOX.sanityPickups).toEqual([]);
    expect(SANDBOX.shieldPickups).toEqual([]);
    expect(SANDBOX.originitePickups).toEqual([]);
    expect(SANDBOX.elysium).toBeUndefined();
    expect(SANDBOX.thorns).toBeUndefined();
    expect(SANDBOX.closure).toBeUndefined();
    expect(SANDBOX.fakeGoal).toBeUndefined();
  });
  it('rejects duplicate one-off markers in wide levels', () => {
    const mutate = (rowIndex: number, col: number, tile: string) => {
      const rows = [...DECK_ROWS] as string[];
      rows[rowIndex] = `${rows[rowIndex].slice(0, col)}${tile}${rows[rowIndex].slice(col + 1)}`;
      return rows;
    };
    expect(() => parseLevel(mutate(0, 0, 'E'))).toThrow('极境');
    expect(() => parseLevel(mutate(0, 0, 'T'))).toThrow('棘刺');
    expect(() => parseLevel(mutate(0, 0, 'C'))).toThrow('可露希尔');
    expect(() => parseLevel(mutate(0, 0, 'D'))).toThrow('假博士');
    expect(() => parseLevel(DECK_ROWS.map((row, index) => (index === 0 ? row.slice(1) : row)))).toThrow('48 × 27');
    expect(() => parseLevel(mutate(0, 0, 'X'))).toThrow('未实现');
  });
});

describe('M3 360-col three-biome deck level', () => {
  const markerRects = (level: typeof DECK_LEVEL): Rect[] => [
    ...(level.elysium ? [level.elysium] : []),
    ...(level.thorns ? [level.thorns] : []),
    ...(level.closure ? [level.closure] : []),
    ...(level.fakeGoal ? [level.fakeGoal] : []),
    level.goal,
    ...level.checkpoints,
    ...level.sanityPickups,
    ...level.shieldPickups,
    ...level.originitePickups,
    ...level.invisibles,
    ...level.fallingTraps,
  ];

  it('has exact 360×27 rows, width, section metadata and required symbol counts', () => {
    expect(DECK_ROWS).toHaveLength(27);
    expect(new Set(DECK_ROWS.map((row) => row.length))).toEqual(new Set([360]));
    expect(DECK_LEVEL.width).toBe(360 * RULES.tile);
    expect(DECK_LEVEL.height).toBe(27 * RULES.tile);
    expect(DECK_SECTIONS).toEqual([
      { title: 'INTERIOR-01 · 舰体舱廊', zoneIndex: 0, startCol: 0, endCol: 119 },
      { title: 'ENGINEERING-02 · 工程部机库', zoneIndex: 1, startCol: 120, endCol: 239 },
      { title: 'UPPERDECK-03 · 露天阳光甲板', zoneIndex: 2, startCol: 240, endCol: 359 },
    ]);
    expect(DECK_LEVEL.originitePickups).toHaveLength(3);
    expect(DECK_LEVEL.checkpoints).toHaveLength(3);
    expect(DECK_LEVEL.invisibles.length).toBeGreaterThanOrEqual(3);
    expect(DECK_LEVEL.fallingTraps.length).toBeGreaterThanOrEqual(3);
    expect(DECK_LEVEL.sanityPickups).toHaveLength(3);
    expect(DECK_LEVEL.shieldPickups).toHaveLength(2);
    expect(DECK_LEVEL.elysium).toBeDefined();
    expect(DECK_LEVEL.thorns).toBeDefined();
    expect(DECK_LEVEL.closure).toBeDefined();
    expect(DECK_LEVEL.fakeGoal).toBeDefined();
    expect(DECK_LEVEL.lamps.length).toBeGreaterThan(0);
    expect(DECK_LEVEL.decoys.length).toBeGreaterThan(0);
  });

  it('places milestones left-to-right across the three biomes', () => {
    const { spawn, elysium, thorns, closure, fakeGoal, goal } = DECK_LEVEL;
    if (!elysium || !thorns || !closure || !fakeGoal) throw new Error('deck level requires E/T/C/D');
    expect(spawn.x).toBeLessThan(elysium.x);
    expect(elysium.x).toBeLessThan(thorns.x);
    expect(thorns.x).toBeLessThan(closure.x);
    expect(closure.x).toBeLessThan(fakeGoal.x);
    expect(fakeGoal.x).toBeLessThan(goal.x);
    expect((spawn.x + RULES.bodyWidth / 2) / RULES.tile).toBe(3.5);
    expect([elysium.x, thorns.x, closure.x, fakeGoal.x, goal.x].map((x) => x / RULES.tile))
      .toEqual([74, 96, 134, 306, 350]);
    expect(DECK_LEVEL.checkpoints.map((checkpoint) => checkpoint.x / RULES.tile)).toEqual([46, 124, 244]);
    const columns = (rects: readonly Rect[]) => rects.map((rect) => rect.x / RULES.tile).sort((a, b) => a - b);
    expect(columns(DECK_LEVEL.originitePickups)).toEqual([88, 196, 331]);
    expect(columns(DECK_LEVEL.sanityPickups)).toEqual([68, 212, 305]);
    expect(columns(DECK_LEVEL.shieldPickups)).toEqual([162, 268]);
    expect(columns(DECK_LEVEL.fallingTraps)).toEqual([166, 178, 286]);
    expect(columns(DECK_LEVEL.invisibles)).toEqual([27, 150, 287, 338]);
    for (const section of DECK_SECTIONS) {
      expect(section.startCol).toBeLessThanOrEqual(section.endCol);
    }
  });

  it('keeps spawn, goals, NPCs, pickups and traps off solids and hazards', () => {
    const spawnBody: Rect = { ...DECK_LEVEL.spawn, width: RULES.bodyWidth, height: RULES.bodyHeight };
    const markers = markerRects(DECK_LEVEL);
    for (const rect of [spawnBody, ...markers]) {
      expect(DECK_LEVEL.solids.some((solid) => overlaps(rect, solid))).toBe(false);
      expect(DECK_LEVEL.hazards.some((hazard) => overlaps(rect, hazard))).toBe(false);
      expect(rect.x).toBeGreaterThanOrEqual(0);
      expect(rect.x + rect.width).toBeLessThanOrEqual(DECK_LEVEL.width);
      expect(rect.y).toBeGreaterThanOrEqual(0);
      expect(rect.y + rect.height).toBeLessThanOrEqual(DECK_LEVEL.height);
    }
    const decoysOverlapFake = DECK_LEVEL.decoys.some((decoy) => overlaps(decoy, DECK_LEVEL.fakeGoal!));
    expect(decoysOverlapFake).toBe(false);
  });

  it('builds the documented biome beats into the grid', () => {
    // 3-tile spike pits in Zone 0, 10-tile chasm in Zone 1, all-hazard drop under Zone 2.
    for (const [start, end] of [[16, 18], [26, 28], [38, 40], [146, 155], [204, 211]]) {
      for (let col = start; col <= end; col += 1) {
        expect(DECK_ROWS[25][col]).toBe('.');
        expect(DECK_ROWS[26][col]).toBe('^');
      }
    }
    // 8-tile bulkhead wall gates Zone 0's upper walkway.
    for (let row = 17; row <= 24; row += 1) {
      expect(DECK_ROWS[row][84]).toBe('#');
      expect(DECK_ROWS[row][85]).toBe('#');
    }
    expect(DECK_ROWS[16][96]).toBe('T');
    expect(DECK_ROWS[16][250]).toBe('#'); // solid sunlit deck
    expect(DECK_ROWS[15][244]).toBe('K');
    for (let col = 302; col <= 310; col += 1) expect(DECK_ROWS[16][col]).toBe('B');
    expect(DECK_ROWS[15][306]).toBe('D');
    expect(DECK_ROWS[23][305]).toBe('=');
    expect(DECK_ROWS[11][350]).toBe('G');
  });

  it('verifies jump, double-jump, dash and headwind reachability against the layout gaps', () => {
    const floorTop = 25 * RULES.tile;
    const standingHeadTop = floorTop - RULES.bodyHeight;

    // Basic capability envelope.
    const singleFull = maxRise(simulateJump());
    const singleShort = maxRise(simulateJump({ hold1: 1 }));
    expect(singleFull).toBeGreaterThan(4 * RULES.tile);
    expect(singleFull).toBeLessThan(6 * RULES.tile);
    expect(singleShort).toBeLessThan(4 * RULES.tile);
    const doubleJump = maxRise(simulateJump({ hasDoubleJump: true, secondJumpAt: 18 }));
    expect(doubleJump).toBeGreaterThan(8 * RULES.tile);
    expect(doubleJump).toBeGreaterThan(singleFull);

    // Invisible block above the 3-tile pit: short hop passes under, full jump bonks.
    const block = DECK_LEVEL.invisibles.find((item) => item.x === 27 * RULES.tile);
    if (!block) throw new Error('deck level requires invisible block at col 27');
    const blockBottom = block.y + block.height;
    const clearanceToBlock = standingHeadTop - blockBottom;
    expect(clearanceToBlock).toBeGreaterThan(4 * RULES.tile);
    expect(singleShort).toBeLessThan(clearanceToBlock);
    expect(singleFull).toBeGreaterThan(clearanceToBlock);
    const shortCross = travelAtRise(simulateJump({ hold1: 1 }), 0);
    expect(shortCross).toBeGreaterThan(3 * RULES.tile + RULES.bodyWidth);

    // Zone 0 wall: 8 tiles high, unreachable by single jump, reachable with double jump.
    const wallRise = floorTop - 17 * RULES.tile;
    expect(wallRise).toBe(8 * RULES.tile);
    expect(singleFull).toBeLessThan(wallRise);
    expect(doubleJump).toBeGreaterThan(wallRise);

    // 10-tile Zone 1 chasm: double jump + dash clears it comfortably.
    const chasmWidth = 10 * RULES.tile;
    const chasmCross = travelAtRise(
      simulateJump({ hasDoubleJump: true, secondJumpAt: 18, hasDash: true, dashAt: 36 }),
      0,
    );
    expect(chasmCross).toBeGreaterThan(chasmWidth + RULES.bodyWidth);

    // Zone 2 final ascent gap: 8 tiles wide while rising 4 tiles, even under headwind.
    const wind = -RULES.windForce * 60;
    const headwindCross = travelAtRise(
      simulateJump({ hasDoubleJump: true, secondJumpAt: 18, hasDash: true, dashAt: 36, windVx: wind }),
      4 * RULES.tile,
    );
    expect(headwindCross).toBeGreaterThan(8 * RULES.tile + RULES.bodyWidth);

    // Bonus Originite ledge: 8 tiles up with a 2-tile gap, reachable under headwind.
    const bonusLedgeRise = travelAtRise(
      simulateJump({ hasDoubleJump: true, secondJumpAt: 18, windVx: wind }),
      8 * RULES.tile,
    );
    expect(bonusLedgeRise).toBeGreaterThan(2 * RULES.tile + RULES.bodyWidth);

    // The final 5-tile summit gap needs less than a full double-jump range.
    const summitGap = travelAtRise(simulateJump({ hasDoubleJump: true, secondJumpAt: 18, windVx: wind }), 2 * RULES.tile);
    expect(summitGap).toBeGreaterThan(5 * RULES.tile + RULES.bodyWidth);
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

  it('provides concise Chinese lines for every trigger including Greenhouse and Training', () => {
    expect(keys).toEqual(expect.arrayContaining([
      'start', 'elysium_near', 'elysium_rescue', 'thorns_cameo', 'decoy_trap', 'goal_doctor',
      'invisible_trap', 'checkpoint', 'closure_near', 'closure_gift', 'closure_shop_buy', 'radar_signal', 'falling_trap',
      'sunlit_deck', 'fake_doctor', 'originite_pickup', 'sanity_pickup',
      'greenhouse_enter', 'training_enter', 'pipeway_enter', 'command_enter',
      'prts_core_enter', 'prts_core_scare',
      'prts_boss_start', 'prts_boss_phase2', 'prts_boss_phase3', 'prts_boss_defeat',
      'drop_floor_prank', 'killer_prop_prank', 'popup_spike_prank', 'flying_spike_prank',
      'bomb_slug_prank', 'drone_deflect_prank',
      'mimic_crate_wake', 'runaway_sanity_flee', 'runaway_sanity_catch',
      'fake_cp_trapped', 'fake_cp_exposed',
      'chase_start', 'chase_caught',
    ]));
    expect(keys).toHaveLength(40);
    const twoLineKeys = new Set<StoryTriggerKey>([
      'closure_near', 'closure_gift', 'closure_shop_buy', 'radar_signal', 'invisible_trap',
      'originite_pickup', 'mimic_crate_wake', 'goal_doctor', 'prts_core_scare',
      'prts_boss_start', 'prts_boss_phase2', 'prts_boss_phase3', 'prts_boss_defeat',
      'chase_start',
    ]);
    for (const key of keys) {
      const lines = STORY_TRIGGERS[key];
      expect(lines.length).toBeGreaterThan(0);
      if (key === 'fake_doctor') {
        expect(lines).toHaveLength(3);
      } else if (twoLineKeys.has(key)) {
        expect(lines).toHaveLength(2);
      } else {
        expect(lines).toHaveLength(1);
      }
      for (const line of lines) {
        expect(line.text).toMatch(/[\u4e00-\u9fff]/);
        expect(line.text.length).toBeLessThanOrEqual(26);
        expect(line.durationMs).toBeGreaterThanOrEqual(2000);
        expect(line.durationMs).toBeLessThanOrEqual(2800);
        expect(line.speakerName.length).toBeGreaterThan(0);
        expect(line.speakerCode.length).toBeGreaterThan(0);
      }
    }
    expect(STORY_TRIGGERS.closure_gift[0]).toMatchObject({
      speaker: 'closure', speakerName: '可露希尔', speakerCode: 'CLOSURE',
    });
    expect(STORY_TRIGGERS.closure_gift[1]).toMatchObject({
      speaker: 'mon3tr', speakerName: 'Mon3tr', speakerCode: 'MON3TR',
    });
    expect(STORY_TRIGGERS.closure_gift[0].text).toContain('冲刺推进器');
    expect(STORY_TRIGGERS.closure_gift[0].text).not.toMatch(/Shift|Key|按\s*E/i);
    expect(STORY_TRIGGERS.pipeway_enter[0].speaker).toBe('prts');
    expect(STORY_TRIGGERS.command_enter[0].speaker).toBe('kaltsit');
    expect(STORY_TRIGGERS.prts_core_enter[0]).toMatchObject({
      speaker: 'prts', text: '……未授权访问底层核心。建议立刻折返。', durationMs: 2500,
    });
    expect(STORY_TRIGGERS.prts_core_scare[0]).toMatchObject({
      speaker: 'priestess', speakerName: '普瑞赛斯', speakerCode: 'PRIESTESS',
      text: '……小东西，别乱碰我的终端。', durationMs: 2600,
    });
    expect(STORY_TRIGGERS.prts_core_scare[1]).toMatchObject({
      speaker: 'kaltsit', text: 'Mon3tr！立刻撤离底层核心区！', durationMs: 2400,
    });
    expect(STORY_TRIGGERS.radar_signal[0]).toMatchObject({ speaker: 'prts', durationMs: 2500 });
    expect(STORY_TRIGGERS.radar_signal[1]).toMatchObject({ speaker: 'mon3tr', text: '左下的房间好像有什么动静。' });
    expect(STORY_TRIGGERS.fake_doctor[0].text).toContain('等身立牌');
    expect(STORY_TRIGGERS.fake_doctor[1].speaker).toBe('mon3tr');
    expect(STORY_TRIGGERS.fake_doctor[2].speaker).toBe('doctor');
    expect(STORY_TRIGGERS.goal_doctor[0].speaker).toBe('doctor');
    expect(STORY_TRIGGERS.goal_doctor[1].speaker).toBe('kaltsit');

    for (const line of [...MON3TR_HURT_LINES, ...MON3TR_SHIELD_BREAK_LINES, MON3TR_LOW_HP_LINE]) {
      expect(line.speaker).toBe('mon3tr');
      expect(line.text.length).toBeLessThanOrEqual(26);
    }
  });

  it('triggers Mon3tr hurt and shield-break lines with cooldown without interrupting active story', () => {
    let feed = triggerStory(createStoryFeed(), 'start', 1000);
    // 正在播放主线台词时不打断
    expect(triggerMon3trHurtLine(feed, { absorbedByShield: false, hpAfter: 2 }, 1500)).toBe(feed);

    // 主线台词结束后受伤触发 Mon3tr 吐槽
    feed = triggerMon3trHurtLine(feed, { absorbedByShield: false, hpAfter: 2 }, 5000);
    expect(getActiveStoryLine(feed, 5100)).toMatchObject({ speaker: 'mon3tr', text: MON3TR_HURT_LINES[0].text });

    // 冷却期（5.5s）内再次受伤不刷屏
    const blocked = triggerMon3trHurtLine(feed, { absorbedByShield: true, hpAfter: 2 }, 5000 + MON3TR_HURT_COOLDOWN_MS - 100);
    expect(blocked).toBe(feed);

    // 冷却期过后破盾触发护盾吐槽，残血触发残血吐槽
    const shieldFeed = triggerMon3trHurtLine(feed, { absorbedByShield: true, hpAfter: 2 }, 5000 + MON3TR_HURT_COOLDOWN_MS + 100);
    expect(getActiveStoryLine(shieldFeed, 5000 + MON3TR_HURT_COOLDOWN_MS + 200)).toMatchObject({
      speaker: 'mon3tr',
      text: MON3TR_SHIELD_BREAK_LINES[1].text,
    });
    const lowHpAt = 5000 + MON3TR_HURT_COOLDOWN_MS * 2 + 500;
    const lowHpFeed = triggerMon3trHurtLine(shieldFeed, { absorbedByShield: false, hpAfter: 1 }, lowHpAt);
    expect(getActiveStoryLine(lowHpFeed, lowHpAt + 100)).toMatchObject({
      speaker: 'mon3tr',
      text: MON3TR_LOW_HP_LINE.text,
    });
  });

  it('dedupes triggers per run and schedules sequential lines', () => {
    let feed = createStoryFeed();
    expect(getActiveStoryLine(feed, 0)).toBeUndefined();
    feed = triggerStory(feed, 'start', 1000);
    expect(feed.triggered).toEqual(['start']);
    expect(getActiveStoryLine(feed, 999)).toBeUndefined();
    expect(getActiveStoryLine(feed, 1000)?.id).toBe('start-1');
    const startEnd = STORY_TRIGGERS.start[0].durationMs;
    expect(getActiveStoryLine(feed, 1000 + startEnd)).toBeUndefined();
    expect(triggerStory(feed, 'start', 5000)).toBe(feed);

    const total = STORY_TRIGGERS.start.reduce((sum, line) => sum + line.durationMs, 0);
    const next = triggerStory(feed, 'elysium_near', 1000);
    expect(next.entries[1].startsAt).toBe(1000 + total);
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

describe('M3 thirteen-room metroidvania world', () => {
  const roomList = WORLD_ROOM_LIST;
  const bodyOf = (spawn: Readonly<{ x: number; y: number }>): Rect => ({
    x: spawn.x, y: spawn.y, width: RULES.bodyWidth, height: RULES.bodyHeight,
  });
  const separated = (a: Rect, b: Rect, gap = 16): boolean => (
    a.x + a.width <= b.x - gap
    || b.x + b.width <= a.x - gap
    || a.y + a.height <= b.y - gap
    || b.y + b.height <= a.y - gap
  );
  const supportedBelow = (level: RoomLevel, body: Rect): boolean => {
    const feet = body.y + body.height;
    return [...level.solids, ...level.platforms].some((surface) => (
      surface.x < body.x + body.width
      && surface.x + surface.width > body.x
      && surface.y >= feet - 0.01
      && surface.y <= feet + 48
    ));
  };
  const exitsOf = (room: WorldRoom, predicate: (exit: RoomExit) => boolean = () => true) => (
    room.exits.filter(predicate)
  );

  it('parses all thirteen rooms with exact metadata and global marker totals', () => {
    expect(NORMAL_ROOM_COUNT).toBe(12);
    expect(roomList).toHaveLength(13);
    expect(new Set(roomList.map((room) => room.id))).toEqual(new Set<RoomId>([
      'med_corridor', 'central_hub', 'signal_shaft', 'lower_cargo', 'closure_workshop',
      'reactor_conduit', 'command_deck', 'pipeway', 'training_room', 'greenhouse',
      'sunlit_west', 'sunlit_bow', 'prts_core',
    ]));
    for (const room of roomList) {
      expect(WORLD_ROOMS[room.id]).toBe(room);
      expect(room.level.height).toBe(RULES.height);
      const cols = room.level.width / RULES.tile;
      expect(cols).toBeGreaterThanOrEqual(72);
      expect(cols).toBeLessThanOrEqual(120);
      expect(room.level.width % RULES.tile).toBe(0);
    }
    expect(WORLD_ROOMS.med_corridor).toMatchObject({
      title: 'MED-01 · 医务室逃脱廊', shortLabel: '医务室', theme: 'infirmary',
      gridX: 0, gridY: 1, gridW: 2, gridH: 1,
    });
    expect(WORLD_ROOMS.central_hub).toMatchObject({
      title: 'HUB-02 · 主枢纽气闸', shortLabel: '主枢纽', theme: 'interior',
      gridX: 2, gridY: 1, gridW: 2, gridH: 1,
    });
    expect(WORLD_ROOMS.greenhouse).toMatchObject({
      title: 'GRN-03 · 温室种植区', shortLabel: '温室', theme: 'greenhouse',
      gridX: 2, gridY: 0, gridW: 2, gridH: 1, enterStory: 'greenhouse_enter', hasWind: false,
    });
    expect(WORLD_ROOMS.signal_shaft).toMatchObject({
      title: 'SIG-04 · 信号天线井', shortLabel: '信号井', theme: 'hangar',
      gridX: 4, gridY: 1, gridW: 2, gridH: 1,
    });
    expect(WORLD_ROOMS.lower_cargo).toMatchObject({
      title: 'CGO-05 · 下层货舱', shortLabel: '下层货舱', theme: 'cargo',
      gridX: 4, gridY: 2, gridW: 2, gridH: 1,
    });
    expect(WORLD_ROOMS.closure_workshop).toMatchObject({
      title: 'SHP-06 · 可露希尔工坊', shortLabel: '工坊', theme: 'workshop',
      gridX: 6, gridY: 1, gridW: 2, gridH: 1,
    });
    expect(WORLD_ROOMS.pipeway).toMatchObject({
      title: 'STM-11 · 蒸汽管廊', shortLabel: '蒸汽管廊', theme: 'pipeway',
      gridX: 8, gridY: 1, gridW: 2, gridH: 1,
    });
    expect(WORLD_ROOMS.reactor_conduit).toMatchObject({
      title: 'PIPE-10 · 反应堆管路井', shortLabel: '管路井', theme: 'pipeway',
      gridX: 8, gridY: 2, gridW: 2, gridH: 1, enterStory: 'pipeway_enter',
    });
    expect(WORLD_ROOMS.command_deck).toMatchObject({
      title: 'CMD-08 · 舰桥指挥甲板', shortLabel: '指挥甲板', theme: 'command',
      gridX: 10, gridY: 1, gridW: 2, gridH: 1, enterStory: 'command_enter',
    });
    expect(WORLD_ROOMS.training_room).toMatchObject({
      title: 'TRN-09 · 至高之术训练室', shortLabel: '训练室', theme: 'training',
      gridX: 10, gridY: 0, gridW: 2, gridH: 1, enterStory: 'training_enter',
    });
    expect(WORLD_ROOMS.sunlit_west).toMatchObject({
      title: 'UPPERDECK-08 · 露天阳光甲板', shortLabel: '阳光甲板', theme: 'sunlit',
      gridX: 12, gridY: 0, gridW: 2, gridH: 1, enterStory: 'sunlit_deck', hasWind: true,
    });
    expect(WORLD_ROOMS.sunlit_bow).toMatchObject({
      title: 'BOW-12 · 舰首晴空吊臂', shortLabel: '舰首吊臂', theme: 'sunlit',
      gridX: 14, gridY: 0, gridW: 2, gridH: 1, hasWind: true,
    });
    expect(WORLD_ROOMS.prts_core).toMatchObject({
      title: 'PRTS-00 · 底层核心', shortLabel: 'PRTS 核心', theme: 'prts_core',
      gridX: 2, gridY: 2, gridW: 2, gridH: 1, secret: true, enterStory: 'prts_core_enter',
    });
    expect(roomList.filter((room) => room.secret).map((room) => room.id)).toEqual(['prts_core']);

    const levels = roomList.map((room) => room.level);
    const count = (pick: (level: RoomLevel) => number) => levels.reduce((sum, level) => sum + pick(level), 0);
    expect(count((level) => (level.spawn ? 1 : 0))).toBe(1);
    expect(count((level) => (level.goal ? 1 : 0))).toBe(1);
    expect(count((level) => (level.elysium ? 1 : 0))).toBe(1);
    expect(count((level) => (level.thorns ? 1 : 0))).toBe(1);
    expect(count((level) => (level.closure ? 1 : 0))).toBe(1);
    expect(count((level) => (level.fakeGoal ? 1 : 0))).toBe(1);
    expect(count((level) => (level.prtsCore ? 1 : 0))).toBe(1);
    expect(count((level) => level.checkpoints.length)).toBe(4);
    expect(count((level) => level.originitePickups.length)).toBe(8);
    expect(TOTAL_ORIGINITE_COUNT).toBe(8);
    expect(WORLD_ROOMS.med_corridor.level.spawn).toBeDefined();
    expect(WORLD_ROOMS.sunlit_bow.level.goal).toBeDefined();
    expect(WORLD_ROOMS.signal_shaft.level.elysium).toBeDefined();
    expect(WORLD_ROOMS.training_room.level.thorns).toBeDefined();
    expect(WORLD_ROOMS.closure_workshop.level.closure).toBeDefined();
    expect(WORLD_ROOMS.sunlit_west.level.fakeGoal).toBeDefined();
    expect(WORLD_ROOMS.prts_core.level.prtsCore).toBeDefined();
    expect(roomList.filter((room) => room.hasWind).map((room) => room.id).sort())
      .toEqual(['sunlit_bow', 'sunlit_west']);
    expect(INITIAL_ROOM_ID).toBe('med_corridor');

    for (const room of roomList) {
      if (room.id === 'prts_core') expect(room.level.lamps.length).toBeLessThanOrEqual(3);
      else expect(room.level.lamps.length).toBeGreaterThanOrEqual(1);
    }

    expect(WORLD_ROOMS.greenhouse.level.vines.length).toBeGreaterThan(0);
    expect(WORLD_ROOMS.sunlit_bow.level.vines.length).toBeGreaterThan(0);
    for (const id of ['central_hub', 'greenhouse', 'reactor_conduit', 'pipeway'] as const) {
      expect(WORLD_ROOMS[id].level.updrafts.length).toBeGreaterThan(0);
    }
    for (const id of ['signal_shaft', 'closure_workshop', 'training_room', 'command_deck', 'sunlit_west'] as const) {
      expect(WORLD_ROOMS[id].level.springs.length).toBeGreaterThan(0);
    }
    for (const id of ['lower_cargo', 'closure_workshop', 'reactor_conduit'] as const) {
      expect(WORLD_ROOMS[id].level.conveyorsRight.length).toBeGreaterThan(0);
    }
    for (const id of ['lower_cargo', 'reactor_conduit', 'pipeway'] as const) {
      expect(WORLD_ROOMS[id].level.conveyorsLeft.length).toBeGreaterThan(0);
    }
    for (const id of ['med_corridor', 'central_hub', 'greenhouse', 'signal_shaft', 'lower_cargo',
      'closure_workshop', 'reactor_conduit', 'command_deck', 'training_room', 'pipeway', 'sunlit_west'] as const) {
      expect(WORLD_ROOMS[id].level.lmdPickups.length).toBeGreaterThan(0);
    }
    for (const id of ['lower_cargo', 'reactor_conduit', 'command_deck', 'training_room', 'pipeway', 'sunlit_west', 'sunlit_bow'] as const) {
      expect((WORLD_ROOMS[id].movingPlatforms ?? []).length).toBeGreaterThan(0);
    }
    expect(WORLD_ROOMS.lower_cargo.level.lmdPickups.length).toBeGreaterThanOrEqual(2);
    expect(WORLD_ROOMS.greenhouse.level.lmdPickups.length).toBeGreaterThanOrEqual(2);
    expect(WORLD_ROOMS.reactor_conduit.level.lmdPickups.length).toBeGreaterThanOrEqual(2);
    expect(WORLD_ROOMS.command_deck.level.lmdPickups.length).toBeGreaterThanOrEqual(2);
  });

  it('keeps minimap grid arranged as a long 16×3 left-to-right corridor, non-overlapping and touching at every exit', () => {
    const maxGridX = Math.max(...roomList.map((r) => r.gridX + r.gridW));
    const maxGridY = Math.max(...roomList.map((r) => r.gridY + r.gridH));
    expect(maxGridX).toBe(16);
    expect(maxGridY).toBe(3);
    // 主线进度整体从左往右推进：医务室 -> 主枢纽 -> 信号井 -> 工坊 -> 管廊 -> 指挥/训练 -> 阳光甲板 -> 舰首
    expect(WORLD_ROOMS.med_corridor.gridX).toBeLessThan(WORLD_ROOMS.central_hub.gridX);
    expect(WORLD_ROOMS.central_hub.gridX).toBeLessThan(WORLD_ROOMS.signal_shaft.gridX);
    expect(WORLD_ROOMS.signal_shaft.gridX).toBeLessThan(WORLD_ROOMS.closure_workshop.gridX);
    expect(WORLD_ROOMS.closure_workshop.gridX).toBeLessThan(WORLD_ROOMS.pipeway.gridX);
    expect(WORLD_ROOMS.pipeway.gridX).toBeLessThan(WORLD_ROOMS.command_deck.gridX);
    expect(WORLD_ROOMS.training_room.gridX).toBeLessThan(WORLD_ROOMS.sunlit_west.gridX);
    expect(WORLD_ROOMS.sunlit_west.gridX).toBeLessThan(WORLD_ROOMS.sunlit_bow.gridX);
    for (const room of roomList) {
      expect(room.gridX).toBeGreaterThanOrEqual(0);
      expect(room.gridY).toBeGreaterThanOrEqual(0);
      expect(room.gridX + room.gridW).toBeLessThanOrEqual(16);
      expect(room.gridY + room.gridH).toBeLessThanOrEqual(3);
      for (const other of roomList) {
        if (other === room) continue;
        const overlapX = room.gridX < other.gridX + other.gridW && room.gridX + room.gridW > other.gridX;
        const overlapY = room.gridY < other.gridY + other.gridH && room.gridY + room.gridH > other.gridY;
        expect(overlapX && overlapY).toBe(false);
      }
      for (const exit of room.exits) {
        const target = WORLD_ROOMS[exit.targetRoom];
        const touches = (
          (exit.side === 'left' && target.gridX + target.gridW === room.gridX && target.gridY < room.gridY + room.gridH && target.gridY + target.gridH > room.gridY)
          || (exit.side === 'right' && target.gridX === room.gridX + room.gridW && target.gridY < room.gridY + room.gridH && target.gridY + target.gridH > room.gridY)
          || (exit.side === 'top' && target.gridY + target.gridH === room.gridY && target.gridX < room.gridX + room.gridW && target.gridX + target.gridW > room.gridX)
          || (exit.side === 'bottom' && target.gridY === room.gridY + room.gridH && target.gridX < room.gridX + room.gridW && target.gridX + target.gridW > room.gridX)
        );
        expect(touches).toBe(true);
      }
    }
  });

  it('proves dash-gated progression order and a fully connected world', () => {
    const neighbors = (allowDash: boolean): Map<RoomId, Set<RoomId>> => {
      const map = new Map<RoomId, Set<RoomId>>();
      for (const room of roomList) map.set(room.id, new Set());
      for (const room of roomList) {
        for (const exit of room.exits) {
          if (!allowDash && exit.requiresDash) continue;
          map.get(room.id)!.add(exit.targetRoom);
        }
      }
      return map;
    };
    const reachable = (graph: Map<RoomId, Set<RoomId>>, start: RoomId): Set<RoomId> => {
      const seen = new Set<RoomId>([start]);
      const queue: RoomId[] = [start];
      while (queue.length > 0) {
        const current = queue.shift()!;
        for (const next of graph.get(current) ?? []) {
          if (seen.has(next)) continue;
          seen.add(next);
          queue.push(next);
        }
      }
      return seen;
    };

    const noDash = reachable(neighbors(false), INITIAL_ROOM_ID);
    for (const id of ['med_corridor', 'central_hub', 'greenhouse', 'signal_shaft', 'lower_cargo', 'closure_workshop', 'prts_core'] as const) {
      expect(noDash.has(id)).toBe(true);
    }
    for (const id of ['training_room', 'reactor_conduit', 'command_deck', 'pipeway', 'sunlit_west', 'sunlit_bow'] as const) {
      expect(noDash.has(id)).toBe(false);
    }

    const allGraph = neighbors(true);
    const fromStart = reachable(allGraph, INITIAL_ROOM_ID);
    for (const room of roomList) expect(fromStart.has(room.id)).toBe(true);
    for (const room of roomList) expect(reachable(allGraph, room.id).has('central_hub')).toBe(true);
    for (const room of roomList) {
      expect(room.exits.length).toBeGreaterThan(0);
      expect(allGraph.get(room.id)!.size).toBeGreaterThan(0);
    }
    expect(exitsOf(WORLD_ROOMS.closure_workshop, (exit) => exit.id === 'east')[0]).toMatchObject({ requiresDash: true, targetRoom: 'pipeway' });
    expect(exitsOf(WORLD_ROOMS.lower_cargo, (exit) => exit.id === 'west_secret')[0]).toMatchObject({
      hidden: true, targetRoom: 'prts_core', side: 'left',
    });
  });

  it('keeps prts_core completely reward-free and hazard-free', () => {
    const core = WORLD_ROOMS.prts_core;
    const level = core.level;
    expect(level.prtsCore).toBeDefined();
    expect(level.spawn).toBeUndefined();
    expect(level.goal).toBeUndefined();
    expect(level.elysium).toBeUndefined();
    expect(level.thorns).toBeUndefined();
    expect(level.closure).toBeUndefined();
    expect(level.fakeGoal).toBeUndefined();
    expect(level.originitePickups).toEqual([]);
    expect(level.lmdPickups).toEqual([]);
    expect(level.sanityPickups).toEqual([]);
    expect(level.shieldPickups).toEqual([]);
    expect(level.checkpoints).toEqual([]);
    expect(level.hazards).toEqual([]);
    expect(level.decoys).toEqual([]);
    expect(level.invisibles).toEqual([]);
    expect(level.fallingTraps).toEqual([]);
    expect(level.vines).toEqual([]);
    expect(level.updrafts).toEqual([]);
    expect(level.springs).toEqual([]);
    expect(level.conveyorsRight).toEqual([]);
    expect(level.conveyorsLeft).toEqual([]);
    expect(level.originitePickups.length).toBe(0);
    const rows = WORLD_ROOM_ROW_MAP.prts_core;
    const joined = rows.join('');
    expect(joined).not.toMatch(/[O$HAK^BFITECDSG]/);
    expect((joined.match(/R/g) ?? []).length).toBe(1);
    const coreRow = rows[22];
    const coreCol = coreRow.indexOf('R');
    expect(rows[22]?.length).toBe(72);
    expect(coreCol).toBeGreaterThanOrEqual(10);
    expect(coreCol).toBeLessThanOrEqual(18);
    for (let y = 21; y <= 23; y += 1) expect(rows[y].endsWith('.')).toBe(true);
    expect(core.exits).toEqual([
      expect.objectContaining({
        id: 'east', side: 'right', targetRoom: 'lower_cargo',
        targetSpawn: { x: 48, y: 358 },
      }),
    ]);
  });

  it('guarantees safe target spawns and unblocked edge zones for every exit', () => {
    for (const room of roomList) {
      for (const exit of room.exits) {
        const target = WORLD_ROOMS[exit.targetRoom];
        expect(target).toBeDefined();
        const spawn = bodyOf(exit.targetSpawn);
        expect(spawn.x).toBeGreaterThanOrEqual(0);
        expect(spawn.y).toBeGreaterThanOrEqual(0);
        expect(spawn.x + spawn.width).toBeLessThanOrEqual(target.level.width);
        expect(spawn.y + spawn.height).toBeLessThanOrEqual(target.level.height);
        expect(target.level.solids.some((solid) => overlaps(spawn, solid))).toBe(false);
        expect(target.level.hazards.some((hazard) => overlaps(spawn, hazard))).toBe(false);
        for (const targetExit of target.exits) {
          expect(overlaps(spawn, targetExit.zone)).toBe(false);
          expect(separated(spawn, targetExit.zone, 16)).toBe(true);
        }
        expect(supportedBelow(target.level, spawn)).toBe(true);
        expect(room.level.solids.some((solid) => overlaps(solid, exit.zone))).toBe(false);

        const zone = exit.zone;
        expect(zone.x).toBeGreaterThanOrEqual(0);
        expect(zone.y).toBeGreaterThanOrEqual(0);
        expect(zone.x + zone.width).toBeLessThanOrEqual(room.level.width);
        expect(zone.y + zone.height).toBeLessThanOrEqual(room.level.height);
        if (exit.side === 'left') {
          expect(zone.x).toBe(0);
          expect(zone.width).toBe(16);
        } else if (exit.side === 'right') {
          expect(zone.x).toBe(room.level.width - 16);
          expect(zone.width).toBe(16);
        } else if (exit.side === 'top') {
          expect(zone.y).toBe(0);
          expect(zone.height).toBe(20);
        } else {
          expect(zone.y).toBe(RULES.height - 22);
          expect(zone.height).toBe(22);
        }
      }
    }
  });

  it('provides reachable landing surfaces below every top exit and keeps sunlit bottom rows empty', () => {
    const singleRise = maxRise(simulateJump());
    for (const room of roomList) {
      for (const exit of room.exits) {
        if (exit.side !== 'top') continue;
        const zone = exit.zone;
        const landing = [...room.level.solids, ...room.level.platforms].find((surface) => (
          surface.x < zone.x + zone.width
          && surface.x + surface.width > zone.x
          && surface.y > zone.y + zone.height
          && surface.y - RULES.bodyHeight - singleRise <= zone.y + zone.height
        ));
        expect(landing).toBeDefined();
      }
    }
    for (const id of ['sunlit_west', 'sunlit_bow'] as const) {
      const level = WORLD_ROOMS[id].level;
      const bottomRow: Rect = { x: 0, y: 26 * RULES.tile, width: level.width, height: RULES.tile };
      expect(level.solids.some((solid) => overlaps(solid, bottomRow))).toBe(false);
      expect(level.hazards.some((hazard) => overlaps(hazard, bottomRow))).toBe(false);
    }
  });

  it('uses an 11-tile low-ceiling open-abyss dash gate in closure_workshop and 14-tile open-abyss dash chasms later', () => {
    // 可露希尔工坊：防爆隔墙（rows 0..19，cols 60..74，下方 4 格净空）+ 11 格无底深渊（cols 62..72，176px）
    const workshop = WORLD_ROOM_ROW_MAP.closure_workshop;
    for (let r = 0; r <= 19; r += 1) {
      expect(workshop[r].slice(60, 75)).toBe('#'.repeat(15));
    }
    for (let r = 20; r <= 23; r += 1) {
      expect(workshop[r].slice(60, 75)).toBe('.'.repeat(15));
    }
    expect(workshop[24].slice(62, 73)).toBe('.'.repeat(11));
    expect(workshop[26].slice(62, 73)).toBe('.'.repeat(11));
    expect(workshop[24][61]).toBe('#');
    expect(workshop[24][73]).toBe('#');

    // 后续冲刺深渊统一为 14 格（224px）无底深渊，无底层尖刺防护盾弹跳逃课
    const openChasms: ReadonlyArray<{ roomId: RoomId; row: number; start: number }> = [
      { roomId: 'training_room', row: 24, start: 54 },
      { roomId: 'sunlit_west', row: 24, start: 74 },
      { roomId: 'sunlit_bow', row: 24, start: 74 },
    ];
    for (const { roomId, row, start } of openChasms) {
      const rows = WORLD_ROOM_ROW_MAP[roomId];
      expect(rows[row].slice(start, start + 14)).toBe('.'.repeat(14));
      expect(rows[26].slice(start, start + 14)).toBe('.'.repeat(14));
      expect(rows[row][start - 1]).not.toBe('.');
      expect(rows[row][start + 14]).not.toBe('.');
    }
  });

  it('passes full 4-layer physics validation with zero softlocks, zero fake decoys and zero clutter', () => {
    const report = validateWorld();
    expect(report.errors).toEqual([]);
    expect(report.warnings).toEqual([]);
    // base: 未救极境前可探索 5 房（含底层密道），不可越过 8 格二段跳隔墙或进入温室
    expect(new Set(report.reachableRoomsByTier.base)).toEqual(new Set<RoomId>([
      'med_corridor', 'central_hub', 'signal_shaft', 'lower_cargo', 'prts_core',
    ]));
    // dj: 拿到二段跳后可安全进出温室并到达可露希尔工坊，但物理上绝不可越过防爆隔墙冲刺通道
    expect(new Set(report.reachableRoomsByTier.dj)).toEqual(new Set<RoomId>([
      'med_corridor', 'central_hub', 'greenhouse', 'signal_shaft', 'lower_cargo', 'prts_core', 'closure_workshop',
    ]));
    expect(report.softlockedSurfacesByRoom.greenhouse.dj).toEqual([]);
    // dash: 拿到冲刺后全部 13 房、全部实体可达且零软锁
    expect(report.reachableRoomsByTier.dash).toHaveLength(13);
    for (const room of roomList) {
      expect(report.softlockedSurfacesByRoom[room.id].base).toEqual([]);
      expect(report.softlockedSurfacesByRoom[room.id].dj).toEqual([]);
      expect(report.softlockedSurfacesByRoom[room.id].dash).toEqual([]);
      expect(report.deadPlatformsByRoom[room.id]).toEqual([]);
    }
  });

  it('keeps moving platforms in bounds, clear of solids and hazards across their sweep', () => {
    for (const room of roomList) {
      for (const platform of room.movingPlatforms ?? []) {
        expect(platform.width).toBeGreaterThan(0);
        for (let step = 0; step <= 16; step += 1) {
          const offset = Math.sin(step * 0.6 + (platform.phase ?? 0)) * platform.range;
          const rect: Rect = {
            x: platform.x + (platform.axis === 'x' ? offset : 0),
            y: platform.y + (platform.axis === 'y' ? offset : 0),
            width: platform.width,
            height: 16,
          };
          expect(rect.x).toBeGreaterThanOrEqual(0);
          expect(rect.y).toBeGreaterThanOrEqual(0);
          expect(rect.x + rect.width).toBeLessThanOrEqual(room.level.width);
          expect(rect.y + rect.height).toBeLessThanOrEqual(room.level.height);
          expect(room.level.solids.some((solid) => overlaps(rect, solid))).toBe(false);
          expect(room.level.hazards.some((hazard) => overlaps(rect, hazard))).toBe(false);
        }
      }
    }
  });

  it('validates parseRoom shapes, optional markers, checkpoint sorting and spawn overlap', () => {
    const noMarkers = SANDBOX_ROWS.map((row) => row.replace('S', '.').replace('G', '.'));
    const bare = parseRoom(noMarkers);
    expect(bare.spawn).toBeUndefined();
    expect(bare.goal).toBeUndefined();
    expect(bare.width).toBe(RULES.width);
    expect(() => parseRoom(SANDBOX_ROWS.slice(1))).toThrow('48 × 27');
    expect(() => parseRoom(SANDBOX_ROWS.map((row) => row.slice(1)))).toThrow('48 × 27');
    const badChar = [...SANDBOX_ROWS] as string[];
    badChar[0] = `X${badChar[0].slice(1)}`;
    expect(() => parseRoom(badChar)).toThrow('未实现');

    const emptyRows = Array.from({ length: 27 }, () => '.'.repeat(48));
    const checkpointRows = emptyRows.map((row, index) => (
      index === 23 ? `${'.'.repeat(5)}K${'.'.repeat(24)}K${'.'.repeat(17)}` : row
    ));
    const sorted = parseRoom(checkpointRows);
    expect(sorted.checkpoints.map((checkpoint) => checkpoint.x)).toEqual([5 * RULES.tile, 30 * RULES.tile]);

    const overlapRows = emptyRows.map((row, index) => (
      index === 23 ? `${'.'.repeat(5)}S#${row.slice(7)}` : row
    ));
    expect(() => parseRoom(overlapRows)).toThrow('出生点');
  });
});

describe('M3 multi-room run progress', () => {
  it('tracks room entry, visit flags and zone metadata without duplicates', () => {
    const start = enterRoom(createRun(), 'med_corridor', 'MED-01 · 医务室逃脱廊', 0);
    expect(createRun().currentRoomId).toBe('med_corridor');
    expect(start.visitedRooms).toEqual(['med_corridor']);
    const hub = enterRoom(start, 'central_hub', 'HUB-02 · 舰体中层枢纽', 0);
    expect(hub).toMatchObject({
      currentRoomId: 'central_hub', sectionTitle: 'HUB-02 · 舰体中层枢纽', zoneIndex: 0,
      visitedRooms: ['med_corridor', 'central_hub'],
    });
    expect(enterRoom(hub, 'central_hub', 'HUB-02 · 舰体中层枢纽', 0)).toBe(hub);
    const back = enterRoom(hub, 'med_corridor', 'MED-01 · 医务室逃脱廊', 0);
    expect(back.visitedRooms).toEqual(['med_corridor', 'central_hub']);
    const greenhouse = enterRoom(back, 'greenhouse', 'BIO-06 · 生态植物温室', 1);
    expect(greenhouse.visitedRooms).toEqual(['med_corridor', 'central_hub', 'greenhouse']);
    expect(greenhouse.visitedGreenhouse).toBe(true);
    expect(greenhouse.visitedTraining).toBe(false);
    const training = enterRoom(greenhouse, 'training_room', 'TRAIN-07 · 舰桥训练中枢', 2);
    expect(training).toMatchObject({
      currentRoomId: 'training_room', zoneIndex: 2,
      visitedGreenhouse: true, visitedTraining: true,
    });
    expect(training.visitedRooms).toEqual(['med_corridor', 'central_hub', 'greenhouse', 'training_room']);
  });

  it('collects each originite by room-qualified id once and keeps the count in sync', () => {
    const base = createRun();
    const first = collectOriginiteById(base, 'med_corridor:0');
    expect(first).toMatchObject({ originiteCount: 1, collectedOriginiteIds: ['med_corridor:0'] });
    expect(collectOriginiteById(first, 'med_corridor:0')).toBe(first);
    const second = collectOriginiteById(first, 'greenhouse:0');
    expect(second).toMatchObject({ originiteCount: 2, collectedOriginiteIds: ['med_corridor:0', 'greenhouse:0'] });
    expect(second.totalOriginite).toBe(8);
    expect(second.originiteCount).toBe(second.collectedOriginiteIds.length);
    expect(collectOriginiteById(collectOriginiteById(second, 'training_room:0'), 'training_room:0').originiteCount).toBe(3);
  });

  it('records checkpoint room and position and allows switching checkpoints', () => {
    const base = createRun();
    const lower = activateRoomCheckpoint(base, 1, 'lower_cargo', { x: 240, y: 358 });
    expect(lower).toMatchObject({
      checkpointIndex: 1,
      checkpointRoomId: 'lower_cargo', checkpointPos: { x: 240, y: 358 },
    });
    expect(activateRoomCheckpoint(lower, 1, 'lower_cargo', { x: 240, y: 358 })).toBe(lower);
    const hub = activateRoomCheckpoint(
      enterRoom(lower, 'central_hub', 'HUB-02 · 舰体中层枢纽', 0),
      0,
      'central_hub',
      { x: 640, y: 228 },
    );
    expect(hub).toMatchObject({
      checkpointIndex: 0, checkpointRoomId: 'central_hub', checkpointPos: { x: 640, y: 228 },
    });
    expect(lower).toMatchObject({ checkpointIndex: 1, checkpointRoomId: 'lower_cargo' });
    const kept = retryRun(enterRoom(hub, 'sunlit_west', 'UPPERDECK-08 · 露天阳光甲板', 2));
    expect(kept).toMatchObject({
      checkpointRoomId: 'central_hub', checkpointPos: { x: 640, y: 228 },
      currentRoomId: 'sunlit_west', visitedRooms: ['med_corridor', 'central_hub', 'sunlit_west'],
    });
  });
});

describe('M3 world physical reachability', () => {
  const wind = -RULES.windForce * 60;

  it('covers single-jump tutorial beats while locking high shortcuts behind double jump', () => {
    const single = simulateJump();
    const singleRise = maxRise(single);
    expect(singleRise).toBeGreaterThan(5 * RULES.tile);
    expect(singleRise).toBeLessThan(6 * RULES.tile);

    // 医务室教学坑为 2 格宽，单跳稳过。
    expect(travelAtRise(single, 0)).toBeGreaterThan(2 * RULES.tile + RULES.bodyWidth);
    // 医务室源石高台距地面 8 格，单跳够不到，二段跳可达。
    const shelfRise = 8 * RULES.tile;
    expect(singleRise).toBeLessThan(shelfRise);
    const doubleJump = maxRise(simulateJump({ hasDoubleJump: true, secondJumpAt: 18 }));
    expect(doubleJump).toBeGreaterThan(shelfRise);
    expect(doubleJump).toBeGreaterThan(8 * RULES.tile);
    // 底层货舱源石高台 7 格，单跳失败，二段跳可达。
    expect(singleRise).toBeLessThan(7 * RULES.tile);
    expect(doubleJump).toBeGreaterThan(7 * RULES.tile);
  });

  it('clears the signal invisible-block pit with a short hop and bonks a full jump', () => {
    const signal = WORLD_ROOMS.signal_shaft.level;
    const invisible = signal.invisibles[0];
    expect(invisible).toBeDefined();
    const standingHeadTop = 24 * RULES.tile - RULES.bodyHeight;
    const clearanceToBlock = standingHeadTop - (invisible.y + invisible.height);
    const singleShort = simulateJump({ hold1: 1 });
    expect(clearanceToBlock).toBeGreaterThan(4 * RULES.tile);
    expect(maxRise(singleShort)).toBeLessThan(clearanceToBlock);
    expect(maxRise(simulateJump())).toBeGreaterThan(clearanceToBlock);
    expect(travelAtRise(singleShort, 0)).toBeGreaterThan(3 * RULES.tile + RULES.bodyWidth);
    const sunlitInvisible = WORLD_ROOMS.sunlit_west.level.invisibles[0];
    expect(sunlitInvisible).toBeDefined();
    const windShort = simulateJump({ hold1: 1, windVx: wind });
    expect(travelAtRise(windShort, 0)).toBeGreaterThan(3 * RULES.tile);
  });

  it('blocks the low-ceiling 11-tile dash gate against double-jump-only while letting casual jump+dash clear it', () => {
    const ledgeRise = 8 * RULES.tile;
    expect(maxRise(simulateJump())).toBeLessThan(ledgeRise);
    const dj = simulateJump({ hasDoubleJump: true, secondJumpAt: 18 });
    expect(maxRise(dj)).toBeGreaterThan(ledgeRise);

    // 低净空（4 格 = 64px）下的平地水平模拟：天花板顶到 y = -38px（4*16 - 26）
    const maxHeadRise = 4 * RULES.tile - RULES.bodyHeight;
    const simTunnel = (opts: { hasDJ: boolean; hasDash: boolean; djAt: number | null; dashAt: number | null }) => {
      let state = createMovement();
      let x = 0;
      let y = 0;
      let vy = 0;
      for (let f = 0; f < 160; f += 1) {
        const isJ2 = opts.hasDJ && opts.djAt !== null && f === opts.djAt;
        const jumpHeld = f < 20 || (opts.djAt !== null && f >= opts.djAt && f < opts.djAt + 20);
        const dashPressed = opts.hasDash && opts.dashAt !== null && f === opts.dashAt;
        const res = decideMovement(
          state,
          { ...idle, right: true, jump: jumpHeld, pressed: f === 0 || isJ2, dash: dashPressed, dashPressed },
          f === 0,
          vy,
          opts.hasDJ,
          { hasDash: opts.hasDash },
        );
        state = res.state;
        if (res.dashing) {
          vy = 0;
        } else {
          vy = Math.min(res.vy + RULES.gravity * 60, RULES.maxFall * 60);
          y += vy / 60;
        }
        if (y < -maxHeadRise) {
          y = -maxHeadRise;
          if (vy < 0) vy = 0;
          state.cut = true;
          state.hold = RULES.holdFrames;
        }
        x += res.vx / 60;
        if (f > 2 && y >= 0) return x;
      }
      return x;
    };

    const gatePx = 11 * RULES.tile; // 176px
    const coyoteBonus = 4 * RULES.runSpeed + RULES.bodyWidth;
    let optimalDjUnderCeiling = 0;
    for (let secondAt = 2; secondAt <= 45; secondAt += 1) {
      optimalDjUnderCeiling = Math.max(
        optimalDjUnderCeiling,
        simTunnel({ hasDJ: true, hasDash: false, djAt: secondAt, dashAt: null }),
      );
    }
    expect(optimalDjUnderCeiling + coyoteBonus).toBeLessThan(gatePx);

    // 开启冲刺后，甚至只需“单跳+早冲刺”（无需极限二段跳时机）即可轻松通过 11 格通道
    const singleJumpDash = simTunnel({ hasDJ: false, hasDash: true, djAt: null, dashAt: 6 });
    expect(singleJumpDash + RULES.bodyWidth).toBeGreaterThan(gatePx + 12);
    // 冲刺结束下落再接二段跳（dash 占 13 帧：6..18，第 28 帧接二段跳）留有 50px+ 裕量
    const dashThenDj = simTunnel({ hasDJ: true, hasDash: true, djAt: 28, dashAt: 6 });
    expect(dashThenDj + RULES.bodyWidth).toBeGreaterThan(gatePx + 50);
  });

  it('clears 14-tile sunlit chasms with generous margin even under headwind, and halves cooldown with Destreza', () => {
    const chasmPx = 14 * RULES.tile; // 224px
    // 自然人类时机（顶点二段跳 + 顶点冲刺）在逆风下也留有充足裕量
    const naturalHeadwind = simulateJump({
      hasDoubleJump: true,
      secondJumpAt: 19,
      hasDash: true,
      dashAt: 38,
      windVx: wind,
    });
    expect(travelAtRise(naturalHeadwind, 0) + RULES.bodyWidth).toBeGreaterThan(chasmPx + 48);

    // 验证棘刺【至高之术】将冲刺冷却缩短为 RULES.destrezaDashCooldownFrames 且冲刺期间无敌
    const started = decideMovement(
      createMovement(),
      { ...idle, dashPressed: true },
      true,
      0,
      false,
      { hasDash: true, dashCooldownFrames: RULES.destrezaDashCooldownFrames },
    );
    expect(started.state.dashCooldown).toBe(RULES.destrezaDashCooldownFrames);
    expect(RULES.destrezaDashCooldownFrames).toBeLessThan(RULES.dashCooldownFrames);
    expect(isDashInvulnerable(started.state, true)).toBe(true);
    expect(isDashInvulnerable(started.state, false)).toBe(false);
    expect(isDashInvulnerable({ ...started.state, dashTimer: 0 }, true)).toBe(false);
  });
});

describe('M3 extended input and environmental movement', () => {
  it('maps W/S and ArrowDown and samples up/down state', () => {
    expect(KEY_ACTIONS).toMatchObject({
      KeyW: 'up', KeyS: 'down', ArrowDown: 'down', ArrowUp: 'jump',
    });
    const input = createInput();
    input.set('KeyW', 'up', true);
    input.set('ArrowDown', 'down', true);
    expect(input.sample()).toMatchObject({ up: true, down: true });
    input.set('KeyW', 'up', false);
    expect(input.sample()).toMatchObject({ up: false, down: true });
    input.clear();
    expect(input.sample()).toEqual(idle);
  });

  it('grabs, climbs, jumps and dashes on vines', () => {
    const grabbed = decideMovement(
      { ...createMovement(), airJumpUsed: true, airDashUsed: true, coyote: 4, hold: 5, cut: true },
      { ...idle, up: true },
      false,
      0,
      false,
      { onVine: true },
    );
    expect(grabbed).toMatchObject({ climbing: true, dashing: false });
    expect(grabbed.vy).toBeCloseTo(-RULES.climbSpeed * 60);
    expect(grabbed.state).toMatchObject({
      climbing: true, airJumpUsed: false, airDashUsed: false, coyote: 0, hold: 0, cut: false,
    });

    const climbing = decideMovement(
      createMovement(),
      { ...idle, down: true, right: true },
      false,
      100,
      false,
      { onVine: true },
    );
    expect(climbing).toMatchObject({ climbing: true, dashing: false });
    expect(climbing.vx).toBeCloseTo(RULES.climbHorizSpeed * 60);
    expect(climbing.vy).toBeCloseTo(RULES.climbSpeed * 60);
    expect(climbing.state.wasGrounded).toBe(false);

    const jumped = decideMovement(
      grabbed.state,
      { ...idle, jump: true, pressed: true, right: true },
      false,
      0,
      false,
      { onVine: true, speedMultiplier: RULES.bootsSpeedMultiplier, windVx: 30 },
    );
    expect(jumped.climbing).toBe(false);
    expect(jumped.dashing).toBe(false);
    expect(jumped.vy).toBeCloseTo(-RULES.jump * 60);
    expect(jumped.vx).toBeCloseTo(RULES.runSpeed * RULES.bootsSpeedMultiplier * 60 + 30);
    expect(jumped.state).toMatchObject({ climbing: false, hold: 0, cut: false, buffer: 0 });

    const dashed = decideMovement(
      grabbed.state,
      { ...idle, dashPressed: true },
      false,
      0,
      false,
      { onVine: true, hasDash: true },
    );
    expect(dashed).toMatchObject({ climbing: false, dashing: true });
    expect(dashed.state.climbing).toBe(false);
    expect(dashed.vy).toBe(0);
    expect(Math.abs(dashed.vx)).toBeCloseTo(RULES.dashSpeed * 60);

    const released = decideMovement(grabbed.state, idle, false, 0, false, { onVine: false });
    expect(released).toMatchObject({ climbing: false, dashing: false });
    expect(released.state.climbing).toBe(false);
  });

  it('applies updraft lift, conveyor and speed multipliers', () => {
    const lift = decideMovement(createMovement(), idle, false, 0, false, { inUpdraft: true });
    expect(lift.vy).toBeCloseTo(-RULES.updraftAccel * 60);

    const boosted = decideMovement(
      createMovement(),
      { ...idle, up: true },
      false,
      -400,
      false,
      { inUpdraft: true },
    );
    expect(boosted.vy).toBeCloseTo(-RULES.updraftBoostRise * 60);

    const sink = decideMovement(
      createMovement(),
      { ...idle, down: true },
      false,
      0,
      false,
      { inUpdraft: true },
    );
    expect(sink.vy).toBeGreaterThanOrEqual(0);

    const convey = decideMovement(
      createMovement(),
      idle,
      true,
      0,
      false,
      { conveyorVx: RULES.conveyorSpeed * 60, windVx: -20 },
    );
    expect(convey.vx).toBeCloseTo(RULES.conveyorSpeed * 60 - 20);

    const boots = decideMovement(
      createMovement(),
      { ...idle, right: true },
      true,
      0,
      false,
      { speedMultiplier: RULES.bootsSpeedMultiplier },
    );
    expect(boots.vx).toBeCloseTo(RULES.runSpeed * 60 * RULES.bootsSpeedMultiplier);
  });
});

describe('M3 closure shop', () => {
  it('defines streamlined utility and combat catalog items with balanced prices for fixed world LMD', () => {
    expect(SHOP_CATALOG).toHaveLength(7);
    expect(SHOP_CATALOG.map((item) => item.id)).toEqual([
      'emergency_potion', 'shield_capacitor', 'prts_radar', 'wind_boots',
      'claw_amp', 'claw_reach', 'claw_haste',
    ]);
    expect(getShopItem('emergency_potion')).toMatchObject({
      id: 'emergency_potion', code: 'SANITY-MAX', price: 120, repeatable: true, icon: 'sanity',
    });
    expect(getShopItem('shield_capacitor')).toMatchObject({
      code: 'SHIELD-CAP', price: 260, repeatable: false, icon: 'shield_cap',
    });
    expect(getShopItem('prts_radar')).toMatchObject({
      code: 'PRTS-SCAN', price: 200, repeatable: false, icon: 'prts_radar',
    });
    expect(getShopItem('wind_boots')).toMatchObject({
      code: 'MAG-PAWS', price: 260, repeatable: false, icon: 'wind_boots',
    });
    expect(getShopItem('claw_amp')).toMatchObject({
      code: 'CLAW-AMP', price: 280, repeatable: false, icon: 'claw_amp',
    });
    expect(getShopItem('claw_reach')).toMatchObject({
      code: 'CLAW-EXT', price: 260, repeatable: false, icon: 'claw_reach',
    });
    expect(getShopItem('claw_haste')).toMatchObject({
      code: 'CLAW-SPD', price: 240, repeatable: false, icon: 'claw_haste',
    });
    expect(new Set(SHOP_CATALOG.map((item) => item.icon)).size).toBe(SHOP_CATALOG.length);
    const permanentTotal = SHOP_CATALOG.filter((i) => !i.repeatable).reduce((sum, i) => sum + i.price, 0);
    expect(permanentTotal).toBe(1500);

    // 确保商店、通道名与剧情台词均不含打破第四面墙或剧透式游戏术语
    const metaPattern = /初见杀|防坑|避坑|需冲刺|需要冲刺|需二段跳|追捕逃命|寻极境|寻可露希尔|需冲刺寻棘刺/;
    for (const item of SHOP_CATALOG) {
      expect(item.name).not.toMatch(metaPattern);
      expect(item.desc).not.toMatch(metaPattern);
    }
    for (const room of WORLD_ROOM_LIST) {
      expect(room.title).not.toMatch(metaPattern);
      for (const exit of room.exits) {
        if (exit.hint) expect(exit.hint).not.toMatch(metaPattern);
      }
    }
    for (const lines of Object.values(STORY_TRIGGERS)) {
      for (const entry of lines) {
        expect(entry.text).not.toMatch(metaPattern);
      }
    }
    expect(Object.keys(ABILITY_UNLOCKS)).toEqual(['double_jump', 'dash', 'destreza']);
    for (const def of Object.values(ABILITY_UNLOCKS)) {
      expect(def.title.length).toBeGreaterThan(0);
      expect(def.effect.length).toBeGreaterThan(0);
      expect(def.keys.length).toBeGreaterThan(0);
    }
  });

  it('blocks owned items, full vitals and insufficient LMD in order', () => {
    const base = createRun();
    expect(canBuyShopItem(base, 'emergency_potion')).toEqual({ ok: false, reason: 'insufficient_lmd' });
    expect(canBuyShopItem({ ...base, lmd: 2000, shield: 2 }, 'emergency_potion')).toEqual({ ok: false, reason: 'full_vitals' });
    expect(canBuyShopItem({ ...base, hp: 2, lmd: 120 }, 'emergency_potion')).toEqual({ ok: true });
    expect(canBuyShopItem({ ...base, hp: 2, lmd: 119 }, 'emergency_potion')).toEqual({ ok: false, reason: 'insufficient_lmd' });
    expect(canBuyShopItem(base, 'armor_plate')).toEqual({ ok: false, reason: 'insufficient_lmd' });
    const owned = buyShopItem({ ...base, lmd: 1000 }, 'armor_plate');
    expect(owned.bought).toBe(true);
    expect(canBuyShopItem(owned.run, 'armor_plate')).toEqual({ ok: false, reason: 'already_owned' });
    const repeat = buyShopItem(owned.run, 'armor_plate');
    expect(repeat).toEqual({ run: owned.run, bought: false, reason: 'already_owned' });
  });

  it('deducts LMD and applies every shop effect', () => {
    const rich = { ...createRun(), lmd: 2000 };
    const potionDamaged = buyShopItem({ ...rich, hp: 1, shield: 0 }, 'emergency_potion');
    expect(potionDamaged).toMatchObject({ bought: true });
    expect(potionDamaged.run).toMatchObject({ lmd: 1880, hp: 3, shield: 0, purchasedShopItems: [] });
    const potionShield = buyShopItem(potionDamaged.run, 'emergency_potion');
    expect(potionShield.run).toMatchObject({ lmd: 1760, hp: 3, shield: 1, purchasedShopItems: [] });
    expect(buyShopItem(potionShield.run, 'emergency_potion').run).toMatchObject({ lmd: 1640, shield: 2 });
    expect(buyShopItem({ ...potionShield.run, lmd: 2000, shield: 2 }, 'emergency_potion')).toMatchObject({
      bought: false, reason: 'full_vitals',
    });

    const armor = buyShopItem({ ...rich, hp: 2 }, 'armor_plate');
    expect(armor.run).toMatchObject({ lmd: 1750, maxHp: 4, hp: 3, purchasedShopItems: ['armor_plate'] });

    const capacitor = buyShopItem(rich, 'shield_capacitor');
    expect(capacitor.run).toMatchObject({
      lmd: 1740, maxShield: 3, shield: 2, purchasedShopItems: ['shield_capacitor'],
    });

    const radar = buyShopItem(rich, 'prts_radar');
    expect(radar.run).toMatchObject({ lmd: 1800, hasRadar: true, purchasedShopItems: ['prts_radar'] });

    const boots = buyShopItem(rich, 'wind_boots');
    expect(boots.run).toMatchObject({ lmd: 1740, hasWindBoots: true, purchasedShopItems: ['wind_boots'] });

    const amp = buyShopItem(rich, 'claw_amp');
    expect(amp.run).toMatchObject({ lmd: 1720, hasClawAmp: true, purchasedShopItems: ['claw_amp'] });

    const reach = buyShopItem(rich, 'claw_reach');
    expect(reach.run).toMatchObject({ lmd: 1740, hasClawReach: true, purchasedShopItems: ['claw_reach'] });

    const haste = buyShopItem(rich, 'claw_haste');
    expect(haste.run).toMatchObject({ lmd: 1760, hasClawHaste: true, purchasedShopItems: ['claw_haste'] });

    expect(buyShopItem({ ...createRun(), lmd: 50, hp: 2 }, 'emergency_potion')).toEqual({
      run: { ...createRun(), lmd: 50, hp: 2 }, bought: false, reason: 'insufficient_lmd',
    });
  });
});

describe('M3 LMD pickups, discovery rewards and secret discovery', () => {
  it('adds LMD and clamps at zero', () => {
    const base = createRun();
    expect(base.lmd).toBe(100);
    expect(addLmd(base, 0)).toBe(base);
    expect(addLmd(base, 150).lmd).toBe(250);
    expect(addLmd(base, -999).lmd).toBe(0);
  });

  it('collects each LMD pickup once with default and custom amounts', () => {
    const base = createRun();
    const first = collectLmdById(base, 'med_corridor:0');
    expect(first).toMatchObject({ lmd: 250, collectedLmdIds: ['med_corridor:0'] });
    expect(collectLmdById(first, 'med_corridor:0')).toBe(first);
    const custom = collectLmdById(first, 'lower_cargo:1', 25);
    expect(custom).toMatchObject({ lmd: 275, collectedLmdIds: ['med_corridor:0', 'lower_cargo:1'] });
  });

  it('grants room discovery LMD except for prts_core and tracks secret discovery', () => {
    const start = createRun();
    const hub = enterRoom(start, 'central_hub', 'HUB-02 · 主枢纽气闸', 0);
    expect(hub).toMatchObject({
      lmd: 150,
      visitedRooms: ['med_corridor', 'central_hub'],
      currentRoomId: 'central_hub',
    });
    expect(enterRoom(hub, 'central_hub', 'HUB-02 · 主枢纽气闸', 0)).toBe(hub);
    const core = enterRoom(hub, 'prts_core', 'PRTS-00 · 底层核心', 0);
    expect(core).toMatchObject({
      lmd: 150,
      currentRoomId: 'prts_core',
      visitedRooms: ['med_corridor', 'central_hub', 'prts_core'],
      discoveredPrtsCore: false,
    });
    const discovered = markPrtsCoreDiscovered(core);
    expect(discovered.discoveredPrtsCore).toBe(true);
    expect(markPrtsCoreDiscovered(discovered)).toBe(discovered);
  });

  it('grants operator LMD bonuses once and respects expanded maxShield', () => {
    const base = createRun();
    const dj = unlockDoubleJump(base);
    expect(dj).toMatchObject({ lmd: 250, hasDoubleJump: true, rescuedElysium: true });
    expect(unlockDoubleJump(dj)).toBe(dj);
    const gear = unlockClosureGear(base);
    expect(gear).toMatchObject({ lmd: 250, hasDash: true, metClosure: true });
    expect(unlockClosureGear(gear)).toBe(gear);
    const thorns = markThornsMet(base);
    expect(thorns).toMatchObject({ lmd: 250, metThorns: true, maxHp: 4, hp: 4 });
    expect(markThornsMet(thorns)).toBe(thorns);

    const expanded = { ...base, maxShield: 3, shield: 2 };
    expect(healOrShield(expanded)).toMatchObject({ granted: 'shield' });
    expect(healOrShield(expanded).run.shield).toBe(3);
    expect(grantShield(expanded).shield).toBe(3);
    expect(unlockClosureGear(expanded).shield).toBe(3);
    expect(markThornsMet(expanded).shield).toBe(3);
  });
});

describe('M3 environmental tile parsers', () => {
  it('parses vines, updrafts, springs, conveyors, LMD and prtsCore', () => {
    const rows = Array.from({ length: 27 }, (_, y) => (
      y === 0 || y === 26 ? '#'.repeat(48) : `#${'.'.repeat(46)}#`
    ));
    const put = (row: number, col: number, ch: string) => {
      rows[row] = `${rows[row].slice(0, col)}${ch}${rows[row].slice(col + 1)}`;
    };
    put(24, 2, 'S');
    put(1, 5, 'V');
    put(1, 7, 'U');
    put(1, 9, 'P');
    put(1, 11, '>');
    put(1, 13, '<');
    put(1, 15, '$');
    put(24, 20, 'G');
    put(2, 30, 'R');
    put(2, 35, 'R');
    expect(() => parseLevel(rows)).toThrow('PRTS 核心点必须唯一');
    rows[2] = `${rows[2].slice(0, 35)}.${rows[2].slice(36)}`;
    const level = parseLevel(rows);
    expect(level.vines).toEqual([{ x: 5 * RULES.tile, y: RULES.tile, width: RULES.tile, height: RULES.tile }]);
    expect(level.updrafts).toHaveLength(1);
    expect(level.springs).toHaveLength(1);
    expect(level.conveyorsRight).toHaveLength(1);
    expect(level.conveyorsLeft).toHaveLength(1);
    expect(level.lmdPickups).toHaveLength(1);
    expect(level.prtsCore).toEqual({ x: 30 * RULES.tile, y: 2 * RULES.tile, width: RULES.tile, height: RULES.tile });
    expect(level.spawn).toEqual({
      x: 2 * RULES.tile + (RULES.tile - RULES.bodyWidth) / 2,
      y: 24 * RULES.tile + RULES.tile - RULES.bodyHeight,
    });
    expect(level.goal).toBeDefined();
  });
});

describe('M3 room dimensions and sunlit floor clearance', () => {
  it('matches exact column widths and leaves sunlit floor rows clear', () => {
    const widths: Record<RoomId, number> = {
      med_corridor: 72,
      central_hub: 96,
      greenhouse: 104,
      signal_shaft: 104,
      lower_cargo: 96,
      closure_workshop: 104,
      reactor_conduit: 100,
      command_deck: 104,
      training_room: 104,
      pipeway: 104,
      sunlit_west: 112,
      sunlit_bow: 112,
      prts_core: 72,
    };
    for (const room of WORLD_ROOM_LIST) {
      const rows = WORLD_ROOM_ROW_MAP[room.id];
      expect(rows).toHaveLength(27);
      for (const row of rows) expect(row).toHaveLength(widths[room.id]);
    }
    expect(WORLD_ROOM_ROW_MAP.sunlit_west[26]).toBe('.'.repeat(112));
    expect(WORLD_ROOM_ROW_MAP.sunlit_bow[26]).toBe('.'.repeat(112));
    expect(WORLD_ROOMS.sunlit_west.hasWind).toBe(true);
    expect(WORLD_ROOMS.sunlit_bow.hasWind).toBe(true);
  });

  it('keeps lower_cargo secret tunnel rows open at the false wall', () => {
    const rows = WORLD_ROOM_ROW_MAP.lower_cargo;
    for (const y of [21, 22, 23]) expect(rows[y][0]).toBe('.');
  });
});

describe('M3 audio plan and equal-power crossfade', () => {
  it('maps every room theme to an appropriate PRTS BGM zone and silences prts_core', () => {
    expect(getRoomBgmTrack('infirmary')).toBe('rhodes');
    expect(getRoomBgmTrack('interior')).toBe('rhodes');
    expect(getRoomBgmTrack('hangar')).toBe('rhodes');
    expect(getRoomBgmTrack('greenhouse')).toBe('greenhouse');
    expect(getRoomBgmTrack('cargo')).toBe('facility');
    expect(getRoomBgmTrack('pipeway')).toBe('facility');
    expect(getRoomBgmTrack('workshop')).toBe('shop');
    expect(getRoomBgmTrack('command')).toBe('command');
    expect(getRoomBgmTrack('training')).toBe('command');
    expect(getRoomBgmTrack('sunlit')).toBe('sunlit');
    expect(getRoomBgmTrack('prts_core')).toBe('silence');
    for (const room of WORLD_ROOM_LIST) {
      const track = getRoomBgmTrack(room.theme);
      const vol = getTrackBaseVolume(track);
      if (room.id === 'prts_core') expect(vol).toBe(0);
      else expect(vol).toBeGreaterThan(0);
    }
  });

  it('uses an equal-power crossfade curve that keeps total energy constant', () => {
    expect(computeCrossfadeGains(0)).toEqual({ outGain: 1, inGain: 0 });
    const end = computeCrossfadeGains(1);
    expect(end.outGain).toBeCloseTo(0, 6);
    expect(end.inGain).toBeCloseTo(1, 6);
    for (const t of [0.1, 0.25, 0.5, 0.75, 0.9]) {
      const { outGain, inGain } = computeCrossfadeGains(t);
      expect(outGain * outGain + inGain * inGain).toBeCloseTo(1, 6);
    }
    expect(computeCrossfadeGains(-0.5)).toEqual({ outGain: 1, inGain: 0 });
    expect(computeCrossfadeGains(1.5).inGain).toBeCloseTo(1, 6);
  });
});

describe('M3 LDtk 1.5.3 world pipeline', () => {
  it('validates rhodes-world.ldtk layers, global UID uniqueness and 100% round-trip fidelity', () => {
    const project = JSON.parse(rhodesWorldRaw) as ReturnType<typeof serializeWorldToLdtk>;
    expect(project.jsonVersion).toBe('1.5.3');
    expect(project.worldLayout).toBe('Free');
    expect(project.defs.layers.map((layer) => layer.identifier)).toEqual([
      'Combat_Reserved', 'Entities', 'Terrain',
    ]);
    expect(project.defs.entities.map((entity) => entity.identifier)).toEqual(
      expect.arrayContaining(['EnemyPatrol', 'Turret', 'ArenaGate', 'MovingPlatform', 'Exit', 'Spawn', 'Goal']),
    );

    const uids = [
      ...project.defs.layers.map((l) => l.uid),
      ...project.defs.entities.map((e) => e.uid),
      ...project.defs.entities.flatMap((e) => e.fieldDefs.map((f) => f.uid)),
      ...project.defs.levelFields.map((f) => f.uid),
      ...project.levels.map((l) => l.uid),
    ];
    expect(new Set(uids).size).toBe(uids.length);
    expect(project.nextUid).toBeGreaterThan(Math.max(...uids));

    const reserialized = serializeWorldToLdtk(WORLD_ROOM_LIST, WORLD_ROOM_ROW_MAP);
    const reloaded = loadLdtkWorld(reserialized);
    expect(reloaded.rowMap).toEqual(WORLD_ROOM_ROW_MAP);
    expect(reloaded.rooms).toEqual(WORLD_ROOMS);

    // 12 房整活与缓冲分配校验：主秀房携带对应积木，枢纽/隐藏房保持纯粹无干扰，正式房不再放重复 SAFE 方块
    expect(WORLD_ROOMS.med_corridor.enemies?.map((e) => e.kind)).toEqual(['slug']);
    expect(WORLD_ROOMS.med_corridor.pranks?.dropFloors).toHaveLength(1);
    expect(WORLD_ROOMS.med_corridor.pranks?.killerProps).toHaveLength(0);
    expect(WORLD_ROOMS.central_hub.enemies).toBeUndefined();
    expect(WORLD_ROOMS.prts_core.enemies).toBeUndefined();
    expect(WORLD_ROOMS.signal_shaft.enemies?.map((e) => e.kind)).toEqual(['prank_slug']);
    expect(WORLD_ROOMS.greenhouse.mimics?.map((m) => m.kind)).toEqual(['mimic_crate']);
    expect(WORLD_ROOMS.greenhouse.pranks).toBeUndefined();
    expect(WORLD_ROOMS.lower_cargo.enemies?.map((e) => e.kind)).toEqual(['bomb_slug', 'bomb_slug']);
    expect(WORLD_ROOMS.lower_cargo.mimics?.map((m) => m.kind)).toEqual(['mimic_crate']);
    expect(WORLD_ROOMS.closure_workshop.mimics?.map((m) => m.kind)).toEqual(['runaway_sanity']);
    expect(WORLD_ROOMS.pipeway.enemies?.map((e) => e.kind)).toEqual(['slug']);
    expect(WORLD_ROOMS.pipeway.mimics?.map((m) => m.kind)).toEqual(['mimic_crate']);
    expect(WORLD_ROOMS.reactor_conduit.drones).toHaveLength(1);
    expect(WORLD_ROOMS.command_deck.mimics?.map((m) => m.kind)).toEqual(['fake_checkpoint']);
    expect(WORLD_ROOMS.command_deck.pranks?.popupSpikes).toHaveLength(1);
    expect(WORLD_ROOMS.command_deck.pranks?.flyingSpikes).toHaveLength(1);
    expect(WORLD_ROOMS.training_room.drones).toHaveLength(1);
    expect(WORLD_ROOMS.training_room.mimics?.map((m) => m.kind)).toEqual(['mimic_crate']);
    expect(WORLD_ROOMS.sunlit_west.enemies?.map((e) => e.kind)).toEqual(['bomb_slug']);
    expect(WORLD_ROOMS.sunlit_west.mimics?.map((m) => m.kind)).toEqual(['fake_checkpoint']);
    expect(WORLD_ROOMS.sunlit_west.pranks?.killerProps).toHaveLength(0);
    expect(WORLD_ROOMS.sunlit_west.pranks?.flyingSpikes).toHaveLength(1);
    expect(WORLD_ROOMS.sunlit_bow.enemies?.map((e) => e.kind)).toEqual(['prank_slug']);
    expect(WORLD_ROOMS.sunlit_bow.drones).toHaveLength(1);
  });

  it('refills HP and shield at checkpoints and runs the Kaltsit chase finale cleanly', () => {
    const hurt = { ...createRun(), hp: 1, shield: 0 };
    expect(refillAtCheckpoint(hurt)).toMatchObject({ hp: 3, shield: 1 });
    const fullWithTwoShields = { ...createRun(), hp: 3, shield: 2 };
    expect(refillAtCheckpoint(fullWithTwoShields)).toBe(fullWithTwoShields);

    let chase = createChaseState(80);
    expect(chase).toMatchObject({ active: true, timeLeftMs: CHASE_RULES.durationMs, caught: false, timedOut: false });
    chase = stepChase(chase, 200, 1000);
    expect(chase.chaseX).toBeGreaterThan(80 + CHASE_RULES.startOffsetPx);
    expect(chase.timeLeftMs).toBe(CHASE_RULES.durationMs - 1000);
    const caught = stepChase({ ...chase, chaseX: 190 }, 200, 100);
    expect(caught.caught).toBe(true);

    expect(CHASE_CORRIDOR.rows).toHaveLength(27);
    expect(CHASE_CORRIDOR.rows[0]).toHaveLength(120);
    expect(CHASE_CORRIDOR.room.level.spawn).toBeDefined();
    expect(CHASE_CORRIDOR.room.level.goal).toBeDefined();
    expect(CHASE_CORRIDOR.room.mimics?.map((m) => m.kind)).toEqual(['fake_checkpoint']);
    expect(CHASE_CORRIDOR.room.pranks?.dropFloors).toHaveLength(2);
    expect(CHASE_CORRIDOR.room.pranks?.killerProps).toHaveLength(0);
    expect(CHASE_CORRIDOR.room.pranks?.popupSpikes).toHaveLength(1);
    expect(CHASE_CORRIDOR.room.pranks?.flyingSpikes).toHaveLength(1);
  });
});

describe('M3 light combat and Gym Warehouse', () => {
  it('supports KeyJ/KeyC attack input and triggers downward pogo only when airborne with down held', () => {
    expect(KEY_ACTIONS).toMatchObject({ KeyJ: 'attack', KeyC: 'attack' });
    const input = createInput();
    input.set('KeyJ', 'attack', true);
    expect(input.sample()).toMatchObject({ attack: true, attackPressed: true });
    expect(input.sample()).toMatchObject({ attack: true, attackPressed: false });

    const groundSlash = stepCombat(createCombatState(), { attackPressed: true, down: true, grounded: true, facing: 1 });
    expect(groundSlash.justStarted).toBe(true);
    expect(groundSlash.dir).toBe('right');

    const airHoriz = stepCombat(createCombatState(), { attackPressed: true, down: false, grounded: false, facing: -1 });
    expect(airHoriz.dir).toBe('left');

    const airPogo = stepCombat(createCombatState(), { attackPressed: true, down: true, grounded: false, facing: 1 });
    expect(airPogo.justStarted).toBe(true);
    expect(airPogo.dir).toBe('down');
    expect(airPogo.state.activeFrames).toBe(COMBAT_RULES.slashActiveFrames);
    // 冷却期间拒绝连续触发；装配高频攻速道具后冷却从 16 帧缩短至 8 帧
    const blocked = stepCombat(airPogo.state, { attackPressed: true, down: true, grounded: false, facing: 1 });
    expect(blocked.justStarted).toBe(false);
    const fast = stepCombat(createCombatState(), {
      attackPressed: true, down: false, grounded: true, facing: 1,
      cooldownFrames: COMBAT_RULES.fastSlashCooldownFrames,
    });
    expect(fast.state.cooldownFrames).toBe(COMBAT_RULES.fastSlashCooldownFrames);
    expect(fast.state.cooldownFrames).toBeLessThan(COMBAT_RULES.slashCooldownFrames);

    // 装配晶簇延伸刃后，攻击判定框面积按 extendedRangeMultiplier 同步放大
    const sampleRect: Rect = { x: 100, y: 300, width: RULES.bodyWidth, height: RULES.bodyHeight };
    const normalBox = getSlashHitbox(sampleRect, fast.state, 1)!;
    const extendedBox = getSlashHitbox(sampleRect, fast.state, COMBAT_RULES.extendedRangeMultiplier)!;
    expect(extendedBox.width).toBeGreaterThan(normalBox.width);
    expect(extendedBox.height).toBeGreaterThan(normalBox.height);

    // 装配源石晶爪增幅器后，2 血源石虫可一爪秒杀
    const ampSlug = createPatrolEnemy({ id: 'slug_amp', kind: 'slug', x: 122, y: 310, minX: 100, maxX: 200 });
    const ampHit = resolveSlashOnEnemies(fast.state, sampleRect, [ampSlug], { damageBonus: 1 });
    expect(ampHit.defeatedCount).toBe(1);
    expect(ampHit.enemies[0].alive).toBe(false);
  });

  it('resolves slash hits, pogo bounce, prank slug surge and gym auto-respawn', () => {
    const slug = createPatrolEnemy({ id: 'slug_1', kind: 'slug', x: 200, y: 368, minX: 160, maxX: 260 });
    const prank = createPatrolEnemy({ id: 'slug_2', kind: 'prank_slug', x: 300, y: 368, minX: 260, maxX: 380 });
    const playerAbove: Rect = { x: 202, y: 340, width: RULES.bodyWidth, height: RULES.bodyHeight };
    const pogoState = stepCombat(createCombatState(), { attackPressed: true, down: true, grounded: false, facing: 1 }).state;
    expect(getSlashHitbox(playerAbove, pogoState)).not.toBeNull();

    const firstHit = resolveSlashOnEnemies(pogoState, playerAbove, [slug]);
    expect(firstHit.hitCount).toBe(1);
    expect(firstHit.pogoTriggered).toBe(true);
    expect(firstHit.pogoVy).toBe(COMBAT_RULES.pogoBounceVy);
    expect(firstHit.enemies[0].hp).toBe(1);
    // 同一次挥击内不会重复扣血
    const dedup = resolveSlashOnEnemies(firstHit.state, playerAbove, firstHit.enemies);
    expect(dedup.hitCount).toBe(0);

    // 第二击击败并在 Gym 模式下 180 帧后自动重生
    const killState = stepCombat(createCombatState(), { attackPressed: true, down: false, grounded: true, facing: 1 }).state;
    const playerLeft: Rect = { x: 180, y: 358, width: RULES.bodyWidth, height: RULES.bodyHeight };
    const killed = resolveSlashOnEnemies(killState, playerLeft, firstHit.enemies);
    expect(killed.defeatedCount).toBe(1);
    expect(killed.enemies[0].alive).toBe(false);
    let respawning = killed.enemies[0];
    for (let f = 0; f < COMBAT_RULES.enemyRespawnFrames; f += 1) {
      respawning = stepPatrolEnemy(respawning, playerLeft, 1 / 60, true);
    }
    expect(respawning.alive).toBe(true);
    expect(respawning.hp).toBe(respawning.maxHp);

    // 整活源石虫在玩家靠近同层 96px 内触发加速突进
    const nearPlayer: Rect = { x: 240, y: 358, width: RULES.bodyWidth, height: RULES.bodyHeight };
    const surged = stepPatrolEnemy(prank, nearPlayer, 1 / 60, true);
    expect(surged.prankTriggered).toBe(true);
    expect(Math.abs(surged.vx)).toBeGreaterThan(100);
  });

  it('supports bomb_slug fuse/punt/blast and ClosureDrone orb deflect + pogo bounce', () => {
    const bomb = createPatrolEnemy({ id: 'bomb_1', kind: 'bomb_slug', x: 240, y: 368, minX: 180, maxX: 320 });
    const near: Rect = { x: 190, y: 358, width: RULES.bodyWidth, height: RULES.bodyHeight };
    const primed = stepPatrolEnemy(bomb, near, 1 / 60, true);
    expect(primed.fuseFrames).toBe(COMBAT_RULES.bombFuseFrames);

    // 水平挥击可把自爆虫拍远，不直接自爆
    const slashRight = stepCombat(createCombatState(), { attackPressed: true, down: false, grounded: true, facing: 1 }).state;
    const punted = resolveSlashOnEnemies(slashRight, { x: 222, y: 358, width: RULES.bodyWidth, height: RULES.bodyHeight }, [bomb]);
    expect(punted.enemies[0].alive).toBe(true);
    expect(punted.enemies[0].fuseFrames).toBe(COMBAT_RULES.bombFuseFrames);
    expect(punted.enemies[0].vx).toBe(COMBAT_RULES.bombPuntVx);

    // 引信归零触发范围爆炸
    let ticking = primed;
    for (let f = 0; f < COMBAT_RULES.bombFuseFrames; f += 1) {
      ticking = stepPatrolEnemy(ticking, near, 1 / 60, true);
    }
    expect(ticking.alive).toBe(false);
    expect(ticking.blastFrames).toBe(COMBAT_RULES.bombBlastFrames);
    expect(isPlayerInBlast(ticking, { x: ticking.blastX - 10, y: ticking.blastY - 10, width: 16, height: 16 })).toBe(true);
    expect(isPlayerInBlast(markBlastHitPlayer(ticking), { x: ticking.blastX - 10, y: ticking.blastY - 10, width: 16, height: 16 })).toBe(false);

    // 可露希尔无人机充能发射能量弹，并支持水平弹反击毁无人机与下劈借力
    let drones = [createClosureDrone({ id: 'drone_1', x: 420, y: 260, minX: 380, maxX: 480, fireIntervalFrames: 20 })];
    let orbs: ReturnType<typeof stepProjectiles> = [];
    let seq = 0;
    const targetPlayer: Rect = { x: 340, y: 358, width: RULES.bodyWidth, height: RULES.bodyHeight };
    for (let f = 0; f < 50 && orbs.length === 0; f += 1) {
      const step = stepClosureDrones(drones, targetPlayer, 1 / 60, true, seq);
      drones = step.drones;
      seq = step.nextOrbSeq;
      orbs = [...orbs, ...step.spawnedOrbs];
    }
    expect(orbs.length).toBe(1);
    expect(orbs[0].owner).toBe('enemy');

    const parryPlayer: Rect = { x: orbs[0].x - 24, y: orbs[0].y - 10, width: RULES.bodyWidth, height: RULES.bodyHeight };
    const parrySlash = stepCombat(createCombatState(), { attackPressed: true, down: false, grounded: true, facing: 1 }).state;
    const deflected = resolveSlashOnDronesAndOrbs(parrySlash, parryPlayer, drones, orbs);
    expect(deflected.deflectedOrbCount).toBe(1);
    expect(deflected.orbs[0].owner).toBe('player');

    // 将弹反后的光球直接移至无人机坐标，一击报废
    const hittingOrb = [{ ...deflected.orbs[0], x: drones[0].x + 12, y: drones[0].y + 8 }];
    const impact = resolvePlayerOrbsOnTargets(hittingOrb, drones, []);
    expect(impact.defeatedCount).toBe(1);
    expect(impact.drones[0].alive).toBe(false);
    expect(impact.orbs).toHaveLength(0);

    // 空中下劈能量弹触发 Pogo 弹跳
    const pogoOrb = [{ ...orbs[0], x: 352, y: 386 }];
    const pogoSlash = stepCombat(createCombatState(), { attackPressed: true, down: true, grounded: false, facing: 1 }).state;
    const pogoRes = resolveSlashOnDronesAndOrbs(pogoSlash, targetPlayer, drones, pogoOrb);
    expect(pogoRes.pogoTriggered).toBe(true);
    expect(pogoRes.pogoVy).toBe(COMBAT_RULES.pogoBounceVy);
  });

  it('steps all four Cat-Mario / I-Wanna prank traps cleanly without Phaser', () => {
    let world = createPrankWorldState({
      dropFloors: [{ id: 'df1', x: 100, y: 384, width: 48, height: 16 }],
      killerProps: [{ id: 'kp1', x: 200, y: 320, width: 24, height: 20, style: 'safe_sign' }],
      popupSpikes: [{ id: 'ps1', x: 300, y: 368, width: 32, height: 16, triggerPadX: 16, triggerPadTop: 32 }],
      flyingSpikes: [{ id: 'fs1', x: 460, y: 352, width: 16, height: 16, dir: 'left', speed: 340, triggerRect: { x: 380, y: 300, width: 32, height: 80 } }],
    });

    // 1. 诈尸塌陷地板
    const trig = triggerDropFloor(world, 'df1');
    expect(trig.justTriggered).toBe(true);
    world = trig.state;
    let dropped = false;
    for (let f = 0; f <= PRANK_RULES.dropFloorShakeFrames; f += 1) {
      const step = stepPrankWorld(world, { x: 10, y: 358, width: 16, height: 26 }, 1 / 60, 800, 432);
      world = step.state;
      if (step.events.droppedFloorIds.includes('df1')) dropped = true;
    }
    expect(dropped).toBe(true);
    expect(world.dropFloors[0].state).toBe('falling');
    expect(world.dropFloors[0].y).toBeGreaterThan(384);

    // 2. 翻脸杀手安全牌
    const propHit = stepPrankWorld(world, { x: 204, y: 322, width: 16, height: 26 }, 1 / 60, 800, 432);
    world = propHit.state;
    expect(propHit.events.revealedPropIds).toEqual(['kp1']);
    expect(propHit.events.damageSourceX).not.toBeNull();
    expect(world.killerProps[0].state).toBe('revealed');

    // 3. 诱饵突刺
    const armStep = stepPrankWorld(world, { x: 306, y: 350, width: 16, height: 26 }, 1 / 60, 800, 432);
    world = armStep.state;
    expect(armStep.events.armedPopupIds).toEqual(['ps1']);
    let extended = false;
    for (let f = 0; f <= PRANK_RULES.popupSpikeArmFrames; f += 1) {
      const s = stepPrankWorld(world, { x: 306, y: 358, width: 16, height: 26 }, 1 / 60, 800, 432);
      world = s.state;
      if (s.events.extendedPopupIds.includes('ps1')) extended = true;
    }
    expect(extended).toBe(true);
    expect(world.popupSpikes[0].state).toBe('extended');

    // 4. 横飞突袭刺
    const launchStep = stepPrankWorld(world, { x: 390, y: 340, width: 16, height: 26 }, 1 / 60, 800, 432);
    world = launchStep.state;
    expect(launchStep.events.launchedFlyingIds).toEqual(['fs1']);
    const flyStep = stepPrankWorld(world, { x: 390, y: 340, width: 16, height: 26 }, 1 / 60, 800, 432);
    expect(flyStep.state.flyingSpikes[0].x).toBeLessThan(460);

    // 5. 博士纸板立牌弹簧拳套惩罚：蓄力后朝玩家方向弹出并仅造成一次扣血
    let fakeTrap = createFakeDoctorTrap({ x: 416, y: 336, width: 16, height: 16 });
    const armed = triggerFakeDoctorTrap(fakeTrap, 396);
    expect(armed.justTriggered).toBe(true);
    expect(armed.trap).toMatchObject({ state: 'arming', dir: -1 });
    fakeTrap = armed.trap;

    const standingPlayer: Rect = { x: 382, y: 326, width: RULES.bodyWidth, height: RULES.bodyHeight };
    let punched = false;
    let hitCount = 0;
    for (let f = 0; f < FAKE_DOCTOR_TRAP_RULES.armFrames + FAKE_DOCTOR_TRAP_RULES.punchFrames + FAKE_DOCTOR_TRAP_RULES.retractFrames + 2; f += 1) {
      const step = stepFakeDoctorTrap(fakeTrap, standingPlayer);
      fakeTrap = step.trap;
      if (step.justPunched) punched = true;
      if (step.hitPlayerNow) {
        hitCount += 1;
        expect(step.damageSourceX).not.toBeNull();
      }
    }
    expect(punched).toBe(true);
    expect(hitCount).toBe(1);
    expect(fakeTrap.state).toBe('spent');
  });

  it('supports Enemy #3 mimics: mimic_crate chase/reward, runaway_sanity flee/catch, fake_checkpoint trap vs slash-expose', () => {
    const crate = createMimicCreature({ id: 'm1', kind: 'mimic_crate', x: 300, y: 364, minX: 240, maxX: 380 });
    const sanity = createMimicCreature({ id: 'm2', kind: 'runaway_sanity', x: 480, y: 366, minX: 420, maxX: 560 });
    const fakeCp = createMimicCreature({ id: 'm3', kind: 'fake_checkpoint', x: 640, y: 352, minX: 630, maxX: 650 });

    // 1. 长腿源石箱靠近惊醒并追击，两刀打碎爆 150 LMD
    const nearCrate: Rect = { x: 262, y: 358, width: RULES.bodyWidth, height: RULES.bodyHeight };
    const wakeStep = stepMimics([crate], nearCrate, false, 1 / 60, true);
    expect(wakeStep.events.wokeCrateIds).toEqual(['m1']);
    expect(wakeStep.mimics[0].state).toBe('waking');
    const slashRight = stepCombat(createCombatState(), { attackPressed: true, down: false, grounded: true, facing: 1 }).state;
    const hit1 = resolveSlashOnMimics(slashRight, { x: 280, y: 358, width: RULES.bodyWidth, height: RULES.bodyHeight }, wakeStep.mimics);
    expect(hit1.hitCount).toBe(1);
    expect(hit1.mimics[0].hp).toBe(1);
    const slash2 = stepCombat(createCombatState(), { attackPressed: true, down: false, grounded: true, facing: 1 }).state;
    const hit2 = resolveSlashOnMimics(slash2, { x: 280, y: 358, width: RULES.bodyWidth, height: RULES.bodyHeight }, hit1.mimics);
    expect(hit2.defeatedCrateCount).toBe(1);
    expect(hit2.rewardLmd).toBe(MIMIC_RULES.crateLmdReward);

    // 2. 逃跑假理智液靠近即逃跑；冲刺触碰或挥爪拍晕可抓获并回血/加币
    const nearSanity: Rect = { x: 430, y: 358, width: RULES.bodyWidth, height: RULES.bodyHeight };
    const fleeStep = stepMimics([sanity], nearSanity, false, 1 / 60, true);
    expect(fleeStep.events.fledSanityIds).toEqual(['m2']);
    expect(fleeStep.mimics[0].state).toBe('active');
    const dashCatch = stepMimics(
      fleeStep.mimics,
      { x: fleeStep.mimics[0].x, y: fleeStep.mimics[0].y, width: RULES.bodyWidth, height: RULES.bodyHeight },
      true,
      1 / 60,
      true,
    );
    expect(dashCatch.events.caughtSanityIds).toEqual(['m2']);
    expect(dashCatch.events.grantedHealOrShield).toBe(true);
    expect(dashCatch.events.rewardLmd).toBe(MIMIC_RULES.sanityLmdReward);

    // 3. 假检查点：直接碰会受伤并升空；提前挥爪则无伤识破升空
    const touchFake = stepMimics([fakeCp], { x: 636, y: 358, width: RULES.bodyWidth, height: RULES.bodyHeight }, false, 1 / 60, true);
    expect(touchFake.events.fakeCpTrappedIds).toEqual(['m3']);
    expect(touchFake.events.damageSourceX).not.toBeNull();
    expect(touchFake.mimics[0].state).toBe('rocketing');

    const slashExpose = resolveSlashOnMimics(
      stepCombat(createCombatState(), { attackPressed: true, down: false, grounded: true, facing: 1 }).state,
      { x: 618, y: 358, width: RULES.bodyWidth, height: RULES.bodyHeight },
      [fakeCp],
    );
    expect(slashExpose.exposedFakeCpCount).toBe(1);
    expect(slashExpose.mimics[0].state).toBe('rocketing');
    expect(slashExpose.mimics[0].exposedBySlash).toBe(true);
  });

  it('loads gym-warehouse.ldtk with 13 playable zones including C2, T2 and C3 mimics', () => {
    expect(RULES.springJump).toBeGreaterThan(RULES.maxFall);
    expect(GYM_WAREHOUSE.rows).toHaveLength(27);
    expect(GYM_WAREHOUSE.rows[0]).toHaveLength(272);
    expect(GYM_ZONES).toHaveLength(13);
    expect(GYM_ZONES.map((z) => z.id)).toEqual(['A1', 'A2', 'A3', 'A4', 'B1', 'B2', 'B3', 'B4', 'C1', 'T1', 'C2', 'T2', 'C3']);
    expect(GYM_WAREHOUSE.rows[16].slice(76, 84)).toBe('========');
    expect(GYM_WAREHOUSE.enemies).toHaveLength(3);
    expect(GYM_WAREHOUSE.enemies.map((e) => e.kind)).toEqual(['slug', 'prank_slug', 'bomb_slug']);
    expect(GYM_WAREHOUSE.drones).toHaveLength(1);
    expect(GYM_WAREHOUSE.mimics).toHaveLength(3);
    expect(GYM_WAREHOUSE.mimics.map((m) => m.kind)).toEqual(['mimic_crate', 'runaway_sanity', 'fake_checkpoint']);
    expect(GYM_WAREHOUSE.pranks.dropFloors).toHaveLength(1);
    expect(GYM_WAREHOUSE.pranks.killerProps).toHaveLength(1);
    expect(GYM_WAREHOUSE.pranks.popupSpikes).toHaveLength(1);
    expect(GYM_WAREHOUSE.pranks.flyingSpikes).toHaveLength(2);
    expect(GYM_WAREHOUSE.room.level.invisibles.length).toBeGreaterThanOrEqual(1);
    expect(GYM_WAREHOUSE.room.level.fallingTraps.length).toBeGreaterThanOrEqual(1);
    expect(GYM_WAREHOUSE.room.level.fakeGoal).toBeDefined();
    for (const zone of GYM_ZONES) {
      const body: Rect = { x: zone.x, y: zone.y, width: RULES.bodyWidth, height: RULES.bodyHeight };
      expect(GYM_WAREHOUSE.room.level.solids.some((s) => overlaps(body, s))).toBe(false);
      expect(GYM_WAREHOUSE.room.level.hazards.some((h) => overlaps(body, h))).toBe(false);
    }
  });

  it('switches M3 cat animation to attack and pogo frames while slashing', () => {
    const base = createCatAnimState();
    const slashRight = updateCatAnim(base, {
      vx: 0,
      vy: 0,
      grounded: true,
      justLanded: false,
      justAirJumped: false,
      completed: false,
      dtMs: 16.67,
      attackDir: 'right',
    });
    expect(slashRight.anim).toBe('attack');
    expect(slashRight.facing).toBe(1);

    const slashLeft = updateCatAnim(slashRight, {
      vx: 40,
      vy: 0,
      grounded: true,
      justLanded: false,
      justAirJumped: false,
      completed: false,
      dtMs: 16.67,
      attackDir: 'left',
    });
    expect(slashLeft.anim).toBe('attack');
    expect(slashLeft.facing).toBe(-1);

    const pogo = updateCatAnim(slashLeft, {
      vx: 0,
      vy: 140,
      grounded: false,
      justLanded: false,
      justAirJumped: false,
      completed: false,
      dtMs: 16.67,
      attackDir: 'down',
    });
    expect(pogo.anim).toBe('pogo');

    const backToFall = updateCatAnim(pogo, {
      vx: 0,
      vy: 140,
      grounded: false,
      justLanded: false,
      justAirJumped: false,
      completed: false,
      dtMs: 16.67,
      attackDir: null,
    });
    expect(backToFall.anim).toBe('jump_fall');
  });
});

describe('PRTS Core secret high-difficulty Boss', () => {
  it('awakens from dormant, runs all 6 danmaku patterns, supports slash/pogo/parry-orb counter, phases and defeat', () => {
    expect(getTrackBaseVolume('boss_luanxu')).toBeGreaterThan(0);
    expect(getRoomBgmTrack('prts_core')).toBe('silence');
    // 三个阶段血量严格递增：P1(8) < P2(12) < P3(16)，总计 36 HP
    expect(PRTS_BOSS_RULES.phase1Hp).toBeLessThan(PRTS_BOSS_RULES.phase2Hp);
    expect(PRTS_BOSS_RULES.phase2Hp).toBeLessThan(PRTS_BOSS_RULES.phase3Hp);
    expect(PRTS_BOSS_RULES.phase1Hp + PRTS_BOSS_RULES.phase2Hp + PRTS_BOSS_RULES.phase3Hp).toBe(PRTS_BOSS_RULES.maxHp);
    expect(getPrtsBossPhaseForHp(PRTS_BOSS_RULES.maxHp)).toBe(1);
    expect(getPrtsBossPhaseForHp(PRTS_BOSS_RULES.phase2Threshold)).toBe(2);
    expect(getPrtsBossPhaseForHp(PRTS_BOSS_RULES.phase3Threshold)).toBe(3);

    let boss = createPrtsBoss(232, 314, false);
    expect(boss.mode).toBe('dormant');
    expect(boss.hp).toBe(PRTS_BOSS_RULES.maxHp);

    boss = awakenPrtsBoss(boss);
    expect(boss.mode).toBe('awakening');
    const safePlayer: Rect = { x: 64, y: 358, width: RULES.bodyWidth, height: RULES.bodyHeight };
    let enteredFight = false;
    for (let f = 0; f < PRTS_BOSS_RULES.awakeningFrames + 2; f += 1) {
      const step = stepPrtsBoss(boss, safePlayer, 1 / 60, true);
      boss = step.boss;
      if (step.events.justEnteredFighting) enteredFight = true;
    }
    expect(enteredFight).toBe(true);
    expect(boss.mode).toBe('fighting');

    // 验证 6 种弹幕模式都能产出预期子弹 / 激光 / 定时十字爆裂雷
    const allPatterns: readonly PrtsBossPattern[] = [
      'aimed_lance_volley',
      'diamond_ring_burst',
      'cross_laser_grid',
      'spiral_bloom',
      'curtain_rain',
      'orbit_sweep_dive',
    ];
    for (const pat of allPatterns) {
      let testBoss: PrtsBossState = {
        ...boss,
        phase: 2,
        pattern: pat,
        patternFrames: 0,
        recoveryFrames: 0,
        bullets: [],
        lasers: [],
      };
      let producedBullets = 0;
      let producedLasers = 0;
      let mineBoom = false;
      for (let f = 0; f < 170; f += 1) {
        const res = stepPrtsBoss(testBoss, safePlayer, 1 / 60, true);
        testBoss = res.boss;
        producedBullets = Math.max(producedBullets, testBoss.bullets.length);
        producedLasers = Math.max(producedLasers, testBoss.lasers.length);
        if (res.events.mineExploded) mineBoom = true;
      }
      if (pat === 'cross_laser_grid') {
        expect(producedLasers).toBeGreaterThan(0);
      } else {
        expect(producedBullets).toBeGreaterThan(0);
      }
      if (pat === 'orbit_sweep_dive') {
        expect(mineBoom).toBe(true);
      }
    }

    // 验证空中下劈 Pogo 命中 Boss 扣血并触发弹跳
    const pogoCombat = stepCombat(createCombatState(), { attackPressed: true, down: true, grounded: false, facing: 1 }).state;
    const aboveBoss: Rect = {
      x: boss.x - RULES.bodyWidth / 2,
      y: boss.y - boss.hitHeight / 2 - RULES.bodyHeight + 6,
      width: RULES.bodyWidth,
      height: RULES.bodyHeight,
    };
    const pogoRes = resolveSlashOnPrtsBoss(pogoCombat, aboveBoss, boss);
    expect(pogoRes.hitBoss).toBe(true);
    expect(pogoRes.pogoTriggered).toBe(true);
    expect(pogoRes.pogoVy).toBe(COMBAT_RULES.pogoBounceVy);
    expect(pogoRes.boss.hp).toBe(PRTS_BOSS_RULES.maxHp - PRTS_BOSS_RULES.pogoDamage);

    // 验证挥爪弹反可弹反核弹并回轰 Boss 造成高额伤害
    const withParryOrb = {
      ...pogoRes.boss,
      bullets: [{
        id: 'parry_test_1',
        kind: 'parry_orb' as const,
        owner: 'boss' as const,
        x: 200,
        y: 356,
        vx: -120,
        vy: 0,
        radius: 9,
        deflectable: true,
        lifeFrames: 180,
        ageFrames: 0,
      }],
    };
    const slashRight = stepCombat(createCombatState(), { attackPressed: true, down: false, grounded: true, facing: 1 }).state;
    const deflectRes = resolveSlashOnPrtsBoss(
      slashRight,
      { x: 174, y: 344, width: RULES.bodyWidth, height: RULES.bodyHeight },
      withParryOrb,
    );
    expect(deflectRes.deflectedCount).toBe(1);
    expect(deflectRes.boss.bullets[0].kind).toBe('counter_bolt');
    expect(deflectRes.boss.bullets[0].owner).toBe('player');

    let counterBoss = deflectRes.boss;
    let counterHit = false;
    for (let f = 0; f < 90; f += 1) {
      const s = stepPrtsBoss(counterBoss, safePlayer, 1 / 60, true);
      counterBoss = s.boss;
      if (s.events.counterHitBoss) { counterHit = true; break; }
    }
    expect(counterHit).toBe(true);
    expect(counterBoss.hp).toBe(pogoRes.boss.hp - PRTS_BOSS_RULES.counterOrbDamage);

    // 验证阶段切换（进入 phase_shift 并清屏弹幕，且掉落 1 加血 + 1 加护盾补给道具）与最终击破碎裂
    const nearP2 = { ...boss, hp: PRTS_BOSS_RULES.phase2Threshold + 1 };
    const slashP2 = stepCombat(createCombatState(), { attackPressed: true, down: false, grounded: true, facing: 1 }).state;
    const hitP2 = resolveSlashOnPrtsBoss(
      slashP2,
      { x: nearP2.x - nearP2.hitWidth / 2 - 20, y: nearP2.y - 10, width: RULES.bodyWidth, height: RULES.bodyHeight },
      nearP2,
      { damageBonus: 1 },
    );
    expect(hitP2.enteredPhase).toBe(2);
    expect(hitP2.boss.hp).toBe(nearP2.hp - (PRTS_BOSS_RULES.slashDamage + 1));
    expect(hitP2.boss.mode).toBe('phase_shift');
    expect(hitP2.boss.bullets).toHaveLength(0);
    expect(hitP2.boss.drops.map((d) => d.kind).sort()).toEqual(['sanity', 'shield']);

    // 掉落物落地后可被玩家拾取并分别触发加血与加护盾事件
    let dropBoss = hitP2.boss;
    for (let f = 0; f < 50; f += 1) {
      dropBoss = stepPrtsBoss(dropBoss, { x: 20, y: 358, width: RULES.bodyWidth, height: RULES.bodyHeight }, 1 / 60, true).boss;
    }
    expect(dropBoss.drops).toHaveLength(2);
    const firstDrop = dropBoss.drops[0];
    const pickupRes = stepPrtsBoss(
      dropBoss,
      { x: firstDrop.x - 8, y: firstDrop.y - 8, width: RULES.bodyWidth, height: RULES.bodyHeight },
      1 / 60,
      true,
    );
    expect(pickupRes.events.collectedDropKinds).toContain(firstDrop.kind);
    expect(pickupRes.boss.drops).toHaveLength(1);

    const nearDead = { ...boss, hp: 2, phase: 3 as const };
    const killSlash = stepCombat(createCombatState(), { attackPressed: true, down: false, grounded: true, facing: 1 }).state;
    const killed = resolveSlashOnPrtsBoss(
      killSlash,
      { x: nearDead.x - nearDead.hitWidth / 2 - 20, y: nearDead.y - 10, width: RULES.bodyWidth, height: RULES.bodyHeight },
      nearDead,
    );
    expect(killed.boss.mode).toBe('shattering');
    let shattered = killed.boss;
    let defeatedNow = false;
    for (let f = 0; f < PRTS_BOSS_RULES.shatteringFrames + 2; f += 1) {
      const s = stepPrtsBoss(shattered, safePlayer, 1 / 60, true);
      shattered = s.boss;
      if (s.events.justDefeated) defeatedNow = true;
    }
    expect(defeatedNow).toBe(true);
    expect(shattered.mode).toBe('defeated');

    const clearedRun = markPrtsBossDefeated(createRun());
    expect(clearedRun.defeatedPrtsBoss).toBe(true);
    expect(clearedRun.discoveredPrtsCore).toBe(true);

    // 验证 PRTS Boss 战东方风格单点判定箱：擦过角色身体外角不扣血，命中中心核心点才判定受击
    const core = getPlayerBossCorePoint(safePlayer);
    const grazeBulletBoss: PrtsBossState = {
      ...boss,
      bullets: [{
        id: 'graze_corner',
        kind: 'crimson_diamond',
        owner: 'boss',
        x: safePlayer.x,
        y: safePlayer.y,
        vx: 0,
        vy: 0,
        radius: 6,
        deflectable: false,
        lifeFrames: 60,
        ageFrames: 0,
      }],
    };
    const grazed = stepPrtsBoss(grazeBulletBoss, safePlayer, 1 / 60, false);
    expect(grazed.events.damageSourceX).toBeNull();

    const directCoreBoss: PrtsBossState = {
      ...boss,
      bullets: [{
        id: 'hit_core',
        kind: 'crimson_diamond',
        owner: 'boss',
        x: core.x + 2,
        y: core.y,
        vx: 0,
        vy: 0,
        radius: 6,
        deflectable: false,
        lifeFrames: 60,
        ageFrames: 0,
      }],
    };
    const coreHit = stepPrtsBoss(directCoreBoss, safePlayer, 1 / 60, false);
    expect(coreHit.events.damageSourceX).not.toBeNull();
  });
});
