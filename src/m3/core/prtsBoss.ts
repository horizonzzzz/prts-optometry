import { overlaps, type Rect } from '../world/level';
import { COMBAT_RULES, getSlashHitbox, type CombatModifiers, type CombatState } from './combat';

export type PrtsBossMode =
  | 'dormant'
  | 'awakening'
  | 'fighting'
  | 'phase_shift'
  | 'shattering'
  | 'defeated';

export type PrtsBossPhase = 1 | 2 | 3;

export type PrtsBossPattern =
  | 'spiral_bloom'
  | 'aimed_lance_volley'
  | 'cross_laser_grid'
  | 'curtain_rain'
  | 'diamond_ring_burst'
  | 'orbit_sweep_dive';

export type PrtsBulletKind =
  | 'crimson_diamond'
  | 'obsidian_lance'
  | 'parry_orb'
  | 'mine'
  | 'counter_bolt';

export type PrtsBullet = Readonly<{
  id: string;
  kind: PrtsBulletKind;
  owner: 'boss' | 'player';
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  deflectable: boolean;
  lifeFrames: number;
  ageFrames: number;
  detonateFrames?: number;
}>;

export type PrtsLaserBeam = Readonly<{
  id: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  width: number;
  telegraphFrames: number;
  maxTelegraphFrames: number;
  activeFrames: number;
  maxActiveFrames: number;
}>;

export type PrtsBossDropKind = 'sanity' | 'shield';

export type PrtsBossDrop = Readonly<{
  id: string;
  kind: PrtsBossDropKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  collected: boolean;
}>;

export type PrtsBossArena = Readonly<{
  minX: number;
  maxX: number;
  minY: number;
  floorY: number;
  firewallX: number;
  centerX: number;
}>;

export type PrtsBossState = Readonly<{
  mode: PrtsBossMode;
  phase: PrtsBossPhase;
  hp: number;
  maxHp: number;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  homeX: number;
  homeY: number;
  hitWidth: number;
  hitHeight: number;
  arena: PrtsBossArena;
  modeFrames: number;
  pattern: PrtsBossPattern;
  patternIndex: number;
  patternFrames: number;
  recoveryFrames: number;
  hitFlashFrames: number;
  invulnFrames: number;
  casting: boolean;
  spiralAngle: number;
  sweepDir: 1 | -1;
  bullets: readonly PrtsBullet[];
  lasers: readonly PrtsLaserBeam[];
  drops: readonly PrtsBossDrop[];
  seq: number;
}>;

export type PrtsBossStepEvents = Readonly<{
  justEnteredFighting: boolean;
  justEnteredPhase: PrtsBossPhase | null;
  justDefeated: boolean;
  firedShot: boolean;
  laserWarned: boolean;
  laserFired: boolean;
  mineExploded: boolean;
  counterHitBoss: boolean;
  collectedDropKinds: readonly PrtsBossDropKind[];
  damageSourceX: number | null;
}>;

export const PRTS_BOSS_RULES = Object.freeze({
  // 三阶段血量依次递增：P1 = 8，P2 = 12，P3 = 16，总计 36 HP
  phase1Hp: 8,
  phase2Hp: 12,
  phase3Hp: 16,
  maxHp: 36,
  phase2Threshold: 28,
  phase3Threshold: 16,
  slashDamage: 2,
  pogoDamage: 2,
  counterOrbDamage: 4,
  hitWidth: 62,
  hitHeight: 74,
  awakeningFrames: 72,
  phaseShiftFrames: 42,
  shatteringFrames: 78,
  hitFlashFrames: 10,
  bulletHitboxScale: 0.72,
  /** 东方弹幕风格单点判定箱：仅检测角色中心半径 2.5px 核心判定点。 */
  playerCoreRadius: 2.5,
  counterBoltSpeed: 460,
  arena: Object.freeze<PrtsBossArena>({
    minX: 24,
    maxX: 744,
    minY: 28,
    floorY: 384,
    firewallX: 752,
    centerX: 384,
  }),
});

const PHASE1_CYCLE: readonly PrtsBossPattern[] = [
  'aimed_lance_volley',
  'diamond_ring_burst',
  'cross_laser_grid',
  'spiral_bloom',
];

const PHASE2_CYCLE: readonly PrtsBossPattern[] = [
  'curtain_rain',
  'orbit_sweep_dive',
  'cross_laser_grid',
  'aimed_lance_volley',
  'diamond_ring_burst',
  'spiral_bloom',
];

const PHASE3_CYCLE: readonly PrtsBossPattern[] = [
  'spiral_bloom',
  'cross_laser_grid',
  'orbit_sweep_dive',
  'curtain_rain',
  'diamond_ring_burst',
  'aimed_lance_volley',
];

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function getCycleForPhase(phase: PrtsBossPhase): readonly PrtsBossPattern[] {
  if (phase === 3) return PHASE3_CYCLE;
  if (phase === 2) return PHASE2_CYCLE;
  return PHASE1_CYCLE;
}

