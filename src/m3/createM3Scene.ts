import Phaser from 'phaser';
import bgFarUrl from '../../assets/m3/bg-rhodes-far.png';
import bgInteriorUrl from '../../assets/m3/bg-rhodes-interior.png';
import bgMidUrl from '../../assets/m3/bg-rhodes-mid.png';
import bgSunFarUrl from '../../assets/m3/bg-rhodes-sun-far.png';
import itemDeviceUrl from '../../assets/m3/item-device.png';
import itemOriginiteUrl from '../../assets/m3/item-originite.png';
import itemSanityUrl from '../../assets/m3/item-sanity.png';
import catSheetUrl from '../../assets/m3/m3-cat-sheet.png';
import npcsExtraSheetUrl from '../../assets/m3/npcs-extra-sheet.png';
import npcsSheetUrl from '../../assets/m3/npcs-sheet.png';
import { createCatAnimState, updateCatAnim, type CatAnimState } from './core/animation';
import type { GameInput } from './core/input';
import { createFixedLoop } from './core/loop';
import { createMovement, decideMovement } from './core/movement';
import {
  activateCheckpoint,
  applyDamage,
  collectOriginite,
  createRun,
  finishStep,
  grantShield,
  healOrShield,
  markFakeGoalHit,
  markThornsMet,
  retryRun,
  setSection,
  unlockClosureGear,
  unlockDoubleJump,
  type Run,
} from './core/progress';
import { RULES } from './core/rules';
import {
  createStoryFeed,
  getActiveStoryLine,
  triggerStory,
  type StoryFeed,
  type StoryLine,
  type StoryTriggerKey,
} from './core/story';
import {
  BG_FAR_KEY,
  BG_INTERIOR_KEY,
  BG_MID_KEY,
  BG_SUN_FAR_KEY,
  CAT_SHEET_KEY,
  drawScene,
  ITEM_DEVICE_KEY,
  ITEM_ORIGINITE_KEY,
  ITEM_SANITY_KEY,
  NPC_EXTRA_SHEET_KEY,
  NPC_SHEET_KEY,
  type SceneVisuals,
} from './render/drawScene';
import { THEME } from './render/theme';
import { DECK_LEVEL, DECK_SECTIONS, type DeckSection } from './world/deckLevel';
import { overlaps } from './world/level';

export type M3SceneSnapshot = Readonly<{
  run: Run;
  activeStory?: StoryLine;
  dashReady?: boolean;
  windActive?: boolean;
}>;

export type M3Scene = {
  retry(): void;
  restartFull?(): void;
  destroy(): void;
};

const DECOY_COLLAPSE_MS = 260;
const FALLING_WARN_MS = 210;
const FALLING_SPEED_PX_S = 320;
const KNOCKBACK_MS = 180;
const WIND_CYCLE_MS = 6500;
const WIND_ACTIVE_START_MS = 3800;

type DecoyRuntime = {
  index: number;
  body: Phaser.Physics.Arcade.StaticBody;
  state: 'intact' | 'shaking' | 'broken';
  timerMs: number;
};

type InvisibleRuntime = {
  index: number;
  body: Phaser.Physics.Arcade.StaticBody;
  revealed: boolean;
};

type FallingTrapRuntime = {
  index: number;
  x: number;
  y: number;
  baseX: number;
  baseY: number;
  state: 'armed' | 'warning' | 'falling' | 'settled';
  timerMs: number;
};

function resolveSection(x: number): DeckSection {
  const col = Math.floor(x / RULES.tile);
  return DECK_SECTIONS.find((section) => col >= section.startCol && col <= section.endCol) ?? DECK_SECTIONS[0];
}

function getSpawnForCheckpoint(checkpointIndex: number): Readonly<{ x: number; y: number }> {
  const cp = checkpointIndex >= 0 ? DECK_LEVEL.checkpoints[checkpointIndex] : undefined;
  if (!cp) return DECK_LEVEL.spawn;
  return {
    x: cp.x + (RULES.tile - RULES.bodyWidth) / 2,
    y: cp.y + RULES.tile - RULES.bodyHeight,
  };
}

