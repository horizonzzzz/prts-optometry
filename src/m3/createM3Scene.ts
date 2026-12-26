import Phaser from 'phaser';
import bgCargoUrl from '../../assets/m3/bg-rhodes-cargo.png';
import bgCommandUrl from '../../assets/m3/bg-rhodes-command.png';
import bgFarUrl from '../../assets/m3/bg-rhodes-far.png';
import bgGreenhouseUrl from '../../assets/m3/bg-rhodes-greenhouse.png';
import bgInfirmaryUrl from '../../assets/m3/bg-rhodes-infirmary.png';
import bgInteriorUrl from '../../assets/m3/bg-rhodes-interior.png';
import bgMidUrl from '../../assets/m3/bg-rhodes-mid.png';
import bgPipewayUrl from '../../assets/m3/bg-rhodes-pipeway.png';
import bgPrtsCoreUrl from '../../assets/m3/bg-prts-core.png';
import bgSunFarUrl from '../../assets/m3/bg-rhodes-sun-far.png';
import bgTrainingUrl from '../../assets/m3/bg-rhodes-training.png';
import bgWorkshopUrl from '../../assets/m3/bg-rhodes-workshop.png';
import itemDeviceUrl from '../../assets/m3/item-device.png';
import itemLmdUrl from '../../assets/m3/item-lmd.png';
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
  collectLmdById,
  collectOriginiteById,
  createRun,
  enterRoom,
  finishStep,
  grantShield,
  healOrShield,
  markFakeGoalHit,
  markPrtsCoreDiscovered,
  markThornsMet,
  retryRun,
  unlockClosureGear,
  unlockDoubleJump,
  type Run,
} from './core/progress';
import { RULES } from './core/rules';
import { buyShopItem, type ShopItemId, type ShopPurchaseResult } from './core/shop';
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
  BG_COMMAND_KEY,
  BG_FAR_KEY,
  BG_GREENHOUSE_KEY,
  BG_INFIRMARY_KEY,
  BG_INTERIOR_KEY,
  BG_MID_KEY,
  BG_PIPEWAY_KEY,
  BG_PRTS_CORE_KEY,
  BG_SUN_FAR_KEY,
  BG_TRAINING_KEY,
  BG_WORKSHOP_KEY,
  CAT_SHEET_KEY,
  drawScene,
  ITEM_DEVICE_KEY,
  ITEM_LMD_KEY,
  ITEM_ORIGINITE_KEY,
  ITEM_SANITY_KEY,
  NPC_EXTRA_SHEET_KEY,
  NPC_SHEET_KEY,
  type SceneVisuals,
} from './render/drawScene';
import { createM3Audio } from './render/m3Audio';
import { THEME } from './render/theme';
import { overlaps } from './world/level';
import {
  getRoom,
  INITIAL_ROOM_ID,
  TOTAL_ORIGINITE_COUNT,
  WORLD_ROOM_LIST,
  type MovingPlatformDef,
  type RoomId,
  type RoomTheme,
  type WorldRoom,
} from './world/worldMap';

export type M3SceneSnapshot = Readonly<{
  run: Run;
  activeStory?: StoryLine;
  dashReady?: boolean;
  windActive?: boolean;
  nearClosure?: boolean;
  nearVine?: boolean;
  prtsScareAt?: number;
  playerNorm?: Readonly<{ x: number; y: number }>;
}>;

export type M3Scene = {
  retry(): void;
  restartFull?(): void;
  setPaused?(paused: boolean, reason?: 'map' | 'shop'): void;
  unlockAudio?(): void;
  setMuted?(muted: boolean): void;
  buyItem?(itemId: ShopItemId): ShopPurchaseResult;
  destroy(): void;
};

const DECOY_COLLAPSE_MS = 260;
const FALLING_WARN_MS = 210;
const FALLING_SPEED_PX_S = 320;
const KNOCKBACK_MS = 180;
const TRANSITION_LOCK_MS = 240;
const SPRING_COOLDOWN_MS = 180;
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

type MovingPlatformRuntime = {
  index: number;
  def: MovingPlatformDef;
  x: number;
  y: number;
  prevX: number;
  prevY: number;
};