export function getPrtsBossPhaseForHp(hp: number): PrtsBossPhase {
  if (hp <= PRTS_BOSS_RULES.phase3Threshold) return 3;
  if (hp <= PRTS_BOSS_RULES.phase2Threshold) return 2;
  return 1;
}

export function getPrtsBossRect(boss: PrtsBossState): Rect {
  return {
    x: boss.x - boss.hitWidth / 2,
    y: boss.y - boss.hitHeight / 2,
    width: boss.hitWidth,
    height: boss.hitHeight,
  };
}

/** PRTS Boss 战专用单点判定中心（类东方判定点）。 */
export function getPlayerBossCorePoint(playerRect: Rect): Readonly<{ x: number; y: number }> {
  return {
    x: playerRect.x + playerRect.width / 2,
    y: playerRect.y + playerRect.height / 2,
  };
}

export function createPrtsBoss(anchorX: number, anchorY: number, defeated = false): PrtsBossState {
  const arena = PRTS_BOSS_RULES.arena;
  return {
    mode: defeated ? 'defeated' : 'dormant',
    phase: 1,
    hp: defeated ? 0 : PRTS_BOSS_RULES.maxHp,
    maxHp: PRTS_BOSS_RULES.maxHp,
    x: anchorX,
    y: anchorY,
    targetX: arena.centerX,
    targetY: 176,
    homeX: anchorX,
    homeY: anchorY,
    hitWidth: PRTS_BOSS_RULES.hitWidth,
    hitHeight: PRTS_BOSS_RULES.hitHeight,
    arena,
    modeFrames: 0,
    pattern: PHASE1_CYCLE[0],
    patternIndex: 0,
    patternFrames: 0,
    recoveryFrames: 0,
    hitFlashFrames: 0,
    invulnFrames: 0,
    casting: false,
    spiralAngle: 0,
    sweepDir: 1,
    bullets: [],
    lasers: [],
    drops: [],
    seq: 0,
  };
}

export function awakenPrtsBoss(boss: PrtsBossState): PrtsBossState {
  if (boss.mode !== 'dormant') return boss;
  return {
    ...boss,
    mode: 'awakening',
    modeFrames: PRTS_BOSS_RULES.awakeningFrames,
    targetX: boss.arena.centerX,
    targetY: 186,
    invulnFrames: PRTS_BOSS_RULES.awakeningFrames,
    casting: true,
  };
}

function circleOverlapsRect(cx: number, cy: number, radius: number, rect: Rect): boolean {
  const nx = clamp(cx, rect.x, rect.x + rect.width);
  const ny = clamp(cy, rect.y, rect.y + rect.height);
  const dx = cx - nx;
  const dy = cy - ny;
  return dx * dx + dy * dy <= radius * radius;
}

/** 线段到点（玩家中心）的最小距离，用于精确判定斜向/正交 PRTS 激光束。 */
function distPointToSegment(px: number, py: number, x1: number, y1: number, x2: number, y2: number): number {
  const vx = x2 - x1;
  const vy = y2 - y1;
  const lenSq = vx * vx + vy * vy;
  if (lenSq <= 0.0001) return Math.hypot(px - x1, py - y1);
  const t = clamp(((px - x1) * vx + (py - y1) * vy) / lenSq, 0, 1);
  return Math.hypot(px - (x1 + vx * t), py - (y1 + vy * t));
}

