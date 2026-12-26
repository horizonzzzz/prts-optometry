import { overlaps } from '../world/level';
import type { Rect } from '../world/level';
import { COMBAT_RULES, getSlashHitbox, type CombatModifiers, type CombatState } from './combat';

export const MIMIC_RULES = Object.freeze({
  crateWidth: 20,
  crateHeight: 20,
  crateMaxHp: 2,
  crateWakeDistPx: 58,
  crateWakeFrames: 12,
  crateChaseSpeed: 142,
  crateHopVy: -240,
  crateLmdReward: 150,
  sanityWidth: 16,
  sanityHeight: 18,
  sanityTriggerDistPx: 72,
  sanityFleeSpeed: 178,
  sanityHopVy: -250,
  sanityLmdReward: 100,
  fakeCpWidth: 18,
  fakeCpHeight: 32,
  fakeCpRocketSpeed: 420,
  gravity: 960,
  respawnFrames: 180,
});

export type MimicKind = 'mimic_crate' | 'runaway_sanity' | 'fake_checkpoint';

export type MimicSpawn = {
  id: string;
  kind: MimicKind;
  x: number;
  y: number;
  minX: number;
  maxX: number;
};

export type MimicState = 'disguised' | 'waking' | 'active' | 'rocketing' | 'defeated';

export type MimicCreature = {
  id: string;
  kind: MimicKind;
  x: number;
  y: number;
  baseX: number;
  baseY: number;
  width: number;
  height: number;
  vx: number;
  vy: number;
  minX: number;
  maxX: number;
  facing: 1 | -1;
  hp: number;
  maxHp: number;
  state: MimicState;
  timerFrames: number;
  hitstunFrames: number;
  respawnFrames: number;
  hopCooldownFrames: number;
  legPhase: number;
  exposedBySlash: boolean;
};

export type MimicStepEvents = Readonly<{
  wokeCrateIds: readonly string[];
  fledSanityIds: readonly string[];
  caughtSanityIds: readonly string[];
  fakeCpTrappedIds: readonly string[];
  damageSourceX: number | null;
  rewardLmd: number;
  grantedHealOrShield: boolean;
}>;

const CRATE_HOP_INTERVAL_FRAMES = 55;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function createMimicCreature(spawn: MimicSpawn): MimicCreature {
  const size = spawn.kind === 'mimic_crate'
    ? { width: MIMIC_RULES.crateWidth, height: MIMIC_RULES.crateHeight, maxHp: MIMIC_RULES.crateMaxHp }
    : spawn.kind === 'runaway_sanity'
      ? { width: MIMIC_RULES.sanityWidth, height: MIMIC_RULES.sanityHeight, maxHp: 1 }
      : { width: MIMIC_RULES.fakeCpWidth, height: MIMIC_RULES.fakeCpHeight, maxHp: 1 };
  return {
    id: spawn.id,
    kind: spawn.kind,
    x: spawn.x,
    y: spawn.y,
    baseX: spawn.x,
    baseY: spawn.y,
    width: size.width,
    height: size.height,
    vx: 0,
    vy: 0,
    minX: spawn.minX,
    maxX: spawn.maxX,
    facing: -1,
    hp: size.maxHp,
    maxHp: size.maxHp,
    state: 'disguised',
    timerFrames: 0,
    hitstunFrames: 0,
    respawnFrames: 0,
    hopCooldownFrames: 0,
    legPhase: 0,
    exposedBySlash: false,
  };
}