type RoomInitData = Readonly<{
  roomId?: RoomId;
  spawnX?: number;
  spawnY?: number;
  facing?: 1 | -1;
}>;

// 为全图检查点分配稳定全局序号（0..3），供 HUD 与小地图显示 CP-01 ~ CP-04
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
  if (theme === 'workshop' || theme === 'greenhouse' || theme === 'training' || theme === 'pipeway' || theme === 'command') {
    return 1;
  }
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
    let prtsScareAt: number | undefined;
    const audio = createM3Audio(reducedMotion);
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
      private movingRuntimes: MovingPlatformRuntime[] = [];
      private springCooldowns: number[] = [];
      private movement = createMovement();
      private animState: CatAnimState = createCatAnimState();
      private invulnTimerMs = 0;
      private knockbackTimerMs = 0;
      private knockbackVx = 0;
      private dashFxCooldownMs = 0;
      private transitionLockMs = 0;
      private transitioning = false;
      private wasGrounded = false;
      private hasSteppedOnce = false;
      private groundedOnMoving = false;
      private nearClosure = false;
      private nearVine = false;
      private lastEmittedRun?: Run;
      private lastEmittedStoryId?: string;
      private lastEmittedDashReady?: boolean;
      private lastEmittedWindActive?: boolean;
      private lastEmittedNearClosure?: boolean;
      private lastEmittedNearVine?: boolean;
      private lastEmittedScareAt?: number;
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
        if (!this.textures.exists(BG_INFIRMARY_KEY)) this.load.image(BG_INFIRMARY_KEY, bgInfirmaryUrl);
        if (!this.textures.exists(BG_INTERIOR_KEY)) this.load.image(BG_INTERIOR_KEY, bgInteriorUrl);
        if (!this.textures.exists(BG_FAR_KEY)) this.load.image(BG_FAR_KEY, bgFarUrl);
        if (!this.textures.exists(BG_MID_KEY)) this.load.image(BG_MID_KEY, bgMidUrl);
        if (!this.textures.exists(BG_SUN_FAR_KEY)) this.load.image(BG_SUN_FAR_KEY, bgSunFarUrl);
        if (!this.textures.exists(BG_GREENHOUSE_KEY)) this.load.image(BG_GREENHOUSE_KEY, bgGreenhouseUrl);
        if (!this.textures.exists(BG_TRAINING_KEY)) this.load.image(BG_TRAINING_KEY, bgTrainingUrl);
        if (!this.textures.exists(BG_WORKSHOP_KEY)) this.load.image(BG_WORKSHOP_KEY, bgWorkshopUrl);
        if (!this.textures.exists(BG_CARGO_KEY)) this.load.image(BG_CARGO_KEY, bgCargoUrl);
        if (!this.textures.exists(BG_PIPEWAY_KEY)) this.load.image(BG_PIPEWAY_KEY, bgPipewayUrl);
        if (!this.textures.exists(BG_COMMAND_KEY)) this.load.image(BG_COMMAND_KEY, bgCommandUrl);
        if (!this.textures.exists(BG_PRTS_CORE_KEY)) this.load.image(BG_PRTS_CORE_KEY, bgPrtsCoreUrl);
        if (!this.textures.exists(ITEM_SANITY_KEY)) this.load.image(ITEM_SANITY_KEY, itemSanityUrl);
        if (!this.textures.exists(ITEM_DEVICE_KEY)) this.load.image(ITEM_DEVICE_KEY, itemDeviceUrl);
        if (!this.textures.exists(ITEM_ORIGINITE_KEY)) this.load.image(ITEM_ORIGINITE_KEY, itemOriginiteUrl);
        if (!this.textures.exists(ITEM_LMD_KEY)) this.load.image(ITEM_LMD_KEY, itemLmdUrl);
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
          this.hasSteppedOnce = false;
          this.groundedOnMoving = false;
          this.nearClosure = false;
          this.nearVine = false;
          this.springCooldowns = level.springs.map(() => 0);
          this.loop.reset();
          audio.setRoomTheme(this.room.theme);

          const world = this.physics.world;
          world.forceX = false;

          const cpCodes = level.checkpoints.map((_, idx) => {
            const gIdx = GLOBAL_CHECKPOINT_INDEX.get(`${roomId}:${idx}`) ?? idx;
            return `CP-0${gIdx + 1}`;
          });

          this.visuals = drawScene(this, this.room, reducedMotion, cpCodes);

          this.movingRuntimes = this.room.movingPlatforms.map((def, index) => ({
            index,
            def,
            x: def.x,
            y: def.y,
            prevX: def.x,
            prevY: def.y,
          }));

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
            return !this.movement.climbing && this.body.velocity.y >= 0 && this.body.prev.y + this.body.height <= surface.top + 1;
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
                audio.playSfx('decoyShake');
                this.triggerNarrative('decoy_trap');
              }
            },
            (_player, decoyObj) => {
              const idx = (decoyObj as Phaser.GameObjects.Rectangle).getData('decoyIndex') as number;
              const runtime = this.decoyRuntimes[idx];
              if (!runtime || runtime.state === 'broken' || this.movement.climbing) return false;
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
                audio.playSfx('invisibleBonk');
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
          const roomLmd = new Set<number>();
          level.lmdPickups.forEach((_, idx) => {
            if (run.collectedLmdIds.includes(`${roomId}:${idx}`)) roomLmd.add(idx);
          });
          this.visuals.syncPersistentState({
            hasDoubleJump: run.hasDoubleJump,
            metClosure: run.metClosure,
            metThorns: run.metThorns,
            hitFakeGoal: run.hitFakeGoal,
            discoveredPrtsCore: run.discoveredPrtsCore,
            activatedCheckpoints: roomActivatedCps,
            collectedSanity: roomSanity,
            collectedShield: roomShield,
            collectedOriginite: roomOriginite,
            collectedLmd: roomLmd,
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
              setPaused: (nextPaused: boolean, reason?: 'map' | 'shop') => {
                paused = nextPaused;
                if (nextPaused) {
                  input.clear();
                  activeSceneRef?.clearClock();
                  audio.setDucked(true, reason === 'shop' ? 0.78 : 0.35);
                } else {
                  audio.setDucked(false);
                }
              },
              unlockAudio: () => audio.unlock(),
              setMuted: (nextMuted: boolean) => audio.setMuted(nextMuted),
              buyItem: (itemId: ShopItemId) => {
                const res = buyShopItem(run, itemId);
                audio.playSfx(res.bought ? 'shopBuy' : 'shopFail');
                if (res.bought) {
                  run = res.run;
                  activeSceneRef?.emitSnapshot(true);
                }
                return res;
              },
              destroy: () => {
                disposed = true;
                input.clear();
                audio.destroy();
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

      emitSnapshot(force = false) {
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
          && this.nearClosure === this.lastEmittedNearClosure
          && this.nearVine === this.lastEmittedNearVine
          && prtsScareAt === this.lastEmittedScareAt
        ) return;
        this.lastEmittedRun = run;
        this.lastEmittedStoryId = activeStory?.id;
        this.lastEmittedDashReady = dashReady;
        this.lastEmittedWindActive = windActive;
        this.lastEmittedNearClosure = this.nearClosure;
        this.lastEmittedNearVine = this.nearVine;
        this.lastEmittedScareAt = prtsScareAt;
        this.lastEmittedNormX = playerNorm.x;
        this.lastEmittedNormY = playerNorm.y;
        onStatus({
          run,
          activeStory,
          dashReady,
          windActive,
          nearClosure: this.nearClosure,
          nearVine: this.nearVine,
          prtsScareAt,
          playerNorm,
        });
      }

      private transitionToRoom(targetRoom: RoomId, targetSpawn: Readonly<{ x: number; y: number }>) {
        if (this.transitioning) return;
        this.transitioning = true;
        audio.playSfx('roomTransition');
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

      private stepMovingPlatforms() {
        const t = elapsedMs * 0.001;
        for (const mp of this.movingRuntimes) {
          mp.prevX = mp.x;
          mp.prevY = mp.y;
          const offset = Math.sin(t * mp.def.speed + (mp.def.phase ?? 0)) * mp.def.range;
          mp.x = mp.def.axis === 'x' ? mp.def.x + offset : mp.def.x;
          mp.y = mp.def.axis === 'y' ? mp.def.y + offset : mp.def.y;
          const visual = this.visuals.movingPlatforms[mp.index];
          visual?.container.setPosition(Math.round(mp.x), Math.round(mp.y));
        }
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
            audio.playSfx('decoyBreak');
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
              audio.playSfx('fallingWarn');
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
          audio.playSfx('recall');
          audio.setDucked(true, 0.4);
          input.clear();
          this.emitSnapshot(true);
          return;
        }
        audio.playSfx(result.absorbedByShield ? 'shieldBlock' : 'hurt');
        this.invulnTimerMs = RULES.invulnMs;
        this.knockbackTimerMs = KNOCKBACK_MS;
        const pushDir = px < sourceX ? -1 : 1;
        this.knockbackVx = pushDir * RULES.knockbackVx * 60;
        this.movement.dashTimer = 0;
        this.movement.climbing = false;
        this.body.setAllowGravity(true);
        this.body.setVelocity(this.knockbackVx, RULES.knockbackVy * 60);
        this.emitSnapshot(true);
      }

      private fixedStep() {
        if (run.status !== 'playing' || this.transitioning || paused) return;
        const level = this.room.level;
        const roomId = this.room.id;
        const prevAirJumpUsed = this.movement.airJumpUsed;
        const prevDashing = this.movement.dashTimer > 0;
        const prevClimbing = this.movement.climbing;
        const prevVy = this.body.velocity.y;
        const groundedBefore = this.body.blocked.down || this.body.touching.down || this.groundedOnMoving;
        const windActive = this.isWindActive();
        const windFactor = run.hasWindBoots ? 0.5 : 1;
        const windVx = windActive ? -RULES.windForce * 60 * windFactor : 0;

        this.invulnTimerMs = Math.max(0, this.invulnTimerMs - RULES.stepMs);
        this.knockbackTimerMs = Math.max(0, this.knockbackTimerMs - RULES.stepMs);
        this.dashFxCooldownMs = Math.max(0, this.dashFxCooldownMs - RULES.stepMs);
        this.transitionLockMs = Math.max(0, this.transitionLockMs - RULES.stepMs);
        for (let i = 0; i < this.springCooldowns.length; i += 1) {
          this.springCooldowns[i] = Math.max(0, this.springCooldowns[i] - RULES.stepMs);
        }

        const preRect = { x: this.body.x, y: this.body.y, width: this.body.width, height: this.body.height };
        const onVine = level.vines.some((v) => overlaps(preRect, v));
        const inUpdraft = level.updrafts.some((u) => overlaps(preRect, u));
        this.nearVine = onVine;

        // 工业输送带水平推力（穿着磁力猫爪靴时阻力减半）
        let conveyorVx = 0;
        if (groundedBefore) {
          const feetRect = { x: this.body.x + 2, y: this.body.y + this.body.height - 8, width: this.body.width - 4, height: 10 };
          const convMult = run.hasWindBoots ? 0.5 : 1;
          if (level.conveyorsRight.some((c) => overlaps(feetRect, c))) {
            conveyorVx = RULES.conveyorSpeed * 60 * convMult;
          } else if (level.conveyorsLeft.some((c) => overlaps(feetRect, c))) {
            conveyorVx = -RULES.conveyorSpeed * 60 * convMult;
          }
        }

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
            onVine,
            inUpdraft,
            conveyorVx,
            speedMultiplier: run.hasWindBoots ? RULES.bootsSpeedMultiplier : 1,
          },
        );
        this.movement = decision.state;
        const justAirJumped = !prevAirJumpUsed && this.movement.airJumpUsed;
        const justDashed = !prevDashing && decision.dashing;
        const justGroundJumped = !justAirJumped && !decision.dashing && !decision.climbing
          && decision.vy <= -RULES.jump * 60 + 1 && prevVy > -RULES.jump * 60 + 40
          && (groundedBefore || prevClimbing || this.movement.hold <= 1);
        if (justGroundJumped) {
          audio.playSfx('jump');
        }
        if (justDashed) {
          audio.playSfx('dash');
        }
        if (justAirJumped) {
          audio.playSfx('doubleJump');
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
        } else if (decision.climbing) {
          this.body.setAllowGravity(false);
          this.body.setVelocity(decision.vx, decision.vy);
        } else {
          this.body.setAllowGravity(true);
          const vx = this.knockbackTimerMs > 0 ? this.knockbackVx : decision.vx;
          this.body.setVelocity(vx, decision.vy);
        }

        // 先推进移动吊台并记录单步位移
        this.stepMovingPlatforms();
        const prevFeetY = this.body.y + this.body.height;

        this.physics.world.update(0, RULES.stepMs);
        this.physics.world.postUpdate();

        // 轨道移动吊台单向站立与同步托举
        this.groundedOnMoving = false;
        if (!decision.climbing && !decision.dashing && this.body.velocity.y >= 0) {
          const curFeetY = this.body.y + this.body.height;
          for (const mp of this.movingRuntimes) {
            const horizOverlap = this.body.x + this.body.width > mp.x + 2 && this.body.x < mp.x + mp.def.width - 2;
            const crossedTop = prevFeetY <= mp.prevY + 5 && curFeetY >= mp.y - 2 && curFeetY <= mp.y + 14;
            if (horizOverlap && crossedTop) {
              const dx = mp.x - mp.prevX;
              const nextX = Math.max(0, Math.min(level.width - this.body.width, this.body.x + dx));
              this.player.setPosition(nextX, mp.y - this.body.height);
              this.body.position.set(nextX, mp.y - this.body.height);
              this.body.setVelocityY(0);
              this.groundedOnMoving = true;
              break;
            }
          }
        }

        if (this.body.blocked.up) {
          this.movement.cut = true;
          this.movement.hold = RULES.holdFrames;
        }

        const groundedAfter = this.body.blocked.down || this.body.touching.down || this.groundedOnMoving;
        const justLanded = !this.wasGrounded && groundedAfter;
        if (justLanded) {
          if (this.hasSteppedOnce) audio.playSfx('land');
          this.visuals.spawnLandDust(this.body.x + RULES.bodyWidth / 2, this.body.y + RULES.bodyHeight);
        }
        this.wasGrounded = groundedAfter;
        this.hasSteppedOnce = true;

        this.stepDecoys(RULES.stepMs);

        const rect = { x: this.body.x, y: this.body.y, width: this.body.width, height: this.body.height };
        const centerX = rect.x + rect.width / 2;
        const centerY = rect.y + rect.height / 2;
        this.stepFallingTraps(RULES.stepMs, centerX, rect.y);
        this.visuals.updateSecretWallProximity(centerX, centerY);

        // 气压弹力跳板（P）：高弹跃并重置空中二段跳与冲刺
        level.springs.forEach((sp, idx) => {
          if (this.springCooldowns[idx] > 0) return;
          const spZone = { x: sp.x - 2, y: sp.y + 2, width: sp.width + 4, height: sp.height };
          if (overlaps(rect, spZone) && this.body.velocity.y >= -60) {
            this.springCooldowns[idx] = SPRING_COOLDOWN_MS;
            this.movement.airJumpUsed = false;
            this.movement.airDashUsed = false;
            this.movement.climbing = false;
            this.movement.dashTimer = 0;
            this.movement.hold = RULES.holdFrames;
            this.movement.cut = true;
            this.body.setAllowGravity(true);
            this.body.setVelocityY(-RULES.springJump * 60);
            audio.playSfx('spring');
            this.visuals.triggerSpringFx(idx);
          }
        });

        // 优先检测门洞出口（确保底部竖井通道先于深渊坠落触发！）
        if (this.transitionLockMs <= 0) {
          const hitExit = this.room.exits.find((exit) => overlaps(rect, exit.zone));
          if (hitExit) {
            this.transitionToRoom(hitExit.targetRoom, hitExit.targetSpawn);
            return;
          }
        }

        // PRTS 检查点激活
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
              audio.playSfx('checkpoint');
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
            audio.playSfx('pickup');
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
            audio.playSfx('pickup');
            this.visuals.collectPickupVisual('shield', idx);
          }
        });

        // 道具拾取：至纯源石
        level.originitePickups.forEach((item, idx) => {
          const key = `${roomId}:${idx}`;
          if (run.collectedOriginiteIds.includes(key)) return;
          const zone = { x: item.x - 4, y: item.y - 8, width: item.width + 8, height: item.height + 10 };
          if (overlaps(rect, zone)) {
            run = collectOriginiteById(run, key);
            this.visuals.collectPickupVisual('originite', idx);
            audio.playSfx('originite');
            this.triggerNarrative('originite_pickup');
          }
        });

        // 道具拾取：龙门币补给（$）
        level.lmdPickups.forEach((item, idx) => {
          const key = `${roomId}:${idx}`;
          if (run.collectedLmdIds.includes(key)) return;
          const zone = { x: item.x - 4, y: item.y - 8, width: item.width + 8, height: item.height + 10 };
          if (overlaps(rect, zone)) {
            run = collectLmdById(run, key);
            audio.playSfx('lmd');
            this.visuals.collectPickupVisual('lmd', idx);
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
            audio.playSfx('unlock');
            this.triggerNarrative('elysium_rescue');
          }
        }

        // 棘刺互动：至高之术（HP上限+1、满血、护盾+1、疾速冲刺）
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
            audio.playSfx('unlock');
            this.triggerNarrative('thorns_cameo');
          }
        }

        // 可露希尔互动：配发冲刺推进器 + 靠近开启商店入口
        if (level.closure) {
          const distToClosure = Math.hypot(centerX - (level.closure.x + 8), centerY - level.closure.y);
          if (distToClosure < 145) this.triggerNarrative('closure_near');
          this.nearClosure = distToClosure < 78;
          this.visuals.setClosurePromptVisible(this.nearClosure);
          const closureZone = {
            x: level.closure.x - 24,
            y: level.closure.y - 80,
            width: level.closure.width + 48,
            height: level.closure.height + 84,
          };
          if (!run.metClosure && overlaps(rect, closureZone)) {
            run = unlockClosureGear(run);
            this.visuals.spawnClosureGiftFx();
            audio.playSfx('unlock');
            this.triggerNarrative('closure_gift');
          }
        } else {
          this.nearClosure = false;
        }

        // PRTS 核心微恐隐藏彩蛋（无奖励，触发普瑞赛斯惊吓）
        if (level.prtsCore && !run.discoveredPrtsCore) {
          const distToCore = Math.hypot(centerX - (level.prtsCore.x + 8), centerY - level.prtsCore.y);
          if (distToCore < 74) {
            run = markPrtsCoreDiscovered(run);
            prtsScareAt = Date.now();
            audio.playSfx('priestessScare');
            this.visuals.triggerPrtsCoreScareFx();
            this.triggerNarrative('prts_core_scare');
            this.emitSnapshot(true);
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
            audio.playSfx('fakeGoal');
            this.triggerNarrative('fake_doctor');
          }
        }

        // 1. 坠入非通道深渊：直接触发凯尔希回收
        const fellInPit = this.body.y > level.height - 4;
        if (fellInPit) {
          audio.playSfx('recall');
          audio.setDucked(true, 0.4);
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
          grounded: groundedAfter || decision.climbing,
          justLanded,
          justAirJumped: justAirJumped || decision.dashing,
          completed: next.status === 'complete',
          dtMs: RULES.stepMs,
        });

        if (next.status !== run.status) {
          input.clear();
          run = next;
          if (next.status === 'complete') {
            audio.playSfx('victory');
            audio.setDucked(true, 0.45);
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
        audio.setDucked(false);

        if (fullReset || wasComplete) {
          run = createRun(TOTAL_ORIGINITE_COUNT);
          storyFeed = createStoryFeed();
          prtsScareAt = undefined;
          collectedSanity.clear();
          collectedShield.clear();
          activatedCheckpoints.clear();
          const initial = getInitialSpawn();
          this.triggerNarrative('start');
          this.scene.restart({ roomId: initial.roomId, spawnX: initial.x, spawnY: initial.y, facing: 1 });
          return;
        }

        run = retryRun(run);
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
          climbing: this.movement.climbing,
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