function applyDamageToBoss(
  boss: PrtsBossState,
  amount: number,
): { boss: PrtsBossState; enteredPhase: PrtsBossPhase | null; startedShatter: boolean } {
  if (boss.mode !== 'fighting' || boss.invulnFrames > 0 || amount <= 0) {
    return { boss, enteredPhase: null, startedShatter: false };
  }
  const nextHp = Math.max(0, boss.hp - amount);
  if (nextHp === 0) {
    return {
      boss: {
        ...boss,
        hp: 0,
        mode: 'shattering',
        modeFrames: PRTS_BOSS_RULES.shatteringFrames,
        hitFlashFrames: PRTS_BOSS_RULES.hitFlashFrames,
        invulnFrames: PRTS_BOSS_RULES.shatteringFrames,
        casting: false,
        bullets: [],
        lasers: [],
        drops: [],
      },
      enteredPhase: null,
      startedShatter: true,
    };
  }
  const nextPhase = getPrtsBossPhaseForHp(nextHp);
  if (nextPhase > boss.phase) {
    const cycle = getCycleForPhase(nextPhase);
    // 每个阶段结束固定掉落 1 瓶加血理智液 + 1 枚护盾组件
    const nextSeq = boss.seq + 2;
    const spawnedDrops: PrtsBossDrop[] = [
      {
        id: `prts_drop_${nextSeq - 1}`,
        kind: 'sanity',
        x: clamp(boss.x - 18, boss.arena.minX + 48, boss.arena.maxX - 48),
        y: boss.y,
        vx: -96,
        vy: -195,
        collected: false,
      },
      {
        id: `prts_drop_${nextSeq}`,
        kind: 'shield',
        x: clamp(boss.x + 18, boss.arena.minX + 48, boss.arena.maxX - 48),
        y: boss.y,
        vx: 96,
        vy: -195,
        collected: false,
      },
    ];
    return {
      boss: {
        ...boss,
        hp: nextHp,
        phase: nextPhase,
        mode: 'phase_shift',
        modeFrames: PRTS_BOSS_RULES.phaseShiftFrames,
        hitFlashFrames: PRTS_BOSS_RULES.hitFlashFrames,
        invulnFrames: PRTS_BOSS_RULES.phaseShiftFrames,
        patternIndex: 0,
        pattern: cycle[0],
        patternFrames: 0,
        recoveryFrames: 0,
        targetX: boss.arena.centerX,
        targetY: 204,
        casting: true,
        bullets: [],
        lasers: [],
        drops: [...boss.drops.filter((d) => !d.collected), ...spawnedDrops],
        seq: nextSeq,
      },
      enteredPhase: nextPhase,
      startedShatter: false,
    };
  }
  return {
    boss: {
      ...boss,
      hp: nextHp,
      hitFlashFrames: PRTS_BOSS_RULES.hitFlashFrames,
    },
    enteredPhase: null,
    startedShatter: false,
  };
}

export function resolveSlashOnPrtsBoss(
  combat: CombatState,
  playerRect: Rect,
  boss: PrtsBossState,
  mods?: CombatModifiers,
): {
  state: CombatState;
  boss: PrtsBossState;
  hitBoss: boolean;
  deflectedCount: number;
  pogoTriggered: boolean;
  pogoVy: number;
  enteredPhase: PrtsBossPhase | null;
} {
  if (boss.mode !== 'fighting') {
    return {
      state: combat,
      boss,
      hitBoss: false,
      deflectedCount: 0,
      pogoTriggered: false,
      pogoVy: 0,
      enteredPhase: null,
    };
  }
  const hitbox = getSlashHitbox(playerRect, combat, mods?.rangeMultiplier);
  if (!hitbox) {
    return {
      state: combat,
      boss,
      hitBoss: false,
      deflectedCount: 0,
      pogoTriggered: false,
      pogoVy: 0,
      enteredPhase: null,
    };
  }

  const alreadyHit = new Set(combat.hitIds);
  const newHitIds: string[] = [];
  let hitBoss = false;
  let deflectedCount = 0;
  let nextBoss = boss;
  let enteredPhase: PrtsBossPhase | null = null;
  const damageBonus = mods?.damageBonus ?? 0;

  // 1. 直接挥爪或空中下劈命中 PRTS 核心本体
  const bossHitId = 'prts-boss-core';
  if (!alreadyHit.has(bossHitId) && overlaps(hitbox, getPrtsBossRect(nextBoss))) {
    newHitIds.push(bossHitId);
    hitBoss = true;
    const baseDmg = combat.dir === 'down' ? PRTS_BOSS_RULES.pogoDamage : PRTS_BOSS_RULES.slashDamage;
    const res = applyDamageToBoss(nextBoss, baseDmg + damageBonus);
    nextBoss = res.boss;
    enteredPhase = res.enteredPhase;
  }

  // 2. 挥爪弹反青白色可弹反源石核弹（高速回轰 PRTS 核心造成 4 点高额反伤）
  if (nextBoss.mode === 'fighting') {
    const nextBullets = nextBoss.bullets.map((b) => {
      if (b.owner !== 'boss' || !b.deflectable || alreadyHit.has(b.id)) return b;
      if (!circleOverlapsRect(b.x, b.y, b.radius + 6, hitbox)) return b;
      newHitIds.push(b.id);
      deflectedCount += 1;
      const dx = nextBoss.x - b.x;
      const dy = nextBoss.y - b.y;
      const len = Math.hypot(dx, dy) || 1;
      return {
        ...b,
        kind: 'counter_bolt' as const,
        owner: 'player' as const,
        deflectable: false,
        vx: (dx / len) * PRTS_BOSS_RULES.counterBoltSpeed,
        vy: (dy / len) * PRTS_BOSS_RULES.counterBoltSpeed,
        radius: 9,
        lifeFrames: 180,
      };
    });
    if (deflectedCount > 0) {
      nextBoss = { ...nextBoss, bullets: nextBullets };
    }
  }

  const pogoTriggered = combat.dir === 'down' && (hitBoss || deflectedCount > 0);
  return {
    state: newHitIds.length > 0 ? { ...combat, hitIds: [...combat.hitIds, ...newHitIds] } : combat,
    boss: nextBoss,
    hitBoss,
    deflectedCount,
    pogoTriggered,
    pogoVy: pogoTriggered ? COMBAT_RULES.pogoBounceVy : 0,
    enteredPhase,
  };
}