export function createM3Scene(
  host: HTMLDivElement,
  input: GameInput,
  onStatus: (snapshot: M3SceneSnapshot) => void,
): Promise<M3Scene> {
  const reducedMotion = typeof window !== 'undefined'
    && typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  return new Promise((resolve, reject) => {
    let disposed = false;

    class RhodesDeckScene extends Phaser.Scene {
      private player!: Phaser.GameObjects.Rectangle;
      private body!: Phaser.Physics.Arcade.Body;
      private visuals!: SceneVisuals;
      private decoyRuntimes: DecoyRuntime[] = [];
      private invisibleRuntimes: InvisibleRuntime[] = [];
      private fallingRuntimes: FallingTrapRuntime[] = [];
      private collectedSanity = new Set<number>();
      private collectedShield = new Set<number>();
      private collectedOriginite = new Set<number>();
      private run: Run = createRun(DECK_LEVEL.originitePickups.length);
      private movement = createMovement();
      private animState: CatAnimState = createCatAnimState();
      private storyFeed: StoryFeed = createStoryFeed();
      private elapsedMs = 0;
      private invulnTimerMs = 0;
      private knockbackTimerMs = 0;
      private knockbackVx = 0;
      private dashFxCooldownMs = 0;
      private wasGrounded = false;
      private lastEmittedRun?: Run;
      private lastEmittedStoryId?: string;
      private lastEmittedDashReady?: boolean;
      private lastEmittedWindActive?: boolean;
      private loop = createFixedLoop(() => this.fixedStep());

      preload() {
        if (!this.textures.exists(CAT_SHEET_KEY)) {
          this.load.spritesheet(CAT_SHEET_KEY, catSheetUrl, { frameWidth: 48, frameHeight: 48 });
        }
        if (!this.textures.exists(NPC_SHEET_KEY)) {
          this.load.spritesheet(NPC_SHEET_KEY, npcsSheetUrl, { frameWidth: 64, frameHeight: 64 });
        }
        if (!this.textures.exists(NPC_EXTRA_SHEET_KEY)) {
          this.load.spritesheet(NPC_EXTRA_SHEET_KEY, npcsExtraSheetUrl, { frameWidth: 64, frameHeight: 64 });
        }
        if (!this.textures.exists(BG_INTERIOR_KEY)) this.load.image(BG_INTERIOR_KEY, bgInteriorUrl);
        if (!this.textures.exists(BG_FAR_KEY)) this.load.image(BG_FAR_KEY, bgFarUrl);
        if (!this.textures.exists(BG_MID_KEY)) this.load.image(BG_MID_KEY, bgMidUrl);
        if (!this.textures.exists(BG_SUN_FAR_KEY)) this.load.image(BG_SUN_FAR_KEY, bgSunFarUrl);
        if (!this.textures.exists(ITEM_SANITY_KEY)) this.load.image(ITEM_SANITY_KEY, itemSanityUrl);
        if (!this.textures.exists(ITEM_DEVICE_KEY)) this.load.image(ITEM_DEVICE_KEY, itemDeviceUrl);
        if (!this.textures.exists(ITEM_ORIGINITE_KEY)) this.load.image(ITEM_ORIGINITE_KEY, itemOriginiteUrl);
      }

      create() {
        if (disposed) return;
        try {
          const level = DECK_LEVEL;
          const world = this.physics.world;
          // 相邻地砖先做 X 分离会把脚底接缝当成侧墙，保留重力方向优先。
          world.forceX = false;

          this.visuals = drawScene(this, level, reducedMotion);

          this.player = this.add.rectangle(level.spawn.x, level.spawn.y, RULES.bodyWidth, RULES.bodyHeight, 0, 0).setOrigin(0);
          this.physics.add.existing(this.player);
          this.body = this.player.body as Phaser.Physics.Arcade.Body;
          this.body.setAllowGravity(true).setMaxVelocity(1000, RULES.maxFall * 60);
          this.body.setCollideWorldBounds(true);

          world.setBounds(0, -RULES.height, level.width, level.height * 3, true, true, false, false);

          const solids = this.physics.add.staticGroup();
          const platforms = this.physics.add.staticGroup();
          const decoysGroup = this.physics.add.staticGroup();
          const invisiblesGroup = this.physics.add.staticGroup();

          for (const tile of level.solids) {
            const obj = this.add.rectangle(tile.x, tile.y, tile.width, tile.height, 0, 0).setOrigin(0);
            solids.add(obj);
          }

          for (const tile of level.platforms) {
            const obj = this.add.rectangle(tile.x, tile.y, tile.width, tile.height, 0, 0).setOrigin(0);
            platforms.add(obj);
            const body = obj.body as Phaser.Physics.Arcade.StaticBody;
            body.checkCollision.down = false;
            body.checkCollision.left = false;
            body.checkCollision.right = false;
          }

          this.decoyRuntimes = level.decoys.map((tile, index) => {
            const obj = this.add.rectangle(tile.x, tile.y, tile.width, 6, 0, 0).setOrigin(0);
            decoysGroup.add(obj);
            const body = obj.body as Phaser.Physics.Arcade.StaticBody;
            body.checkCollision.down = false;
            body.checkCollision.left = false;
            body.checkCollision.right = false;
            obj.setData('decoyIndex', index);
            return { index, body, state: 'intact', timerMs: 0 };
          });

          this.invisibleRuntimes = level.invisibles.map((tile, index) => {
            const obj = this.add.rectangle(tile.x, tile.y, tile.width, tile.height, 0, 0).setOrigin(0);
            invisiblesGroup.add(obj);
            const body = obj.body as Phaser.Physics.Arcade.StaticBody;
            obj.setData('invisibleIndex', index);
            return { index, body, revealed: false };
          });

          this.fallingRuntimes = level.fallingTraps.map((tile, index) => ({
            index,
            x: tile.x,
            y: tile.y,
            baseX: tile.x,
            baseY: tile.y,
            state: 'armed',
            timerMs: 0,
          }));

          this.physics.add.collider(this.player, solids);
          this.physics.add.collider(this.player, platforms, undefined, (_player, platform) => {
            const surface = (platform as Phaser.GameObjects.Rectangle).body as Phaser.Physics.Arcade.StaticBody;
            return this.body.velocity.y >= 0 && this.body.prev.y + this.body.height <= surface.top + 1;
          });
          this.physics.add.collider(
            this.player,
            decoysGroup,
            (_player, decoyObj) => {
              const idx = (decoyObj as Phaser.GameObjects.Rectangle).getData('decoyIndex') as number;
              const runtime = this.decoyRuntimes[idx];
              if (runtime && runtime.state === 'intact') {
                runtime.state = 'shaking';
                runtime.timerMs = DECOY_COLLAPSE_MS;
                this.triggerNarrative('decoy_trap');
              }
            },
            (_player, decoyObj) => {
              const idx = (decoyObj as Phaser.GameObjects.Rectangle).getData('decoyIndex') as number;
              const runtime = this.decoyRuntimes[idx];
              if (!runtime || runtime.state === 'broken') return false;
              const surface = runtime.body;
              return this.body.velocity.y >= 0 && this.body.prev.y + this.body.height <= surface.top + 1;
            },
          );

          // 猫里奥隐形砖：未显形时只拦截从下方顶撞，撞出后变成永久实心砖！
          this.physics.add.collider(
            this.player,
            invisiblesGroup,
            (_player, invObj) => {
              const idx = (invObj as Phaser.GameObjects.Rectangle).getData('invisibleIndex') as number;
              const runtime = this.invisibleRuntimes[idx];
              if (runtime && !runtime.revealed) {
                runtime.revealed = true;
                this.body.setVelocityY(75);
                this.movement.cut = true;
                this.movement.hold = RULES.holdFrames;
                this.visuals.revealInvisible(idx);
                this.triggerNarrative('invisible_trap');
              }
            },
            (_player, invObj) => {
              const idx = (invObj as Phaser.GameObjects.Rectangle).getData('invisibleIndex') as number;
              const runtime = this.invisibleRuntimes[idx];
              if (!runtime) return false;
              if (runtime.revealed) return true;
              const surface = runtime.body;
              return this.body.velocity.y < 0 && this.body.prev.y >= surface.bottom - 3;
            },
          );

          const cam = this.cameras.main;
          cam.setBounds(0, 0, level.width, level.height);
          cam.setRoundPixels(true);
          cam.startFollow(this.player, true, reducedMotion ? 1 : 0.14, reducedMotion ? 1 : 0.12);
          cam.setDeadzone(64, 48);

          this.game.events.on(Phaser.Core.Events.BLUR, this.clearClock, this);
          this.game.events.on(Phaser.Core.Events.HIDDEN, this.clearClock, this);
          this.game.events.on(Phaser.Core.Events.VISIBLE, this.clearClock, this);
          this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
            this.game.events.off(Phaser.Core.Events.BLUR, this.clearClock, this);
            this.game.events.off(Phaser.Core.Events.HIDDEN, this.clearClock, this);
            this.game.events.off(Phaser.Core.Events.VISIBLE, this.clearClock, this);
          });

          host.querySelector('canvas')?.setAttribute('aria-hidden', 'true');
          this.visuals.updatePlayer(this.body.x, this.body.y, this.animState.anim, this.animState.facing);
          this.triggerNarrative('start');
          this.emitSnapshot(true);

          resolve({
            retry: () => this.retry(false),
            restartFull: () => this.retry(true),
            destroy: () => {
              disposed = true;
              input.clear();
              game.destroy(true);
            },
          });
        } catch (error) {
          disposed = true;
          game.destroy(true);
          reject(error);
        }
      }

      private clearClock() {
        input.clear();
        this.loop.reset();
      }

      private isWindActive(): boolean {
        if (this.run.zoneIndex !== 2) return false;
        return (this.elapsedMs % WIND_CYCLE_MS) >= WIND_ACTIVE_START_MS;
      }

      private isDashReady(): boolean {
        return this.run.hasDash && this.movement.dashCooldown === 0 && this.movement.dashTimer === 0;
      }

      private triggerNarrative(key: StoryTriggerKey) {
        this.storyFeed = triggerStory(this.storyFeed, key, this.elapsedMs);
      }

      private emitSnapshot(force = false) {
        const activeStory = getActiveStoryLine(this.storyFeed, this.elapsedMs);
        const dashReady = this.isDashReady();
        const windActive = this.isWindActive();
        if (
          !force
          && this.run === this.lastEmittedRun
          && activeStory?.id === this.lastEmittedStoryId
          && dashReady === this.lastEmittedDashReady
          && windActive === this.lastEmittedWindActive
        ) return;
        this.lastEmittedRun = this.run;
        this.lastEmittedStoryId = activeStory?.id;
        this.lastEmittedDashReady = dashReady;
        this.lastEmittedWindActive = windActive;
        onStatus({ run: this.run, activeStory, dashReady, windActive });
      }

      private stepDecoys(dtMs: number) {
        for (const decoy of this.decoyRuntimes) {
          if (decoy.state !== 'shaking') continue;
          decoy.timerMs -= dtMs;
          const visual = this.visuals.decoys[decoy.index];
          if (decoy.timerMs <= 0) {
            decoy.state = 'broken';
            decoy.body.enable = false;
            visual.sprite.setVisible(false);
            this.visuals.spawnDecoyBreakFx(visual.baseX, visual.baseY);
          } else if (!reducedMotion) {
            const jitter = Math.sin(decoy.timerMs * 0.14) * 2;
            visual.sprite.setPosition(Math.round(visual.baseX + jitter), visual.baseY);
          }
        }
      }

      private stepFallingTraps(dtMs: number, playerCenterX: number, playerY: number) {
        const dtSec = dtMs / 1000;
        for (const trap of this.fallingRuntimes) {
          const visual = this.visuals.fallingTraps[trap.index];
          if (trap.state === 'armed') {
            const trapCenterX = trap.x + RULES.tile / 2;
            if (Math.abs(playerCenterX - trapCenterX) < 38 && playerY > trap.y - 8 && playerY < trap.y + 220) {
              trap.state = 'warning';
              trap.timerMs = FALLING_WARN_MS;
              visual.glow.setAlpha(0.75);
              this.triggerNarrative('falling_trap');
            }
          } else if (trap.state === 'warning') {
            trap.timerMs -= dtMs;
            if (!reducedMotion) {
              const jitter = Math.sin(trap.timerMs * 0.25) * 2;
              visual.sprite.setPosition(Math.round(trap.baseX + jitter), trap.baseY);
            }
            if (trap.timerMs <= 0) {
              trap.state = 'falling';
              visual.cable.setVisible(false);
            }
          } else if (trap.state === 'falling') {
            trap.y += FALLING_SPEED_PX_S * dtSec;
            visual.sprite.setPosition(trap.baseX, Math.round(trap.y));
            visual.glow.setPosition(trap.baseX + 8, Math.round(trap.y + 8));
            if (trap.y > DECK_LEVEL.height + 24) {
              trap.state = 'settled';
              visual.sprite.setVisible(false);
              visual.glow.setVisible(false);
            }
          }
        }
      }

      private handleDamage(sourceX: number) {
        if (this.invulnTimerMs > 0 || this.run.status !== 'playing') return;
        const result = applyDamage(this.run, 1);
        this.run = result.run;
        const px = this.body.x + this.body.width / 2;
        const py = this.body.y + this.body.height / 2;
        this.visuals.spawnHitFx(px, py, result.absorbedByShield);

        if (result.recalled) {
          input.clear();
          this.emitSnapshot(true);
          return;
        }
        this.invulnTimerMs = RULES.invulnMs;
        this.knockbackTimerMs = KNOCKBACK_MS;
        const pushDir = px < sourceX ? -1 : 1;
        this.knockbackVx = pushDir * RULES.knockbackVx * 60;
        this.movement.dashTimer = 0;
        this.body.setAllowGravity(true);
        this.body.setVelocity(this.knockbackVx, RULES.knockbackVy * 60);
        this.emitSnapshot(true);
      }

      private fixedStep() {
        if (this.run.status !== 'playing') return;
        const level = DECK_LEVEL;
        const prevAirJumpUsed = this.movement.airJumpUsed;
        const groundedBefore = this.body.blocked.down || this.body.touching.down;
        const windActive = this.isWindActive();
        const windVx = windActive ? -RULES.windForce * 60 : 0;

        this.invulnTimerMs = Math.max(0, this.invulnTimerMs - RULES.stepMs);
        this.knockbackTimerMs = Math.max(0, this.knockbackTimerMs - RULES.stepMs);
        this.dashFxCooldownMs = Math.max(0, this.dashFxCooldownMs - RULES.stepMs);

        const decision = decideMovement(
          this.movement,
          input.sample(),
          groundedBefore,
          this.body.velocity.y,
          this.run.hasDoubleJump,
          { hasDash: this.run.hasDash, windVx },
        );
        this.movement = decision.state;
        const justAirJumped = !prevAirJumpUsed && this.movement.airJumpUsed;
        if (justAirJumped) {
          this.visuals.spawnDoubleJumpFx(
            this.body.x + RULES.bodyWidth / 2,
            this.body.y + RULES.bodyHeight,
            this.animState.facing,
          );
        }

        // 冲刺期间关闭重力使竖直速度严格归零，与 movement.ts 纯物理模拟完全一致
        if (decision.dashing) {
          this.body.setAllowGravity(false);
          this.body.setVelocity(decision.vx, 0);
          if (this.dashFxCooldownMs <= 0) {
            this.visuals.spawnDashFx(
              this.body.x + RULES.bodyWidth / 2,
              this.body.y + RULES.bodyHeight,
              this.movement.dashDir,
            );
            this.dashFxCooldownMs = 45;
          }
        } else {
          this.body.setAllowGravity(true);
          const vx = this.knockbackTimerMs > 0 ? this.knockbackVx : decision.vx;
          this.body.setVelocity(vx, decision.vy);
        }

        // 每步同步一次 GameObject；否则补多步时 preUpdate 会从旧渲染位置重置 Body。
        this.physics.world.update(0, RULES.stepMs);
        this.physics.world.postUpdate();

        if (this.body.blocked.up) {
          this.movement.cut = true;
          this.movement.hold = RULES.holdFrames;
        }

        const groundedAfter = this.body.blocked.down || this.body.touching.down;
        const justLanded = !this.wasGrounded && groundedAfter;
        if (justLanded) {
          this.visuals.spawnLandDust(this.body.x + RULES.bodyWidth / 2, this.body.y + RULES.bodyHeight);
        }
        this.wasGrounded = groundedAfter;

        this.stepDecoys(RULES.stepMs);

        const rect = { x: this.body.x, y: this.body.y, width: this.body.width, height: this.body.height };
        const centerX = rect.x + rect.width / 2;
        this.stepFallingTraps(RULES.stepMs, centerX, rect.y);

        // 动态更新当前区域与光照区索引
        const section = resolveSection(centerX);
        const prevZone = this.run.zoneIndex;
        this.run = setSection(this.run, section.title, section.zoneIndex);
        if (prevZone !== 2 && section.zoneIndex === 2) {
          this.triggerNarrative('sunlit_deck');
        }

        // PRTS 检查点激活
        level.checkpoints.forEach((cp, idx) => {
          const cpZone = { x: cp.x - 10, y: cp.y - 24, width: cp.width + 20, height: cp.height + 28 };
          if (idx > this.run.checkpointIndex && overlaps(rect, cpZone)) {
            this.run = activateCheckpoint(this.run, idx);
            this.visuals.activateCheckpointVisual(idx);
            this.triggerNarrative('checkpoint');
          }
        });

        // 道具拾取：应急理智顶液（回血/满血转护盾）
        level.sanityPickups.forEach((item, idx) => {
          if (this.collectedSanity.has(idx)) return;
          const zone = { x: item.x - 4, y: item.y - 8, width: item.width + 8, height: item.height + 10 };
          if (overlaps(rect, zone)) {
            const res = healOrShield(this.run);
            this.run = res.run;
            this.collectedSanity.add(idx);
            this.visuals.collectPickupVisual('sanity', idx);
            this.triggerNarrative('sanity_pickup');
          }
        });

        // 道具拾取：全新装置（+1 护盾）
        level.shieldPickups.forEach((item, idx) => {
          if (this.collectedShield.has(idx)) return;
          const zone = { x: item.x - 4, y: item.y - 8, width: item.width + 8, height: item.height + 10 };
          if (overlaps(rect, zone)) {
            this.run = grantShield(this.run);
            this.collectedShield.add(idx);
            this.visuals.collectPickupVisual('shield', idx);
          }
        });

        // 道具拾取：至纯源石（可露希尔私房钱收集）
        level.originitePickups.forEach((item, idx) => {
          if (this.collectedOriginite.has(idx)) return;
          const zone = { x: item.x - 4, y: item.y - 8, width: item.width + 8, height: item.height + 10 };
          if (overlaps(rect, zone)) {
            this.run = collectOriginite(this.run);
            this.collectedOriginite.add(idx);
            this.visuals.collectPickupVisual('originite', idx);
            this.triggerNarrative('originite_pickup');
          }
        });

        // 极境互动：解锁二段跳
        if (level.elysium) {
          const distToElysium = Math.hypot(rect.x - level.elysium.x, rect.y - level.elysium.y);
          if (distToElysium < 145) this.triggerNarrative('elysium_near');
          const elysiumZone = {
            x: level.elysium.x - 14,
            y: level.elysium.y - 24,
            width: level.elysium.width + 28,
            height: level.elysium.height + 36,
          };
          if (!this.run.rescuedElysium && overlaps(rect, elysiumZone)) {
            this.run = unlockDoubleJump(this.run);
            this.visuals.spawnElysiumRescueFx();
            this.triggerNarrative('elysium_rescue');
          }
        }

        // 棘刺互动
        if (level.thorns) {
          const thornsZone = {
            x: level.thorns.x - 32,
            y: level.thorns.y - 32,
            width: level.thorns.width + 64,
            height: level.thorns.height + 40,
          };
          if (!this.run.metThorns && overlaps(rect, thornsZone)) {
            this.run = markThornsMet(this.run);
            this.visuals.spawnThornsFx();
            this.triggerNarrative('thorns_cameo');
          }
        }

        // 可露希尔互动：配发【工程冲刺推进器】+【全新护盾装置】
        if (level.closure) {
          const distToClosure = Math.hypot(rect.x - level.closure.x, rect.y - level.closure.y);
          if (distToClosure < 140) this.triggerNarrative('closure_near');
          const closureZone = {
            x: level.closure.x - 24,
            y: level.closure.y - 36,
            width: level.closure.width + 48,
            height: level.closure.height + 40,
          };
          if (!this.run.metClosure && overlaps(rect, closureZone)) {
            this.run = unlockClosureGear(this.run);
            this.visuals.spawnClosureGiftFx();
            this.triggerNarrative('closure_gift');
          }
        }

        // 猫里奥纸板假博士互动
        if (level.fakeGoal && !this.run.hitFakeGoal) {
          const fakeZone = {
            x: level.fakeGoal.x - 18,
            y: level.fakeGoal.y - 34,
            width: level.fakeGoal.width + 36,
            height: level.fakeGoal.height + 38,
          };
          if (overlaps(rect, fakeZone)) {
            this.run = markFakeGoalHit(this.run);
            this.visuals.revealFakeDoctor();
            this.triggerNarrative('fake_doctor');
          }
        }

        // 1. 坠入无底深渊：直接触发凯尔希回收
        const fellInPit = this.body.y > level.height - 4;
        if (fellInPit) {
          input.clear();
          this.run = finishStep(this.run, true, false);
          this.emitSnapshot(true);
          return;
        }

        // 2. 尖刺与下坠陷阱：扣除护盾/生命值，含击退与短暂无敌帧
        const hitHazard = level.hazards.find((hazard) => overlaps(rect, hazard));
        if (hitHazard) {
          this.handleDamage(hitHazard.x + hitHazard.width / 2);
          if (this.run.status !== 'playing') return;
        }
        const hitTrap = this.fallingRuntimes.find(
          (trap) => trap.state === 'falling' && overlaps(rect, { x: trap.baseX + 2, y: trap.y + 2, width: 12, height: 14 }),
        );
        if (hitTrap) {
          this.handleDamage(hitTrap.baseX + 8);
          if (this.run.status !== 'playing') return;
        }

        // 3. 真终点营救博士
        const goalZone = {
          x: level.goal.x - 12,
          y: level.goal.y - 26,
          width: level.goal.width + 24,
          height: level.goal.height + 32,
        };
        const reachedGoal = overlaps(rect, goalZone);
        const next = finishStep(this.run, false, reachedGoal);

        this.animState = updateCatAnim(this.animState, {
          vx: this.body.velocity.x,
          vy: this.body.velocity.y,
          grounded: groundedAfter,
          justLanded,
          justAirJumped: justAirJumped || decision.dashing,
          completed: next.status === 'complete',
          dtMs: RULES.stepMs,
        });

        if (next.status !== this.run.status) {
          input.clear();
          this.run = next;
          if (next.status === 'complete') {
            this.triggerNarrative('goal_doctor');
          }
          this.emitSnapshot(true);
        } else {
          this.emitSnapshot(false);
        }
      }

      private retry(fullReset: boolean) {
        const level = DECK_LEVEL;
        const wasComplete = this.run.status === 'complete';
        this.clearClock();
        this.movement = createMovement();
        this.animState = createCatAnimState();
        this.invulnTimerMs = 0;
        this.knockbackTimerMs = 0;
        this.wasGrounded = false;
        this.body.setAllowGravity(true);

        if (fullReset || wasComplete) {
          this.run = createRun(level.originitePickups.length);
          this.storyFeed = createStoryFeed();
          this.collectedSanity.clear();
          this.collectedShield.clear();
          this.collectedOriginite.clear();
          this.triggerNarrative('start');
        } else {
          const spawnPos = getSpawnForCheckpoint(this.run.checkpointIndex);
          const sec = resolveSection(spawnPos.x + RULES.bodyWidth / 2);
          this.run = setSection(retryRun(this.run), sec.title, sec.zoneIndex);
          // 从检查点复活时刷新回血与护盾道具，防止卡关，同时保留已收集源石
          this.collectedSanity.clear();
          this.collectedShield.clear();
        }

        const respawn = getSpawnForCheckpoint(this.run.checkpointIndex);
        this.body.reset(respawn.x, respawn.y);
        this.body.setVelocity(0, 0);

        for (const decoy of this.decoyRuntimes) {
          decoy.state = 'intact';
          decoy.timerMs = 0;
          decoy.body.enable = true;
        }
        for (const inv of this.invisibleRuntimes) {
          inv.revealed = false;
        }
        for (const trap of this.fallingRuntimes) {
          trap.state = 'armed';
          trap.timerMs = 0;
          trap.x = trap.baseX;
          trap.y = trap.baseY;
        }

        this.visuals.resetVisuals({
          hasDoubleJump: this.run.hasDoubleJump,
          metClosure: this.run.metClosure,
          hitFakeGoal: this.run.hitFakeGoal,
          checkpointIndex: this.run.checkpointIndex,
          collectedOriginite: this.collectedOriginite,
        });
        this.visuals.updatePlayer(this.body.x, this.body.y, this.animState.anim, this.animState.facing, {
          shield: this.run.shield,
          timeMs: this.elapsedMs,
        });
        this.emitSnapshot(true);
      }

      update(time: number, delta: number) {
        if (disposed || !this.body) return;
        const clampedDelta = Math.min(Math.max(delta, 0), 50);
        if (!document.hidden && document.hasFocus()) {
          this.elapsedMs += clampedDelta;
          this.loop.advance(delta);
        }
        this.visuals.updatePlayer(this.body.x, this.body.y, this.animState.anim, this.animState.facing, {
          invuln: this.invulnTimerMs > 0,
          dashing: this.movement.dashTimer > 0,
          shield: this.run.shield,
          timeMs: this.elapsedMs,
        });
        this.visuals.updateCameraEffects(this.cameras.main, time, clampedDelta, this.isWindActive());
        this.emitSnapshot(false);
      }
    }

    let game: Phaser.Game;
    try {
      game = new Phaser.Game({
        type: Phaser.AUTO,
        parent: host,
        width: RULES.width,
        height: RULES.height,
        scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
        backgroundColor: THEME.background,
        pixelArt: true,
        roundPixels: true,
        banner: false,
        audio: { noAudio: true },
        physics: {
          default: 'arcade',
          arcade: {
            gravity: { x: 0, y: RULES.gravity * 3600 },
            fixedStep: true,
            fps: 60,
            customUpdate: true,
          },
        },
        scene: RhodesDeckScene,
      });
    } catch (error) {
      reject(error);
    }
  });
}