export function stepMimics(
  mimics: readonly MimicCreature[],
  playerRect: Rect,
  playerDashing: boolean,
  dtSec: number,
  autoRespawn: boolean,
): { mimics: MimicCreature[]; events: MimicStepEvents } {
  const wokeCrateIds: string[] = [];
  const fledSanityIds: string[] = [];
  const caughtSanityIds: string[] = [];
  const fakeCpTrappedIds: string[] = [];
  let damageSourceX: number | null = null;
  let rewardLmd = 0;
  let grantedHealOrShield = false;
  const playerCenterX = playerRect.x + playerRect.width / 2;
  const playerBottom = playerRect.y + playerRect.height;

  const nextMimics = mimics.map((mimic): MimicCreature => {
    if (mimic.state === 'defeated') {
      if (!autoRespawn || mimic.respawnFrames <= 0) return mimic;
      const respawnFrames = mimic.respawnFrames - 1;
      if (respawnFrames > 0) return { ...mimic, respawnFrames };
      return {
        ...mimic,
        x: mimic.baseX,
        y: mimic.baseY,
        hp: mimic.maxHp,
        state: 'disguised',
        vx: 0,
        vy: 0,
        facing: -1,
        timerFrames: 0,
        hitstunFrames: 0,
        respawnFrames: 0,
        hopCooldownFrames: 0,
        legPhase: 0,
        exposedBySlash: false,
      };
    }

    if (mimic.state === 'rocketing') {
      const y = mimic.y - MIMIC_RULES.fakeCpRocketSpeed * dtSec;
      if (y < -48) {
        return {
          ...mimic,
          y,
          state: 'defeated',
          respawnFrames: MIMIC_RULES.respawnFrames,
        };
      }
      return { ...mimic, y };
    }

    if (mimic.kind === 'mimic_crate') {
      const centerX = mimic.x + mimic.width / 2;
      const bottom = mimic.y + mimic.height;

      if (mimic.state === 'disguised') {
        if (
          Math.abs(playerCenterX - centerX) <= MIMIC_RULES.crateWakeDistPx
          && Math.abs(playerBottom - bottom) <= 36
        ) {
          wokeCrateIds.push(mimic.id);
          return {
            ...mimic,
            state: 'waking',
            timerFrames: MIMIC_RULES.crateWakeFrames,
            vy: -170,
          };
        }
        return mimic;
      }

      if (mimic.state === 'waking') {
        const vy = mimic.vy + MIMIC_RULES.gravity * dtSec;
        const y = Math.min(mimic.baseY, mimic.y + vy * dtSec);
        const timerFrames = mimic.timerFrames - 1;
        return {
          ...mimic,
          y,
          vy,
          timerFrames,
          state: timerFrames <= 0 ? 'active' : 'waking',
        };
      }

      if (mimic.state === 'active') {
        let x = mimic.x;
        let y = mimic.y;
        let vx = mimic.vx;
        let vy = mimic.vy;
        let facing = mimic.facing;
        let hitstunFrames = mimic.hitstunFrames;
        let hopCooldownFrames = Math.max(0, mimic.hopCooldownFrames - 1);
        const legPhase = mimic.legPhase + dtSec * 14;

        if (hitstunFrames > 0) {
          hitstunFrames -= 1;
          x = clamp(mimic.x + vx * dtSec, mimic.minX, mimic.maxX);
        } else {
          facing = playerCenterX >= centerX ? 1 : -1;
          vx = MIMIC_RULES.crateChaseSpeed * facing;
          x = clamp(mimic.x + vx * dtSec, mimic.minX, mimic.maxX);
          if (hopCooldownFrames === 0 && y >= mimic.baseY) {
            vy = MIMIC_RULES.crateHopVy;
            hopCooldownFrames = CRATE_HOP_INTERVAL_FRAMES;
          }
        }

        vy += MIMIC_RULES.gravity * dtSec;
        y = Math.min(mimic.baseY, y + vy * dtSec);

        if (
          hitstunFrames === 0
          && damageSourceX === null
          && overlaps(playerRect, { x, y, width: mimic.width, height: mimic.height })
        ) {
          damageSourceX = x + mimic.width / 2;
        }

        return {
          ...mimic,
          x,
          y,
          vx,
          vy,
          facing,
          legPhase,
          hitstunFrames,
          hopCooldownFrames,
        };
      }

      return mimic;
    }

    if (mimic.kind === 'runaway_sanity') {
      const centerX = mimic.x + mimic.width / 2;
      const bottom = mimic.y + mimic.height;

      if (mimic.state === 'disguised') {
        if (
          Math.abs(playerCenterX - centerX) <= MIMIC_RULES.sanityTriggerDistPx
          && Math.abs(playerBottom - bottom) <= 44
        ) {
          fledSanityIds.push(mimic.id);
          return {
            ...mimic,
            state: 'active',
            vy: -180,
            facing: playerCenterX >= centerX ? -1 : 1,
          };
        }
        return mimic;
      }

      if (mimic.state === 'active') {
        const legPhase = mimic.legPhase + dtSec * 18;
        let facing: 1 | -1 = playerCenterX >= centerX ? -1 : 1;
        let vx = MIMIC_RULES.sanityFleeSpeed * facing;
        let x = clamp(mimic.x + vx * dtSec, mimic.minX, mimic.maxX);
        let vy = mimic.vy;
        const cornered = x - mimic.minX <= 8 || mimic.maxX - x <= 8;
        const playerNear = Math.abs(playerCenterX - (x + mimic.width / 2)) <= 70;

        if (cornered && playerNear && mimic.y >= mimic.baseY) {
          vy = MIMIC_RULES.sanityHopVy;
          facing = facing === 1 ? -1 : 1;
          vx = MIMIC_RULES.sanityFleeSpeed * facing;
        }

        vy += MIMIC_RULES.gravity * dtSec;
        const y = Math.min(mimic.baseY, mimic.y + vy * dtSec);
        const corneredForCatch = x - mimic.minX <= 12 || mimic.maxX - x <= 12;
        const caught = overlaps(playerRect, { x, y, width: mimic.width, height: mimic.height })
          && (playerDashing || mimic.hitstunFrames > 0 || corneredForCatch);

        if (caught) {
          caughtSanityIds.push(mimic.id);
          rewardLmd += MIMIC_RULES.sanityLmdReward;
          grantedHealOrShield = true;
          return {
            ...mimic,
            x,
            y,
            vx: 0,
            vy: 0,
            facing,
            legPhase,
            hp: 0,
            state: 'defeated',
            hitstunFrames: 0,
            respawnFrames: MIMIC_RULES.respawnFrames,
          };
        }

        return {
          ...mimic,
          x,
          y,
          vx,
          vy,
          facing,
          legPhase,
        };
      }

      return mimic;
    }

    if (mimic.kind === 'fake_checkpoint' && mimic.state === 'disguised') {
      const triggerRect: Rect = {
        x: mimic.x - 4,
        y: mimic.y - 4,
        width: mimic.width + 8,
        height: mimic.height + 4,
      };
      if (overlaps(playerRect, triggerRect)) {
        fakeCpTrappedIds.push(mimic.id);
        if (damageSourceX === null) damageSourceX = mimic.x + mimic.width / 2;
        return {
          ...mimic,
          state: 'rocketing',
          exposedBySlash: false,
        };
      }
    }

    return mimic;
  });

  return {
    mimics: nextMimics,
    events: {
      wokeCrateIds,
      fledSanityIds,
      caughtSanityIds,
      fakeCpTrappedIds,
      damageSourceX,
      rewardLmd,
      grantedHealOrShield,
    },
  };
}