function getPatternDurationFrames(pattern: PrtsBossPattern, phase: PrtsBossPhase): number {
  switch (pattern) {
    case 'aimed_lance_volley':
      return phase === 3 ? 132 : 148;
    case 'diamond_ring_burst':
      return phase === 3 ? 142 : 156;
    case 'cross_laser_grid':
      return phase === 3 ? 150 : 162;
    case 'spiral_bloom':
      return phase === 3 ? 168 : 178;
    case 'curtain_rain':
      return phase === 3 ? 168 : 180;
    case 'orbit_sweep_dive':
      return phase === 3 ? 156 : 168;
  }
}

function getRecoveryFrames(phase: PrtsBossPhase): number {
  if (phase === 3) return 32;
  if (phase === 2) return 44;
  return 54;
}

function stepBossDrops(
  drops: readonly PrtsBossDrop[],
  playerRect: Rect,
  arena: PrtsBossArena,
  dtSec: number,
): { drops: PrtsBossDrop[]; collectedDropKinds: PrtsBossDropKind[] } {
  if (drops.length === 0) return { drops: [], collectedDropKinds: [] };
  const floorRestY = arena.floorY - 14;
  const collectedDropKinds: PrtsBossDropKind[] = [];
  const nextDrops: PrtsBossDrop[] = [];

  for (const d of drops) {
    if (d.collected) continue;
    let vx = d.vx;
    let vy = d.vy;
    let x = d.x + vx * dtSec;
    let y = d.y + vy * dtSec;
    if (y >= floorRestY) {
      y = floorRestY;
      vy = 0;
      vx *= 0.72;
      if (Math.abs(vx) < 4) vx = 0;
    } else {
      vy = Math.min(vy + 760 * dtSec, 420);
    }
    x = clamp(x, arena.minX + 32, arena.maxX - 32);

    const pickupRect: Rect = { x: x - 14, y: y - 14, width: 28, height: 28 };
    if (overlaps(playerRect, pickupRect)) {
      collectedDropKinds.push(d.kind);
      continue;
    }
    nextDrops.push({ ...d, x, y, vx, vy });
  }
  return { drops: nextDrops, collectedDropKinds };
}

