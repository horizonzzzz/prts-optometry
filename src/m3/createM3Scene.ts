import Phaser from 'phaser';
import bgCargoUrl from '../../assets/m3/bg-rhodes-cargo.png';
import bgFarUrl from '../../assets/m3/bg-rhodes-far.png';
import bgGreenhouseUrl from '../../assets/m3/bg-rhodes-greenhouse.png';
import bgInteriorUrl from '../../assets/m3/bg-rhodes-interior.png';
import bgMidUrl from '../../assets/m3/bg-rhodes-mid.png';
import bgSunFarUrl from '../../assets/m3/bg-rhodes-sun-far.png';
import bgTrainingUrl from '../../assets/m3/bg-rhodes-training.png';
import bgWorkshopUrl from '../../assets/m3/bg-rhodes-workshop.png';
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
  activateRoomCheckpoint,
  applyDamage,
  collectOriginiteById,
  createRun,
  enterRoom,
  finishStep,
  grantShield,
  healOrShield,
  markFakeGoalHit,
  markThornsMet,
  retryRun,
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
  BG_CARGO_KEY,
  BG_FAR_KEY,
  BG_GREENHOUSE_KEY,
  BG_INTERIOR_KEY,
  BG_MID_KEY,
  BG_SUN_FAR_KEY,
  BG_TRAINING_KEY,
  BG_WORKSHOP_KEY,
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
import { overlaps } from './world/level';
import {
  getRoom,
  INITIAL_ROOM_ID,
  TOTAL_ORIGINITE_COUNT,
  WORLD_ROOM_LIST,
  type RoomId,
  type RoomTheme,
  type WorldRoom,
} from './world/worldMap';

export type M3SceneSnapshot = Readonly<{
  run: Run;
  activeStory?: StoryLine;
  dashReady?: boolean;
  windActive?: boolean;
  playerNorm?: Readonly<{ x: number; y: number }>;
}>;

export type M3Scene = {
  retry(): void;
  restartFull?(): void;
  setPaused?(paused: boolean): void;
  destroy(): void;
};

const DECOY_COLLAPSE_MS = 260;
const FALLING_WARN_MS = 210;
const FALLING_SPEED_PX_S = 320;
const KNOCKBACK_MS = 180;
const TRANSITION_LOCK_MS = 240;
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

type RoomInitData = Readonly<{
  roomId?: RoomId;
  spawnX?: number;
  spawnY?: number;
  facing?: 1 | -1;
}>;

// 为全图检查点分配稳定全局序号（0..2），供 HUD 与小地图显示 CP-01 ~ CP-03
const GLOBAL_CHECKPOINT_INDEX = new Map<string, number>();
{
  let seq = 0;
  for (const room of WORLD_ROOM_LIST) {
    room.level.checkpoints.forEach((_, idx) => {
      GLOBAL_CHECKPOINT_INDEX.set(`${room.id}:${idx}`, seq);
      seq += 1;
    });
  }
}

function themeToZoneIndex(theme: RoomTheme): 0 | 1 | 2 {
  if (theme === 'sunlit') return 2;
  if (theme === 'workshop' || theme === 'greenhouse' || theme === 'training') return 1;
  return 0;
}