export function resolveSlashOnMimics(
  state: CombatState,
  playerRect: Rect,
  mimics: readonly MimicCreature[],
  mods?: CombatModifiers,
): {
  state: CombatState;
  mimics: MimicCreature[];
  hitCount: number;
  defeatedCrateCount: number;
  caughtSanityCount: number;
  exposedFakeCpCount: number;
  rewardLmd: number;
  grantedHealOrShield: boolean;
  pogoTriggered: boolean;
  pogoVy: number;
} {
  const hitbox = getSlashHitbox(playerRect, state, mods?.rangeMultiplier);
  const slashDamage = 1 + (mods?.damageBonus ?? 0);
  if (!hitbox) {
    return {
      state,
      mimics: [...mimics],
      hitCount: 0,
      defeatedCrateCount: 0,
      caughtSanityCount: 0,
      exposedFakeCpCount: 0,
      rewardLmd: 0,
      grantedHealOrShield: false,
      pogoTriggered: false,
      pogoVy: 0,
    };
  }

  const alreadyHit = new Set(state.hitIds);
  const newHitIds: string[] = [];
  let hitCount = 0;
  let defeatedCrateCount = 0;
  let caughtSanityCount = 0;
  let exposedFakeCpCount = 0;
  let rewardLmd = 0;
  let grantedHealOrShield = false;

  const nextMimics = mimics.map((mimic): MimicCreature => {
    if (mimic.state === 'defeated' || alreadyHit.has(mimic.id)) return mimic;
    if (mimic.kind === 'fake_checkpoint' && mimic.state !== 'disguised') return mimic;
    const mimicRect: Rect = { x: mimic.x, y: mimic.y, width: mimic.width, height: mimic.height };
    if (!overlaps(hitbox, mimicRect)) return mimic;

    if (mimic.kind === 'mimic_crate') {
      hitCount += 1;
      newHitIds.push(mimic.id);
      const hp = mimic.hp - slashDamage;
      if (hp <= 0) {
        defeatedCrateCount += 1;
        rewardLmd += MIMIC_RULES.crateLmdReward;
        return {
          ...mimic,
          hp: 0,
          state: 'defeated',
          vx: 0,
          vy: 0,
          timerFrames: 0,
          hitstunFrames: 0,
          respawnFrames: MIMIC_RULES.respawnFrames,
        };
      }
      let vx = mimic.vx;
      if (state.dir === 'right') vx = COMBAT_RULES.enemyKnockbackVx;
      else if (state.dir === 'left') vx = -COMBAT_RULES.enemyKnockbackVx;
      return {
        ...mimic,
        hp,
        state: 'active',
        vx,
        timerFrames: 0,
        hitstunFrames: COMBAT_RULES.enemyHitstunFrames,
      };
    }

    if (mimic.kind === 'runaway_sanity') {
      hitCount += 1;
      newHitIds.push(mimic.id);
      caughtSanityCount += 1;
      rewardLmd += MIMIC_RULES.sanityLmdReward;
      grantedHealOrShield = true;
      return {
        ...mimic,
        hp: 0,
        state: 'defeated',
        vx: 0,
        vy: 0,
        timerFrames: 0,
        hitstunFrames: 0,
        respawnFrames: MIMIC_RULES.respawnFrames,
      };
    }

    hitCount += 1;
    newHitIds.push(mimic.id);
    exposedFakeCpCount += 1;
    return {
      ...mimic,
      state: 'rocketing',
      exposedBySlash: true,
    };
  });

  const pogoTriggered = state.dir === 'down' && hitCount > 0;
  return {
    state: hitCount > 0 ? { ...state, hitIds: [...state.hitIds, ...newHitIds] } : state,
    mimics: nextMimics,
    hitCount,
    defeatedCrateCount,
    caughtSanityCount,
    exposedFakeCpCount,
    rewardLmd,
    grantedHealOrShield,
    pogoTriggered,
    pogoVy: pogoTriggered ? COMBAT_RULES.pogoBounceVy : 0,
  };
}