export function stepPrtsBoss(
  boss: PrtsBossState,
  playerRect: Rect,
  dtSec: number,
  skipPlayerDamage = false,
): { boss: PrtsBossState; events: PrtsBossStepEvents } {
  const emptyEvents: PrtsBossStepEvents = {
    justEnteredFighting: false,
    justEnteredPhase: null,
    justDefeated: false,
    firedShot: false,
    laserWarned: false,
    laserFired: false,
    mineExploded: false,
    counterHitBoss: false,
    collectedDropKinds: [],
    damageSourceX: null,
  };

  if (boss.mode === 'dormant' || boss.mode === 'defeated') {
    return { boss, events: emptyEvents };
  }

  let seq = boss.seq;
  const hitFlashFrames = boss.hitFlashFrames > 0 ? boss.hitFlashFrames - 1 : 0;
  const invulnFrames = boss.invulnFrames > 0 ? boss.invulnFrames - 1 : 0;

  if (boss.mode === 'awakening') {
    const modeFrames = boss.modeFrames - 1;
    const progress = 1 - modeFrames / PRTS_BOSS_RULES.awakeningFrames;
    const eased = 1 - (1 - progress) * (1 - progress);
    const x = lerp(boss.homeX, boss.arena.centerX, eased);
    const y = lerp(boss.homeY, 204, eased);
    if (modeFrames <= 0) {
      return {
        boss: {
          ...boss,
          mode: 'fighting',
          modeFrames: 0,
          x: boss.arena.centerX,
          y: 204,
          targetX: boss.arena.centerX,
          targetY: 236,
          hitFlashFrames,
          invulnFrames: 0,
          patternIndex: 0,
          pattern: PHASE1_CYCLE[0],
          patternFrames: 0,
          recoveryFrames: 18,
          casting: false,
        },
        events: { ...emptyEvents, justEnteredFighting: true },
      };
    }
    return {
      boss: { ...boss, x, y, modeFrames, hitFlashFrames, invulnFrames },
      events: emptyEvents,
    };
  }

  if (boss.mode === 'phase_shift') {
    const modeFrames = boss.modeFrames - 1;
    const x = lerp(boss.x, boss.arena.centerX, 0.08);
    const y = lerp(boss.y, 204, 0.08);
    const dropRes = stepBossDrops(boss.drops, playerRect, boss.arena, dtSec);
    if (modeFrames <= 0) {
      return {
        boss: {
          ...boss,
          mode: 'fighting',
          modeFrames: 0,
          x,
          y,
          hitFlashFrames,
          invulnFrames: 0,
          patternFrames: 0,
          recoveryFrames: 24,
          casting: false,
          drops: dropRes.drops,
        },
        events: { ...emptyEvents, collectedDropKinds: dropRes.collectedDropKinds },
      };
    }
    return {
      boss: { ...boss, x, y, modeFrames, hitFlashFrames, invulnFrames, drops: dropRes.drops },
      events: { ...emptyEvents, collectedDropKinds: dropRes.collectedDropKinds },
    };
  }

  if (boss.mode === 'shattering') {
    const modeFrames = boss.modeFrames - 1;
    if (modeFrames <= 0) {
      return {
        boss: {
          ...boss,
          mode: 'defeated',
          modeFrames: 0,
          hitFlashFrames: 0,
          invulnFrames: 0,
          bullets: [],
          lasers: [],
          drops: [],
        },
        events: { ...emptyEvents, justDefeated: true },
      };
    }
    return {
      boss: { ...boss, modeFrames, hitFlashFrames, invulnFrames },
      events: emptyEvents,
    };
  }

  // Fighting mode
  const corePt = getPlayerBossCorePoint(playerRect);
  const playerCx = corePt.x;
  const playerCy = corePt.y;
  const coreRadius = PRTS_BOSS_RULES.playerCoreRadius;
  const arena = boss.arena;
  const phase = boss.phase;
  const speedScale = phase === 3 ? 1.24 : phase === 2 ? 1.12 : 1.0;

  let firedShot = false;
  let laserWarned = false;
  let laserFired = false;
  let mineExploded = false;
  let counterHitBoss = false;
  let justEnteredPhase: PrtsBossPhase | null = null;
  let damageSourceX: number | null = null;

  let x = boss.x;
  let y = boss.y;
  let targetX = boss.targetX;
  let targetY = boss.targetY;
  let pattern = boss.pattern;
  let patternIndex = boss.patternIndex;
  let patternFrames = boss.patternFrames;
  let recoveryFrames = boss.recoveryFrames;
  let spiralAngle = boss.spiralAngle;
  let sweepDir = boss.sweepDir;
  let casting = false;

  const addedBullets: PrtsBullet[] = [];
  const addedLasers: PrtsLaserBeam[] = [];

  const pushBullet = (
    kind: PrtsBulletKind,
    bx: number,
    by: number,
    vx: number,
    vy: number,
    radius: number,
    lifeFrames = 260,
    detonateFrames?: number,
  ) => {
    seq += 1;
    addedBullets.push({
      id: `prts_b_${seq}`,
      kind,
      owner: 'boss',
      x: bx,
      y: by,
      vx,
      vy,
      radius,
      deflectable: kind === 'parry_orb',
      lifeFrames,
      ageFrames: 0,
      detonateFrames,
    });
  };

  const pushLaser = (
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    width: number,
    telegraphFrames: number,
    activeFrames: number,
  ) => {
    seq += 1;
    addedLasers.push({
      id: `prts_l_${seq}`,
      x1,
      y1,
      x2,
      y2,
      width,
      telegraphFrames,
      maxTelegraphFrames: telegraphFrames,
      activeFrames,
      maxActiveFrames: activeFrames,
    });
    laserWarned = true;
  };

  if (recoveryFrames > 0) {
    // 休整窗口：沉稳悬停在竞技场中低空，不刻意逃离玩家，方便跳劈与弹反输出
    recoveryFrames -= 1;
    targetX = arena.centerX;
    targetY = 268;
    x = lerp(x, targetX, 0.05);
    y = lerp(y, targetY, 0.06);
  } else {
    patternFrames += 1;
    const duration = getPatternDurationFrames(pattern, phase);

    switch (pattern) {
      case 'aimed_lance_volley': {
        // 沉稳悬停在略偏中侧的固定高度，连射自机狙棱枪扇，第 3 波附带可弹反核弹
        const side = patternIndex % 2 === 0 ? 1 : -1;
        targetX = arena.centerX + side * 96;
        targetY = 248;
        x = lerp(x, targetX, 0.045);
        y = lerp(y, targetY, 0.05);
        const volleySteps = phase === 3 ? [24, 54, 84, 110] : [28, 66, 104];
        const volleyIdx = volleySteps.indexOf(patternFrames);
        casting = patternFrames >= 18 && patternFrames <= 116;
        if (volleyIdx >= 0) {
          const baseAng = Math.atan2(playerCy - y, playerCx - x);
          const count = phase === 3 ? 7 : phase === 2 ? 5 : 3;
          const spread = phase === 3 ? 0.17 : 0.21;
          const speed = 225 * speedScale;
          const half = (count - 1) / 2;
          for (let i = 0; i < count; i += 1) {
            const ang = baseAng + (i - half) * spread;
            const isParry = volleyIdx === volleySteps.length - 1 && i === Math.floor(count / 2);
            pushBullet(
              isParry ? 'parry_orb' : 'obsidian_lance',
              x,
              y,
              Math.cos(ang) * (isParry ? speed * 0.78 : speed),
              Math.sin(ang) * (isParry ? speed * 0.78 : speed),
              isParry ? 9 : 6,
            );
          }
          firedShot = true;
        }
        break;
      }

      case 'diamond_ring_burst': {
        // 居中稳态悬停，向外脉冲扩张菱形几何弹幕阵（0° / 45° 交替）
        targetX = arena.centerX;
        targetY = 204;
        x = lerp(x, targetX, 0.05);
        y = lerp(y, targetY, 0.05);
        const burstFrames = phase === 3 ? [22, 56, 90, 122] : [26, 72, 118];
        const burstIdx = burstFrames.indexOf(patternFrames);
        casting = patternFrames >= 16 && patternFrames <= 130;
        if (burstIdx >= 0) {
          const perSide = phase === 3 ? 4 : phase === 2 ? 4 : 3;
          const rotOffset = burstIdx % 2 === 0 ? 0 : Math.PI / 4;
          const baseSpeed = 165 * speedScale;
          const corners = [
            { x: 0, y: -1 },
            { x: 1, y: 0 },
            { x: 0, y: 1 },
            { x: -1, y: 0 },
          ];
          const cosR = Math.cos(rotOffset);
          const sinR = Math.sin(rotOffset);
          for (let side = 0; side < 4; side += 1) {
            const c0 = corners[side];
            const c1 = corners[(side + 1) % 4];
            for (let k = 0; k < perSide; k += 1) {
              const frac = k / perSide;
              const rx = lerp(c0.x, c1.x, frac);
              const ry = lerp(c0.y, c1.y, frac);
              const vx = (rx * cosR - ry * sinR) * baseSpeed;
              const vy = (rx * sinR + ry * cosR) * baseSpeed;
              const isParry = burstIdx === burstFrames.length - 1 && side === 1 && k === 0;
              pushBullet(
                isParry ? 'parry_orb' : 'crimson_diamond',
                x,
                y,
                isParry ? vx * 0.85 : vx,
                isParry ? vy * 0.85 : vy,
                isParry ? 9 : 6,
              );
            }
          }
          firedShot = true;
        }
        break;
      }

      case 'cross_laser_grid': {
        // 居中稳态悬停展开 PRTS 矩阵激光裁切，不再左右乱晃
        targetX = arena.centerX;
        targetY = 244;
        x = lerp(x, targetX, 0.05);
        y = lerp(y, targetY, 0.05);
        casting = patternFrames >= 14 && patternFrames <= 132;
        const warnFrames = phase === 3 ? 36 : phase === 2 ? 40 : 44;
        const activeFrames = 20;

        if (patternFrames === 18) {
          const lockX = clamp(playerCx, arena.minX + 48, arena.maxX - 48);
          pushLaser(lockX, arena.minY, lockX, arena.floorY, 16, warnFrames, activeFrames);
          pushLaser(arena.minX, 344, arena.maxX, 344, 14, warnFrames, activeFrames);
          if (phase >= 2) {
            const mirrorX = clamp(arena.centerX * 2 - lockX, arena.minX + 48, arena.maxX - 48);
            pushLaser(mirrorX, arena.minY, mirrorX, arena.floorY, 14, warnFrames, activeFrames);
          }
        }
        if (patternFrames === 78) {
          pushLaser(x - 420, y - 420, x + 420, y + 420, 16, warnFrames, activeFrames);
          pushLaser(x - 420, y + 420, x + 420, y - 420, 16, warnFrames, activeFrames);
          if (phase === 3) {
            const lockX = clamp(playerCx, arena.minX + 48, arena.maxX - 48);
            pushLaser(lockX, arena.minY, lockX, arena.floorY, 14, warnFrames, activeFrames);
          }
          const ang = Math.atan2(playerCy - y, playerCx - x);
          pushBullet('parry_orb', x, y, Math.cos(ang) * 165, Math.sin(ang) * 165, 9);
          firedShot = true;
        }
        break;
      }

      case 'spiral_bloom': {
        // 深渊螺旋弹幕：居中静止旋转释放，周期性混入可弹反青白核弹
        targetX = arena.centerX;
        targetY = 212;
        x = lerp(x, targetX, 0.05);
        y = lerp(y, targetY, 0.05);
        casting = patternFrames >= 16 && patternFrames <= duration - 16;
        const interval = phase === 3 ? 10 : phase === 2 ? 12 : 14;
        if (patternFrames >= 18 && patternFrames <= duration - 18 && patternFrames % interval === 0) {
          const arms = phase === 3 ? 4 : phase === 2 ? 3 : 2;
          const speed = 172 * speedScale;
          const shotIdx = Math.floor(patternFrames / interval);
          for (let a = 0; a < arms; a += 1) {
            const ang = spiralAngle + (a * Math.PI * 2) / arms;
            const isParry = a === 0 && shotIdx % 4 === 0;
            pushBullet(
              isParry ? 'parry_orb' : 'crimson_diamond',
              x,
              y,
              Math.cos(ang) * (isParry ? speed * 0.8 : speed),
              Math.sin(ang) * (isParry ? speed * 0.8 : speed),
              isParry ? 9 : 6,
            );
          }
          spiralAngle += phase === 3 ? 0.34 : 0.28;
          firedShot = true;
        }
        break;
      }

      case 'curtain_rain': {
        // 顶部代码瀑布弹幕雨：Boss 稳居中上空召唤幕墙，不再左右折返
        targetX = arena.centerX;
        targetY = 174;
        x = lerp(x, targetX, 0.05);
        y = lerp(y, targetY, 0.05);
        casting = patternFrames >= 16 && patternFrames <= duration - 16;
        const waveInterval = phase === 3 ? 34 : 40;
        if (patternFrames >= 20 && (patternFrames - 20) % waveInterval === 0) {
          const waveNum = Math.floor((patternFrames - 20) / waveInterval);
          const cols = 13;
          const gapA = (waveNum * 3 + 2) % cols;
          const gapB = (gapA + 6) % cols;
          const fallSpeed = 165 * speedScale;
          const span = arena.maxX - arena.minX - 48;
          for (let c = 0; c < cols; c += 1) {
            if (c === gapA || c === gapA + 1 || c === gapB) continue;
            const bx = arena.minX + 24 + (c / (cols - 1)) * span;
            const isParry = c === (gapB + 2) % cols && waveNum % 2 === 1;
            pushBullet(
              isParry ? 'parry_orb' : 'crimson_diamond',
              bx,
              arena.minY + 6,
              0,
              isParry ? fallSpeed * 0.82 : fallSpeed,
              isParry ? 9 : 6,
              280,
            );
          }
          firedShot = true;
        }
        break;
      }

      case 'orbit_sweep_dive': {
        // 缓速可控横移布雷：低空匀速单次滑过中段并沿途布下定时十字爆裂雷
        if (patternFrames === 1) {
          sweepDir = x < arena.centerX ? 1 : -1;
        }
        const leftAnchor = arena.centerX - 180;
        const rightAnchor = arena.centerX + 180;
        if (patternFrames < 34) {
          targetX = sweepDir === 1 ? leftAnchor : rightAnchor;
          targetY = 264;
          x = lerp(x, targetX, 0.09);
          y = lerp(y, targetY, 0.09);
          casting = true;
        } else if (patternFrames <= 126) {
          const diveFrac = (patternFrames - 34) / 92;
          const startX = sweepDir === 1 ? leftAnchor : rightAnchor;
          const endX = sweepDir === 1 ? rightAnchor : leftAnchor;
          x = lerp(startX, endX, diveFrac);
          y = 266;
          casting = true;
          const mineStep = phase === 3 ? 20 : 24;
          if ((patternFrames - 34) % mineStep === 0) {
            pushBullet('mine', x, y, 0, 0, 8, 90, 38);
            firedShot = true;
          }
        } else {
          targetX = arena.centerX;
          targetY = 216;
          x = lerp(x, targetX, 0.06);
          y = lerp(y, targetY, 0.06);
        }
        break;
      }
    }

    if (patternFrames >= duration) {
      const cycle = getCycleForPhase(phase);
      patternIndex = (patternIndex + 1) % cycle.length;
      pattern = cycle[patternIndex];
      patternFrames = 0;
      recoveryFrames = getRecoveryFrames(phase);
      casting = false;
    }
  }

  // 步进子弹、处理定时十字爆裂雷与玩家弹反弹命中 Boss
  let nextBoss: PrtsBossState = {
    ...boss,
    x,
    y,
    targetX,
    targetY,
    hitFlashFrames,
    invulnFrames,
    pattern,
    patternIndex,
    patternFrames,
    recoveryFrames,
    casting,
    spiralAngle,
    sweepDir,
    seq,
  };

  const bossRect = getPrtsBossRect(nextBoss);
  const survivingBullets: PrtsBullet[] = [];
  const allBullets = [...boss.bullets, ...addedBullets];

  for (const b of allBullets) {
    const lifeFrames = b.lifeFrames - 1;
    if (lifeFrames <= 0) continue;

    // 定时源石地雷引爆 -> 四向菱形碎弹
    if (b.kind === 'mine' && b.detonateFrames !== undefined) {
      const rem = b.detonateFrames - 1;
      if (rem <= 0) {
        mineExploded = true;
        const speed = 195 * speedScale;
        const dirs = phase === 3
          ? [[1, 0], [-1, 0], [0, 1], [0, -1], [0.707, 0.707], [-0.707, 0.707]]
          : [[1, 0], [-1, 0], [0, 1], [0, -1]];
        for (const [dx, dy] of dirs) {
          seq += 1;
          survivingBullets.push({
            id: `prts_m_${seq}`,
            kind: 'crimson_diamond',
            owner: 'boss',
            x: b.x,
            y: b.y,
            vx: dx * speed,
            vy: dy * speed,
            radius: 6,
            deflectable: false,
            lifeFrames: 210,
            ageFrames: 0,
          });
        }
        continue;
      }
      survivingBullets.push({
        ...b,
        lifeFrames,
        ageFrames: b.ageFrames + 1,
        detonateFrames: rem,
      });
      continue;
    }

    let vx = b.vx;
    let vy = b.vy;
    if (b.owner === 'player') {
      // 轻度追踪 Boss 保证弹反必有反馈
      const dx = nextBoss.x - b.x;
      const dy = nextBoss.y - b.y;
      const len = Math.hypot(dx, dy) || 1;
      vx = lerp(vx, (dx / len) * PRTS_BOSS_RULES.counterBoltSpeed, 0.22);
      vy = lerp(vy, (dy / len) * PRTS_BOSS_RULES.counterBoltSpeed, 0.22);
    }

    const bx = b.x + vx * dtSec;
    const by = b.y + vy * dtSec;
    if (bx < arena.minX - 36 || bx > arena.maxX + 36 || by < -36 || by > arena.floorY + 36) {
      continue;
    }

    // 玩家弹反弹命中 Boss
    if (b.owner === 'player' && nextBoss.mode === 'fighting' && circleOverlapsRect(bx, by, b.radius + 4, bossRect)) {
      counterHitBoss = true;
      const dmgRes = applyDamageToBoss(nextBoss, PRTS_BOSS_RULES.counterOrbDamage);
      nextBoss = dmgRes.boss;
      if (dmgRes.enteredPhase) justEnteredPhase = dmgRes.enteredPhase;
      continue;
    }

    // Boss 弹幕命中玩家：仅以东方风格中心判定点（半径 2.5px）检测
    if (
      b.owner === 'boss'
      && !skipPlayerDamage
      && damageSourceX === null
      && Math.hypot(bx - playerCx, by - playerCy) <= b.radius * PRTS_BOSS_RULES.bulletHitboxScale + coreRadius
    ) {
      damageSourceX = bx;
      continue;
    }

    survivingBullets.push({
      ...b,
      x: bx,
      y: by,
      vx,
      vy,
      lifeFrames,
      ageFrames: b.ageFrames + 1,
    });
  }

  // 步进激光预警与激活判定
  const survivingLasers: PrtsLaserBeam[] = [];
  const allLasers = [...boss.lasers, ...addedLasers];
  for (const laser of allLasers) {
    if (laser.telegraphFrames > 0) {
      const nextTele = laser.telegraphFrames - 1;
      if (nextTele === 0) laserFired = true;
      survivingLasers.push({ ...laser, telegraphFrames: nextTele });
    } else if (laser.activeFrames > 0) {
      if (!skipPlayerDamage && damageSourceX === null) {
        const dist = distPointToSegment(playerCx, playerCy, laser.x1, laser.y1, laser.x2, laser.y2);
        if (dist <= laser.width * 0.42 + coreRadius) {
          damageSourceX = (laser.x1 + laser.x2) / 2;
        }
      }
      const nextAct = laser.activeFrames - 1;
      if (nextAct > 0) survivingLasers.push({ ...laser, activeFrames: nextAct });
    }
  }

  // Boss 本体接触伤害（同样仅以中心单点判定，且下劈 Pogo / 冲刺无敌豁免）
  if (
    nextBoss.mode === 'fighting'
    && !skipPlayerDamage
    && damageSourceX === null
    && circleOverlapsRect(playerCx, playerCy, coreRadius, {
      x: bossRect.x + 12,
      y: bossRect.y + 12,
      width: bossRect.width - 24,
      height: bossRect.height - 24,
    })
  ) {
    damageSourceX = nextBoss.x;
  }

  // 切阶段或碎裂时立即清空残余弹幕与激光；推进阶段掉落的加血/加护盾补给
  const finalBullets = nextBoss.mode === 'fighting' ? survivingBullets : [];
  const finalLasers = nextBoss.mode === 'fighting' ? survivingLasers : [];
  const dropRes = nextBoss.mode === 'shattering'
    ? { drops: [], collectedDropKinds: [] as PrtsBossDropKind[] }
    : stepBossDrops(nextBoss.drops, playerRect, arena, dtSec);

  return {
    boss: {
      ...nextBoss,
      seq: Math.max(nextBoss.seq, seq),
      bullets: finalBullets,
      lasers: finalLasers,
      drops: dropRes.drops,
    },
    events: {
      justEnteredFighting: false,
      justEnteredPhase,
      justDefeated: false,
      firedShot,
      laserWarned,
      laserFired,
      mineExploded,
      counterHitBoss,
      collectedDropKinds: dropRes.collectedDropKinds,
      damageSourceX,
    },
  };
}