function getInitialSpawn(): Readonly<{ roomId: RoomId; x: number; y: number }> {
  const initialRoom = getRoom(INITIAL_ROOM_ID);
  const spawn = initialRoom.level.spawn ?? { x: 48, y: 358 };
  return { roomId: INITIAL_ROOM_ID, x: spawn.x, y: spawn.y };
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
    let resolved = false;
    let paused = false;

    // 跨房间持久状态留在场景外层，切房 restart 时不会丢失
    let run: Run = createRun(TOTAL_ORIGINITE_COUNT);
    let storyFeed: StoryFeed = createStoryFeed();
    let elapsedMs = 0;
    const collectedSanity = new Set<string>();
    const collectedShield = new Set<string>();
    const activatedCheckpoints = new Set<string>();
    let activeSceneRef: RhodesWorldScene | null = null;

    class RhodesWorldScene extends Phaser.Scene {
      private room!: WorldRoom;
      private player!: Phaser.GameObjects.Rectangle;
      private body!: Phaser.Physics.Arcade.Body;
      private visuals!: SceneVisuals;
      private decoyRuntimes: DecoyRuntime[] = [];
      private invisibleRuntimes: InvisibleRuntime[] = [];
      private fallingRuntimes: FallingTrapRuntime[] = [];
      private movement = createMovement();
      private animState: CatAnimState = createCatAnimState();
      private invulnTimerMs = 0;
      private knockbackTimerMs = 0;
      private knockbackVx = 0;
      private dashFxCooldownMs = 0;
      private transitionLockMs = 0;
      private transitioning = false;
      private wasGrounded = false;
      private lastEmittedRun?: Run;
      private lastEmittedStoryId?: string;
      private lastEmittedDashReady?: boolean;
      private lastEmittedWindActive?: boolean;
      private lastEmittedNormX = -1;
      private lastEmittedNormY = -1;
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
        if (!this.textures.exists(BG_GREENHOUSE_KEY)) this.load.image(BG_GREENHOUSE_KEY, bgGreenhouseUrl);
        if (!this.textures.exists(BG_TRAINING_KEY)) this.load.image(BG_TRAINING_KEY, bgTrainingUrl);
        if (!this.textures.exists(BG_WORKSHOP_KEY)) this.load.image(BG_WORKSHOP_KEY, bgWorkshopUrl);
        if (!this.textures.exists(BG_CARGO_KEY)) this.load.image(BG_CARGO_KEY, bgCargoUrl);
        if (!this.textures.exists(ITEM_SANITY_KEY)) this.load.image(ITEM_SANITY_KEY, itemSanityUrl);
        if (!this.textures.exists(ITEM_DEVICE_KEY)) this.load.image(ITEM_DEVICE_KEY, itemDeviceUrl);
        if (!this.textures.exists(ITEM_ORIGINITE_KEY)) this.load.image(ITEM_ORIGINITE_KEY, itemOriginiteUrl);
      }

      create(data?: RoomInitData) {
        if (disposed) return;
        try {
          activeSceneRef = this;
          const initial = getInitialSpawn();
          const roomId: RoomId = data?.roomId ?? initial.roomId;
          const spawnX = data?.spawnX ?? initial.x;
          const spawnY = data?.spawnY ?? initial.y;
          this.room = getRoom(roomId);
          const level = this.room.level;

          this.movement = createMovement();
          this.animState = createCatAnimState();
          if (data?.facing) {
            this.movement.facing = data.facing;
            this.animState = { ...this.animState, facing: data.facing };
          }
          this.invulnTimerMs = 0;
          this.knockbackTimerMs = 0;
          this.dashFxCooldownMs = 0;
          this.transitionLockMs = TRANSITION_LOCK_MS;
          this.transitioning = false;
          this.wasGrounded = false;
          this.loop.reset();

          const world = this.physics.world;
          world.forceX = false;

          const cpCodes = level.checkpoints.map((_, idx) => {
            const gIdx = GLOBAL_CHECKPOINT_INDEX.get(`${roomId}:${idx}`) ?? idx;
            return `CP-0${gIdx + 1}`;
          });

          this.visuals = drawScene(this, this.room, reducedMotion, cpCodes);

          this.player = this.add.rectangle(spawnX, spawnY, RULES.bodyWidth, RULES.bodyHeight, 0, 0).setOrigin(0);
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
          cam.startFollow(this.player, true, reducedMotion ? 1 : 0.16, reducedMotion ? 1 : 0.14);
          cam.setDeadzone(56, 48);
          cam.centerOn(spawnX + RULES.bodyWidth / 2, spawnY + RULES.bodyHeight / 2);
          if (!reducedMotion && resolved) {
            cam.fadeIn(140, 9, 14, 20);
          }

          this.game.events.on(Phaser.Core.Events.BLUR, this.clearClock, this);
          this.game.events.on(Phaser.Core.Events.HIDDEN, this.clearClock, this);
          this.game.events.on(Phaser.Core.Events.VISIBLE, this.clearClock, this);
          this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
            this.game.events.off(Phaser.Core.Events.BLUR, this.clearClock, this);
            this.game.events.off(Phaser.Core.Events.HIDDEN, this.clearClock, this);
            this.game.events.off(Phaser.Core.Events.VISIBLE, this.clearClock, this);
          });

          // 同步当前房间的持久化拾取、检查点与干员状态
          run = enterRoom(run, roomId, this.room.title, themeToZoneIndex(this.room.theme));
          const roomActivatedCps = new Set<number>();
          level.checkpoints.forEach((_, idx) => {
            if (activatedCheckpoints.has(`${roomId}:${idx}`)) roomActivatedCps.add(idx);
          });
          const roomSanity = new Set<number>();
          level.sanityPickups.forEach((_, idx) => {
            if (collectedSanity.has(`${roomId}:${idx}`)) roomSanity.add(idx);
          });
          const roomShield = new Set<number>();
          level.shieldPickups.forEach((_, idx) => {
            if (collectedShield.has(`${roomId}:${idx}`)) roomShield.add(idx);
          });
          const roomOriginite = new Set<number>();
          level.originitePickups.forEach((_, idx) => {
            if (run.collectedOriginiteIds.includes(`${roomId}:${idx}`)) roomOriginite.add(idx);
          });
          this.visuals.syncPersistentState({
            hasDoubleJump: run.hasDoubleJump,
            metClosure: run.metClosure,
            metThorns: run.metThorns,
            hitFakeGoal: run.hitFakeGoal,
            activatedCheckpoints: roomActivatedCps,
            collectedSanity: roomSanity,
            collectedShield: roomShield,
            collectedOriginite: roomOriginite,
          });

          host.querySelector('canvas')?.setAttribute('aria-hidden', 'true');
          this.visuals.updatePlayer(this.body.x, this.body.y, this.animState.anim, this.animState.facing, {
            shield: run.shield,
            timeMs: elapsedMs,
          });

          if (!resolved) {
            this.triggerNarrative('start');
          } else if (this.room.enterStory) {
            this.triggerNarrative(this.room.enterStory);
          }
          this.emitSnapshot(true);

          if (!resolved) {
            resolved = true;
            resolve({
              retry: () => activeSceneRef?.retry(false),
              restartFull: () => activeSceneRef?.retry(true),
              setPaused: (nextPaused: boolean) => {
                paused = nextPaused;
                if (nextPaused) {
                  input.clear();
                  activeSceneRef?.clearClock();
                }
              },
              destroy: () => {
                disposed = true;
                input.clear();
                game.destroy(true);
              },
            });
          }
        } catch (error) {
          if (!resolved) {
            disposed = true;
            game.destroy(true);
            reject(error);
          }
        }
      }

      clearClock() {
        input.clear();
        this.loop.reset();
      }

      private isWindActive(): boolean {
        if (!this.room.hasWind) return false;
        return (elapsedMs % WIND_CYCLE_MS) >= WIND_ACTIVE_START_MS;
      }

      private isDashReady(): boolean {
        return run.hasDash && this.movement.dashCooldown === 0 && this.movement.dashTimer === 0;
      }

      private triggerNarrative(key: StoryTriggerKey) {
        storyFeed = triggerStory(storyFeed, key, elapsedMs);
      }

      private getPlayerNorm(): Readonly<{ x: number; y: number }> {
        const level = this.room.level;
        const cx = this.body ? this.body.x + this.body.width / 2 : 0;
        const cy = this.body ? this.body.y + this.body.height / 2 : 0;
        return {
          x: Math.max(0, Math.min(1, cx / level.width)),
          y: Math.max(0, Math.min(1, cy / level.height)),
        };
      }

      private emitSnapshot(force = false) {
        const activeStory = getActiveStoryLine(storyFeed, elapsedMs);
        const dashReady = this.isDashReady();
        const windActive = this.isWindActive();
        const playerNorm = this.getPlayerNorm();
        const movedEnough = Math.abs(playerNorm.x - this.lastEmittedNormX) >= 0.03
          || Math.abs(playerNorm.y - this.lastEmittedNormY) >= 0.05;
        if (
          !force
          && !movedEnough
          && run === this.lastEmittedRun
          && activeStory?.id === this.lastEmittedStoryId
          && dashReady === this.lastEmittedDashReady
          && windActive === this.lastEmittedWindActive
        ) return;
        this.lastEmittedRun = run;
        this.lastEmittedStoryId = activeStory?.id;
        this.lastEmittedDashReady = dashReady;
        this.lastEmittedWindActive = windActive;
        this.lastEmittedNormX = playerNorm.x;
        this.lastEmittedNormY = playerNorm.y;
        onStatus({ run, activeStory, dashReady, windActive, playerNorm });
      }

      private transitionToRoom(targetRoom: RoomId, targetSpawn: Readonly<{ x: number; y: number }>) {
        if (this.transitioning) return;
        this.transitioning = true;
        const facing = this.movement.facing;
        this.body.setVelocity(0, 0);
        this.body.setAllowGravity(false);
        const nextData: RoomInitData = {
          roomId: targetRoom,
          spawnX: targetSpawn.x,
          spawnY: targetSpawn.y,
          facing,
        };
        if (reducedMotion) {
          this.scene.restart(nextData);
          return;
        }
        this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
          if (!disposed) this.scene.restart(nextData);
        });
        this.cameras.main.fadeOut(110, 9, 14, 20);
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
        const level = this.room.level;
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
            if (trap.y > level.height + 24) {
              trap.state = 'settled';
              visual.sprite.setVisible(false);
              visual.glow.setVisible(false);
            }
          }
        }
      }

      private handleDamage(sourceX: number) {
        if (this.invulnTimerMs > 0 || run.status !== 'playing') return;
        const result = applyDamage(run, 1);
        run = result.run;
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
        if (run.status !== 'playing' || this.transitioning || paused) return;
        const level = this.room.level;
        const roomId = this.room.id;
        const prevAirJumpUsed = this.movement.airJumpUsed;
        const groundedBefore = this.body.blocked.down || this.body.touching.down;
        const windActive = this.isWindActive();
        const windVx = windActive ? -RULES.windForce * 60 : 0;

        this.invulnTimerMs = Math.max(0, this.invulnTimerMs - RULES.stepMs);
        this.knockbackTimerMs = Math.max(0, this.knockbackTimerMs - RULES.stepMs);
        this.dashFxCooldownMs = Math.max(0, this.dashFxCooldownMs - RULES.stepMs);
        this.transitionLockMs = Math.max(0, this.transitionLockMs - RULES.stepMs);

        const decision = decideMovement(
          this.movement,
          input.sample(),
          groundedBefore,
          this.body.velocity.y,
          run.hasDoubleJump,
          {
            hasDash: run.hasDash,
            windVx,
            dashCooldownFrames: run.metThorns ? RULES.destrezaDashCooldownFrames : RULES.dashCooldownFrames,
          },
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

        if (decision.dashing) {
          this.body.setAllowGravity(false);
          this.body.setVelocity(decision.vx, 0);
          if (this.dashFxCooldownMs <= 0) {
            this.visuals.spawnDashFx(
              this.body.x + RULES.bodyWidth / 2,
              this.body.y + RULES.bodyHeight,
              this.movement.dashDir,
              run.metThorns,
            );
            this.dashFxCooldownMs = 45;
          }
        } else {
          this.body.setAllowGravity(true);
          const vx = this.knockbackTimerMs > 0 ? this.knockbackVx : decision.vx;
          this.body.setVelocity(vx, decision.vy);
        }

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

        // 优先检测门洞出口（确保底部竖井通道先于深渊坠落触发！）
        if (this.transitionLockMs <= 0) {
          const hitExit = this.room.exits.find((exit) => overlaps(rect, exit.zone));
          if (hitExit) {
            this.transitionToRoom(hitExit.targetRoom, hitExit.targetSpawn);
            return;
          }
        }

        // PRTS 检查点激活（支持任意顺序切换最新复活锚点房间）
        level.checkpoints.forEach((cp, idx) => {
          const cpKey = `${roomId}:${idx}`;
          const globalIdx = GLOBAL_CHECKPOINT_INDEX.get(cpKey) ?? idx;
          const cpZone = { x: cp.x - 10, y: cp.y - 24, width: cp.width + 20, height: cp.height + 28 };
          if (overlaps(rect, cpZone)) {
            const pos = {
              x: cp.x + (RULES.tile - RULES.bodyWidth) / 2,
              y: cp.y + RULES.tile - RULES.bodyHeight,
            };
            const firstTime = !activatedCheckpoints.has(cpKey);
            const changedAnchor = run.checkpointIndex !== globalIdx || run.checkpointRoomId !== roomId;
            if (firstTime || changedAnchor) {
              activatedCheckpoints.add(cpKey);
              run = activateRoomCheckpoint(run, globalIdx, roomId, pos);
              this.visuals.activateCheckpointVisual(idx);
              if (firstTime) this.triggerNarrative('checkpoint');
              this.emitSnapshot(true);
            }
          }
        });

        // 道具拾取：应急理智顶液
        level.sanityPickups.forEach((item, idx) => {
          const key = `${roomId}:${idx}`;
          if (collectedSanity.has(key)) return;
          const zone = { x: item.x - 4, y: item.y - 8, width: item.width + 8, height: item.height + 10 };
          if (overlaps(rect, zone)) {
            const res = healOrShield(run);
            run = res.run;
            collectedSanity.add(key);
            this.visuals.collectPickupVisual('sanity', idx);
            this.triggerNarrative('sanity_pickup');
          }
        });

        // 道具拾取：全新装置（+1 护盾）
        level.shieldPickups.forEach((item, idx) => {
          const key = `${roomId}:${idx}`;
          if (collectedShield.has(key)) return;
          const zone = { x: item.x - 4, y: item.y - 8, width: item.width + 8, height: item.height + 10 };
          if (overlaps(rect, zone)) {
            run = grantShield(run);
            collectedShield.add(key);
            this.visuals.collectPickupVisual('shield', idx);
          }
        });

        // 道具拾取：至纯源石（跨房唯一 ID 持久化）
        level.originitePickups.forEach((item, idx) => {
          const key = `${roomId}:${idx}`;
          if (run.collectedOriginiteIds.includes(key)) return;
          const zone = { x: item.x - 4, y: item.y - 8, width: item.width + 8, height: item.height + 10 };
          if (overlaps(rect, zone)) {
            run = collectOriginiteById(run, key);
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
          if (!run.rescuedElysium && overlaps(rect, elysiumZone)) {
            run = unlockDoubleJump(run);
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
          if (!run.metThorns && overlaps(rect, thornsZone)) {
            run = markThornsMet(run);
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
          if (!run.metClosure && overlaps(rect, closureZone)) {
            run = unlockClosureGear(run);
            this.visuals.spawnClosureGiftFx();
            this.triggerNarrative('closure_gift');
          }
        }

        // 猫里奥纸板假博士互动
        if (level.fakeGoal && !run.hitFakeGoal) {
          const fakeZone = {
            x: level.fakeGoal.x - 18,
            y: level.fakeGoal.y - 34,
            width: level.fakeGoal.width + 36,
            height: level.fakeGoal.height + 38,
          };
          if (overlaps(rect, fakeZone)) {
            run = markFakeGoalHit(run);
            this.visuals.revealFakeDoctor();
            this.triggerNarrative('fake_doctor');
          }
        }

        // 1. 坠入非通道深渊：直接触发凯尔希回收
        const fellInPit = this.body.y > level.height - 4;
        if (fellInPit) {
          input.clear();
          run = finishStep(run, true, false);
          this.emitSnapshot(true);
          return;
        }

        // 2. 尖刺与下坠陷阱伤害
        const hitHazard = level.hazards.find((hazard) => overlaps(rect, hazard));
        if (hitHazard) {
          this.handleDamage(hitHazard.x + hitHazard.width / 2);
          if (run.status !== 'playing') return;
        }
        const hitTrap = this.fallingRuntimes.find(
          (trap) => trap.state === 'falling' && overlaps(rect, { x: trap.baseX + 2, y: trap.y + 2, width: 12, height: 14 }),
        );
        if (hitTrap) {
          this.handleDamage(hitTrap.baseX + 8);
          if (run.status !== 'playing') return;
        }

        // 3. 真终点营救博士
        let reachedGoal = false;
        if (level.goal) {
          const goalZone = {
            x: level.goal.x - 12,
            y: level.goal.y - 26,
            width: level.goal.width + 24,
            height: level.goal.height + 32,
          };
          reachedGoal = overlaps(rect, goalZone);
        }
        const next = finishStep(run, false, reachedGoal);

        this.animState = updateCatAnim(this.animState, {
          vx: this.body.velocity.x,
          vy: this.body.velocity.y,
          grounded: groundedAfter,
          justLanded,
          justAirJumped: justAirJumped || decision.dashing,
          completed: next.status === 'complete',
          dtMs: RULES.stepMs,
        });

        if (next.status !== run.status) {
          input.clear();
          run = next;
          if (next.status === 'complete') {
            this.triggerNarrative('goal_doctor');
          }
          this.emitSnapshot(true);
        } else {
          this.emitSnapshot(false);
        }
      }

      retry(fullReset: boolean) {
        const wasComplete = run.status === 'complete';
        this.clearClock();

        if (fullReset || wasComplete) {
          run = createRun(TOTAL_ORIGINITE_COUNT);
          storyFeed = createStoryFeed();
          collectedSanity.clear();
          collectedShield.clear();
          activatedCheckpoints.clear();
          const initial = getInitialSpawn();
          this.triggerNarrative('start');
          this.scene.restart({ roomId: initial.roomId, spawnX: initial.x, spawnY: initial.y, facing: 1 });
          return;
        }

        run = retryRun(run);
        // 检查点复活时刷新回血/护盾补给，保留已解锁能力、探索地图与已收集至纯源石
        collectedSanity.clear();
        collectedShield.clear();
        if (run.checkpointRoomId && run.checkpointPos) {
          this.scene.restart({
            roomId: run.checkpointRoomId,
            spawnX: run.checkpointPos.x,
            spawnY: run.checkpointPos.y,
            facing: 1,
          });
        } else {
          const initial = getInitialSpawn();
          this.scene.restart({ roomId: initial.roomId, spawnX: initial.x, spawnY: initial.y, facing: 1 });
        }
      }

      update(time: number, delta: number) {
        if (disposed || !this.body) return;
        const clampedDelta = Math.min(Math.max(delta, 0), 50);
        if (!paused && !document.hidden && document.hasFocus()) {
          elapsedMs += clampedDelta;
          this.loop.advance(delta);
        }
        this.visuals.updatePlayer(this.body.x, this.body.y, this.animState.anim, this.animState.facing, {
          invuln: this.invulnTimerMs > 0,
          dashing: this.movement.dashTimer > 0,
          shield: run.shield,
          timeMs: elapsedMs,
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
        scene: RhodesWorldScene,
      });
    } catch (error) {
      reject(error);
    }
  });
}
