import Phaser from 'phaser';
import { createHudScene, type HudState } from './render/hudScene';
import { createTitleScene, type TitleButtonId } from './render/titleScene';
import { clearM3Save, hasCheckpointSave, loadM3Save, saveM3Save } from './core/save';
import type { M3Settings } from './core/settings';
import { ABILITY_DURATION_MS, dashCooldownProgress } from './ui/hudModel';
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
import combatVfxSheetUrl from '../../assets/m3/combat-vfx-sheet.png';
import doctorChaseSheetUrl from '../../assets/m3/doctor-chase-sheet.png';
import enemiesSheetUrl from '../../assets/m3/enemies-sheet.png';
import kaltsitChaseSheetUrl from '../../assets/m3/kaltsit-chase-sheet.png';
import catSheetUrl from '../../assets/m3/m3-cat-sheet.png';
import mimicsSheetUrl from '../../assets/m3/mimics-sheet.png';
import npcsExtraSheetUrl from '../../assets/m3/npcs-extra-sheet.png';
import npcsSheetUrl from '../../assets/m3/npcs-sheet.png';
import prtsBossSheetUrl from '../../assets/m3/prts-boss-sheet.png';
import { createCatAnimState, updateCatAnim, type CatAnimState } from './core/animation';
import {
  createChaseState,
  stepChase,
  type ChaseState,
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
  type ClosureDrone,
  type CombatState,
  type EnergyProjectile,
  type PatrolEnemy,
} from './core/combat';
import {
  createMimicCreature,
  resolveSlashOnMimics,
  stepMimics,
  type MimicCreature,
} from './core/mimics';
import {
  createFakeDoctorTrap,
  createPrankWorldState,
  FAKE_DOCTOR_TRAP_RULES,
  stepFakeDoctorTrap,
  stepPrankWorld,
  triggerDropFloor,
  triggerFakeDoctorTrap,
  type FakeDoctorTrapState,
  type PrankWorldState,
} from './core/pranks';
import type { GameInput } from './core/input';
import { createFixedLoop } from './core/loop';
import { createMovement, decideMovement, isDashInvulnerable } from './core/movement';
import {
  awakenPrtsBoss,
  createPrtsBoss,
  getPlayerBossCorePoint,
  PRTS_BOSS_RULES,
  resolveSlashOnPrtsBoss,
  stepPrtsBoss,
  type PrtsBossMode,
  type PrtsBossPhase,
  type PrtsBossState,
} from './core/prtsBoss';
import {
  activateRoomCheckpoint,
  addLmd,
  applyDamage,
  collectLmdById,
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
  unlockClosureGear,
  unlockDoubleJump,
  type Run,
} from './core/progress';
import { RULES } from './core/rules';
import { buyShopItem, type ShopItemId, type ShopPurchaseResult } from './core/shop';
import {
  createStoryFeed,
  getActiveStoryLine,
  triggerMon3trHurtLine,
  triggerStory,
  type AbilityUnlockId,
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
  COMBAT_VFX_SHEET_KEY,
  DOCTOR_CHASE_SHEET_KEY,
  drawScene,
  ENEMY_SHEET_KEY,
  ITEM_DEVICE_KEY,
  ITEM_LMD_KEY,
  ITEM_ORIGINITE_KEY,
  ITEM_SANITY_KEY,
  KALTSIT_CHASE_SHEET_KEY,
  MIMIC_SHEET_KEY,
  NPC_EXTRA_SHEET_KEY,
  NPC_SHEET_KEY,
  PRTS_BOSS_SHEET_KEY,
  type SceneVisuals,
} from './render/drawScene';
import { createM3Audio } from './render/m3Audio';
import { TEX, TILE_FRAME } from './render/pixelTextures';
import { THEME } from './render/theme';
import { CHASE_CORRIDOR } from './world/chaseCorridor';
import { GYM_WAREHOUSE, GYM_ZONES } from './world/gymWarehouse';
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

export type M3AbilityUnlockEvent = Readonly<{
  id: AbilityUnlockId;
  at: number;
}>;

export type M3PrtsBossSnapshot = Readonly<{
  active: boolean;
  hp: number;
  maxHp: number;
  phase: PrtsBossPhase;
  mode: PrtsBossMode;
}>;

export type M3SceneSnapshot = Readonly<{
  run: Run;
  activeStory?: StoryLine;
  dashReady?: boolean;
  dashCooldownProgress?: number;
  windActive?: boolean;
  nearClosure?: boolean;
  nearVine?: boolean;
  prtsScareAt?: number;
  prtsBoss?: M3PrtsBossSnapshot;
  prtsBossRewardModalAt?: number;
  quickRespawnAt?: number;
  abilityUnlock?: M3AbilityUnlockEvent;
  unlockedCheckpointRooms?: readonly RoomId[];
  chaseTimeLeftMs?: number;
  playerNorm?: Readonly<{ x: number; y: number }>;
  gymMode?: boolean;
  gymWindEnabled?: boolean;
}>;

export type M3SceneOptions = Readonly<{
  gymMode?: boolean;
  showTitle?: boolean;
  initialSettings?: M3Settings;
  onTitleAction?: (action: TitleButtonId) => void;
  onHasSaveChange?: (hasSave: boolean) => void;
  onLoadProgress?: (progress: number) => void;
}>;

export type M3Scene = {
  retry(): void;
  startGame?(): void;
  continueGame?(): boolean;
  returnToTitle?(): void;
  restartFull?(): void;
  fastTravel?(roomId: RoomId): void;
  setPaused?(paused: boolean, reason?: 'map' | 'shop'): void;
  setTitleModalOpen?(open: boolean): void;
  unlockAudio?(): void;
  setMuted?(muted: boolean): void;
  setBgmVolume?(volume: number): void;
  setSfxVolume?(volume: number): void;
  buyItem?(itemId: ShopItemId): ShopPurchaseResult;
  gymToggleDoubleJump?(): void;
  gymToggleDash?(): void;
  gymToggleWind?(): void;
  gymTeleport?(zoneId: string): void;
  gymResetTargets?(): void;
  gymStartChase?(): void;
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
  chase?: boolean;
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
  options?: M3SceneOptions,
): Promise<M3Scene> {
  const gymMode = Boolean(options?.gymMode);
  const showTitle = Boolean(options?.showTitle) && !gymMode;
  const initialSettings = options?.initialSettings;
  const reducedMotion = typeof window !== 'undefined'
    && typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  return new Promise((resolve, reject) => {
    let disposed = false;
    let resolved = false;
    let paused = false;
    let titleActive = showTitle;
    let titleModalOpen = false;
    let worldBooted = false;
    const hud: HudState = {
      muted: Boolean(initialSettings?.muted),
      paused: showTitle,
    };

    // 跨房间持久状态留在场景外层，切房 restart 时不会丢失
    let run: Run = gymMode
      ? {
        ...createRun(TOTAL_ORIGINITE_COUNT),
        hasDoubleJump: true,
        hasDash: true,
        shield: 1,
        sectionTitle: GYM_WAREHOUSE.room.title,
        currentRoomId: GYM_WAREHOUSE.room.id,
      }
      : createRun(TOTAL_ORIGINITE_COUNT);
    let gymWindEnabled = false;
    let chaseMode = false;
    let gymAnchor = { x: GYM_ZONES[0].x, y: GYM_ZONES[0].y };
    let storyFeed: StoryFeed = createStoryFeed();
    let elapsedMs = 0;
    let prtsScareAt: number | undefined;
    let prtsBossRewardModalAt: number | undefined;
    let quickRespawnAt: number | undefined;
    let lastAbilityUnlock: M3AbilityUnlockEvent | undefined;
    const audio = createM3Audio(reducedMotion);
    // 并行预热两个短采样音效（共约 39kB），不阻塞等待大体积 BGM
    audio.prefetchSfx();
    if (initialSettings) {
      audio.setBgmVolume(initialSettings.bgmVolume);
      audio.setSfxVolume(initialSettings.sfxVolume);
      audio.setMuted(initialSettings.muted);
    }
    const collectedSanity = new Set<string>();
    const collectedShield = new Set<string>();
    const activatedCheckpoints = new Set<string>();
    const unlockedCheckpointRooms = new Set<RoomId>();
    const scarredPranksByRoom = new Map<RoomId, Set<string>>();
    let activeSceneRef: RhodesWorldScene | null = null;
    let game: Phaser.Game;

    function persistCheckpointSave() {
      if (gymMode || chaseMode || run.status !== 'playing') return;
      if (!run.checkpointRoomId || !run.checkpointPos) return;
      saveM3Save({
        version: 1,
        run,
        activatedCheckpoints: [...activatedCheckpoints],
        unlockedCheckpointRooms: [...unlockedCheckpointRooms],
        collectedSanity: [...collectedSanity],
        collectedShield: [...collectedShield],
        savedAt: Date.now(),
      });
      options?.onHasSaveChange?.(true);
    }

    function resetFreshRunState() {
      chaseMode = false;
      run = gymMode
        ? {
          ...createRun(TOTAL_ORIGINITE_COUNT),
          hasDoubleJump: true,
          hasDash: true,
          shield: 1,
          sectionTitle: GYM_WAREHOUSE.room.title,
          currentRoomId: GYM_WAREHOUSE.room.id,
        }
        : createRun(TOTAL_ORIGINITE_COUNT);
      storyFeed = createStoryFeed();
      prtsScareAt = undefined;
      prtsBossRewardModalAt = undefined;
      quickRespawnAt = undefined;
      lastAbilityUnlock = undefined;
      collectedSanity.clear();
      collectedShield.clear();
      activatedCheckpoints.clear();
      unlockedCheckpointRooms.clear();
      scarredPranksByRoom.clear();
      worldBooted = false;
    }

    function buildSceneApi(): M3Scene {
      return {
        retry: () => activeSceneRef?.retry(false),
        startGame: () => {
          if (disposed || !titleActive) return;
          resetFreshRunState();
          titleActive = false;
          titleModalOpen = false;
          hud.paused = false;
          paused = false;
          audio.unlock();
          audio.setBgmOverride(null, 300);
          audio.playSfx('checkpoint');
          input.clear();
          const initial = getInitialSpawn();
          game.scene.stop('M3TitleScene');
          game.scene.start('RhodesWorldScene', {
            roomId: initial.roomId,
            spawnX: initial.x,
            spawnY: initial.y,
            facing: 1,
            chase: false,
          });
        },
        continueGame: () => {
          if (disposed || !titleActive || gymMode) return false;
          const saved = loadM3Save();
          if (!hasCheckpointSave(saved) || !saved.run.checkpointRoomId || !saved.run.checkpointPos) {
            options?.onHasSaveChange?.(false);
            return false;
          }
          chaseMode = false;
          run = {
            ...saved.run,
            status: 'playing',
            hp: saved.run.maxHp,
          };
          storyFeed = createStoryFeed();
          prtsScareAt = undefined;
          prtsBossRewardModalAt = undefined;
          quickRespawnAt = undefined;
          lastAbilityUnlock = undefined;
          collectedSanity.clear();
          saved.collectedSanity.forEach((id) => collectedSanity.add(id));
          collectedShield.clear();
          saved.collectedShield.forEach((id) => collectedShield.add(id));
          activatedCheckpoints.clear();
          saved.activatedCheckpoints.forEach((id) => activatedCheckpoints.add(id));
          unlockedCheckpointRooms.clear();
          saved.unlockedCheckpointRooms.forEach((id) => unlockedCheckpointRooms.add(id));
          scarredPranksByRoom.clear();
          worldBooted = true;
          titleActive = false;
          titleModalOpen = false;
          hud.paused = false;
          paused = false;
          audio.unlock();
          audio.setBgmOverride(null, 300);
          audio.playSfx('checkpoint');
          input.clear();
          game.scene.stop('M3TitleScene');
          game.scene.start('RhodesWorldScene', {
            roomId: saved.run.checkpointRoomId,
            spawnX: saved.run.checkpointPos.x,
            spawnY: saved.run.checkpointPos.y,
            facing: 1,
            chase: false,
          });
          return true;
        },
        returnToTitle: () => {
          if (disposed || gymMode || titleActive) return;
          persistCheckpointSave();
          titleActive = true;
          titleModalOpen = false;
          paused = false;
          hud.paused = true;
          input.clear();
          activeSceneRef?.clearClock();
          audio.setDucked(false);
          audio.setBgmOverride('silence', 260);
          game.scene.stop('RhodesWorldScene');
          game.scene.start('M3TitleScene');
          options?.onHasSaveChange?.(hasCheckpointSave(loadM3Save()));
        },
        restartFull: () => activeSceneRef?.retry(true),
        fastTravel: (targetRoomId: RoomId) => activeSceneRef?.fastTravelToCheckpoint(targetRoomId),
        setPaused: (nextPaused: boolean, reason?: 'map' | 'shop') => {
          paused = nextPaused;
          hud.paused = nextPaused || titleActive;
          if (nextPaused) {
            input.clear();
            activeSceneRef?.clearClock();
            audio.setDucked(true, reason === 'shop' ? 0.78 : 0.35);
          } else {
            audio.setDucked(false);
          }
        },
        setTitleModalOpen: (open: boolean) => {
          titleModalOpen = open;
        },
        unlockAudio: () => audio.unlock(),
        setMuted: (nextMuted: boolean) => {
          hud.muted = nextMuted;
          audio.setMuted(nextMuted);
        },
        setBgmVolume: (volume: number) => audio.setBgmVolume(volume),
        setSfxVolume: (volume: number) => audio.setSfxVolume(volume),
        buyItem: (itemId: ShopItemId) => {
          const res = buyShopItem(run, itemId);
          audio.playSfx(res.bought ? 'shopBuy' : 'shopFail');
          if (res.bought) {
            run = res.run;
            activeSceneRef?.onShopPurchase(itemId);
            activeSceneRef?.emitSnapshot(true);
          }
          return res;
        },
        gymToggleDoubleJump: () => {
          if (!gymMode) return;
          run = { ...run, hasDoubleJump: !run.hasDoubleJump };
          activeSceneRef?.emitSnapshot(true);
        },
        gymToggleDash: () => {
          if (!gymMode) return;
          run = { ...run, hasDash: !run.hasDash };
          activeSceneRef?.emitSnapshot(true);
        },
        gymToggleWind: () => {
          if (!gymMode) return;
          gymWindEnabled = !gymWindEnabled;
          activeSceneRef?.emitSnapshot(true);
        },
        gymTeleport: (zoneId: string) => {
          if (!gymMode) return;
          activeSceneRef?.teleportToGymZone(zoneId);
        },
        gymResetTargets: () => {
          if (!gymMode) return;
          chaseMode = false;
          activeSceneRef?.resetGymTargets();
        },
        gymStartChase: () => {
          if (!gymMode) return;
          run = { ...run, status: 'playing', hp: run.maxHp, shield: Math.max(1, run.shield), hasDoubleJump: true, hasDash: true };
          storyFeed = createStoryFeed();
          activeSceneRef?.startChaseFinale();
        },
        destroy: () => {
          disposed = true;
          input.clear();
          audio.destroy();
          game.destroy(true);
        },
      };
    }

    const queueGameplayAssets = (scene: Phaser.Scene) => {
      if (!scene.textures.exists(CAT_SHEET_KEY)) {
        scene.load.spritesheet(CAT_SHEET_KEY, catSheetUrl, { frameWidth: 48, frameHeight: 48 });
      }
      if (!scene.textures.exists(NPC_SHEET_KEY)) {
        scene.load.spritesheet(NPC_SHEET_KEY, npcsSheetUrl, { frameWidth: 64, frameHeight: 64 });
      }
      if (!scene.textures.exists(NPC_EXTRA_SHEET_KEY)) {
        scene.load.spritesheet(NPC_EXTRA_SHEET_KEY, npcsExtraSheetUrl, { frameWidth: 64, frameHeight: 64 });
      }
      if (!scene.textures.exists(ENEMY_SHEET_KEY)) {
        scene.load.spritesheet(ENEMY_SHEET_KEY, enemiesSheetUrl, { frameWidth: 48, frameHeight: 32 });
      }
      if (!scene.textures.exists(MIMIC_SHEET_KEY)) {
        scene.load.spritesheet(MIMIC_SHEET_KEY, mimicsSheetUrl, { frameWidth: 48, frameHeight: 48 });
      }
      if (!scene.textures.exists(COMBAT_VFX_SHEET_KEY)) {
        scene.load.spritesheet(COMBAT_VFX_SHEET_KEY, combatVfxSheetUrl, { frameWidth: 64, frameHeight: 48 });
      }
      if (!scene.textures.exists(KALTSIT_CHASE_SHEET_KEY)) {
        scene.load.spritesheet(KALTSIT_CHASE_SHEET_KEY, kaltsitChaseSheetUrl, { frameWidth: 80, frameHeight: 80 });
      }
      if (!scene.textures.exists(DOCTOR_CHASE_SHEET_KEY)) {
        scene.load.spritesheet(DOCTOR_CHASE_SHEET_KEY, doctorChaseSheetUrl, { frameWidth: 80, frameHeight: 80 });
      }
      if (!scene.textures.exists(PRTS_BOSS_SHEET_KEY)) {
        scene.load.spritesheet(PRTS_BOSS_SHEET_KEY, prtsBossSheetUrl, { frameWidth: 96, frameHeight: 96 });
      }
      if (!scene.textures.exists(BG_INFIRMARY_KEY)) scene.load.image(BG_INFIRMARY_KEY, bgInfirmaryUrl);
      if (!scene.textures.exists(BG_INTERIOR_KEY)) scene.load.image(BG_INTERIOR_KEY, bgInteriorUrl);
      if (!scene.textures.exists(BG_FAR_KEY)) scene.load.image(BG_FAR_KEY, bgFarUrl);
      if (!scene.textures.exists(BG_MID_KEY)) scene.load.image(BG_MID_KEY, bgMidUrl);
      if (!scene.textures.exists(BG_SUN_FAR_KEY)) scene.load.image(BG_SUN_FAR_KEY, bgSunFarUrl);
      if (!scene.textures.exists(BG_GREENHOUSE_KEY)) scene.load.image(BG_GREENHOUSE_KEY, bgGreenhouseUrl);
      if (!scene.textures.exists(BG_TRAINING_KEY)) scene.load.image(BG_TRAINING_KEY, bgTrainingUrl);
      if (!scene.textures.exists(BG_WORKSHOP_KEY)) scene.load.image(BG_WORKSHOP_KEY, bgWorkshopUrl);
      if (!scene.textures.exists(BG_CARGO_KEY)) scene.load.image(BG_CARGO_KEY, bgCargoUrl);
      if (!scene.textures.exists(BG_PIPEWAY_KEY)) scene.load.image(BG_PIPEWAY_KEY, bgPipewayUrl);
      if (!scene.textures.exists(BG_COMMAND_KEY)) scene.load.image(BG_COMMAND_KEY, bgCommandUrl);
      if (!scene.textures.exists(BG_PRTS_CORE_KEY)) scene.load.image(BG_PRTS_CORE_KEY, bgPrtsCoreUrl);
      if (!scene.textures.exists(ITEM_SANITY_KEY)) scene.load.image(ITEM_SANITY_KEY, itemSanityUrl);
      if (!scene.textures.exists(ITEM_DEVICE_KEY)) scene.load.image(ITEM_DEVICE_KEY, itemDeviceUrl);
      if (!scene.textures.exists(ITEM_ORIGINITE_KEY)) scene.load.image(ITEM_ORIGINITE_KEY, itemOriginiteUrl);
      if (!scene.textures.exists(ITEM_LMD_KEY)) scene.load.image(ITEM_LMD_KEY, itemLmdUrl);
    };

    class RhodesWorldScene extends Phaser.Scene {
      constructor() {
        super({ key: 'RhodesWorldScene' });
      }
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
      private combat: CombatState = createCombatState();
      // 独立于伤害判定帧的视觉表现时长（60Hz），保证四爪前刺的 6 帧动作与特效完整清晰可读
      private slashVisualFrames = 0;
      private slashVisualTotalFrames = 21;
      private slashVisualDir: 'left' | 'right' | 'down' = 'right';
      private slashAttackSeq = 0;
      private enemies: PatrolEnemy[] = [];
      private drones: ClosureDrone[] = [];
      private mimics: MimicCreature[] = [];
      private orbs: EnergyProjectile[] = [];
      private orbSeq = 0;
      private pranks: PrankWorldState = createPrankWorldState({
        dropFloors: [],
        killerProps: [],
        popupSpikes: [],
        flyingSpikes: [],
      });
      private fakeDoctorTrap: FakeDoctorTrapState | null = null;
      private fakeDoctorBonkText: Phaser.GameObjects.Text | null = null;
      private prankGfx!: Phaser.GameObjects.Graphics;
      private prankLabels = new Map<string, Phaser.GameObjects.Text>();
      private fakeCpVisuals = new Map<string, { sprite: Phaser.GameObjects.Image; glow: Phaser.GameObjects.Image }>();
      private enemySprites = new Map<string, Phaser.GameObjects.Image>();
      private blastSprites = new Map<string, Phaser.GameObjects.Image>();
      private droneSprites = new Map<string, Phaser.GameObjects.Image>();
      private mimicSprites = new Map<string, Phaser.GameObjects.Image>();
      private orbSpritePool: Phaser.GameObjects.Image[] = [];
      private slashSprite: Phaser.GameObjects.Image | null = null;
      private chaseState: ChaseState | null = null;
      private chaseGfx!: Phaser.GameObjects.Graphics;
      private chaseLabel: Phaser.GameObjects.Text | null = null;
      private chaseKaltsitSprite: Phaser.GameObjects.Sprite | null = null;
      private chaseKaltsitGlow: Phaser.GameObjects.Image | null = null;
      private chaseKaltsitGhosts: Phaser.GameObjects.Image[] = [];
      private chaseFootY = 384;
      private chaseDoctorSprite: Phaser.GameObjects.Sprite | null = null;
      private chaseDoctorTag: Phaser.GameObjects.Text | null = null;
      private chaseDocX = 0;
      private chaseDocY = 0;
      private prtsBoss: PrtsBossState | null = null;
      private prtsBossSprite: Phaser.GameObjects.Sprite | null = null;
      private prtsBossGlow: Phaser.GameObjects.Image | null = null;
      private prtsBossGfx: Phaser.GameObjects.Graphics | null = null;
      private prtsBossTag: Phaser.GameObjects.Text | null = null;
      private prtsBossDropVisuals = new Map<string, {
        sprite: Phaser.GameObjects.Image;
        glow: Phaser.GameObjects.Image;
        tag: Phaser.GameObjects.Text;
      }>();
      private prtsBossCurrentAnim = '';
      private prtsBossShotSfxCooldownMs = 0;
      private enemyGfx!: Phaser.GameObjects.Graphics;
      private animState: CatAnimState = createCatAnimState();
      private invulnTimerMs = 0;
      private knockbackTimerMs = 0;
      private knockbackVx = 0;
      private dashFxCooldownMs = 0;
      private transitionLockMs = 0;
      private quickRespawnTimerMs = 0;
      private unlockFreezeTimerMs = 0;
      private roomEntrySpawn: { roomId: RoomId; spawnX: number; spawnY: number; facing: 1 | -1 } = {
        roomId: INITIAL_ROOM_ID,
        spawnX: 48,
        spawnY: 358,
        facing: 1,
      };
      private transitioning = false;
      private wasGrounded = false;
      private hasSteppedOnce = false;
      private groundedOnMoving = false;
      private nearClosure = false;
      private nearVine = false;
      private lastEmittedRun?: Run;
      private lastEmittedStoryId?: string;
      private lastEmittedDashReady?: boolean;
      private lastEmittedDashProgress = -1;
      private lastEmittedWindActive?: boolean;
      private lastEmittedNearClosure?: boolean;
      private lastEmittedNearVine?: boolean;
      private lastEmittedScareAt?: number;
      private lastEmittedBossKey = '';
      private lastEmittedBossRewardAt?: number;
      private lastEmittedQuickRespawnAt?: number;
      private lastEmittedAbilityUnlockAt?: number;
      private lastEmittedUnlockedCpCount = 0;
      private lastEmittedChaseTenths = -1;
      private lastEmittedNormX = -1;
      private lastEmittedNormY = -1;
      private loop = createFixedLoop(() => this.fixedStep());

      preload() {
        if (!showTitle && options?.onLoadProgress) {
          const handleProgress = (value: number) => {
            options.onLoadProgress?.(Math.max(0, Math.min(1, value)));
          };
          this.load.on('progress', handleProgress);
          this.load.once('complete', () => {
            this.load.off('progress', handleProgress);
            options.onLoadProgress?.(1);
          });
        }
        queueGameplayAssets(this);
      }

      create(data?: RoomInitData) {
        if (disposed) return;
        try {
          activeSceneRef = this;
          if (data?.chase !== undefined) chaseMode = data.chase;
          const chaseSpawn = CHASE_CORRIDOR.room.level.spawn ?? { x: 78, y: 358 };
          const initial = chaseMode
            ? { roomId: CHASE_CORRIDOR.room.id, x: chaseSpawn.x, y: chaseSpawn.y }
            : gymMode
              ? { roomId: GYM_WAREHOUSE.room.id, x: GYM_ZONES[0].x, y: GYM_ZONES[0].y }
              : getInitialSpawn();
          const roomId: RoomId = chaseMode ? CHASE_CORRIDOR.room.id : (data?.roomId ?? initial.roomId);
          const spawnX = chaseMode ? chaseSpawn.x : (data?.spawnX ?? initial.x);
          const spawnY = chaseMode ? chaseSpawn.y : (data?.spawnY ?? initial.y);
          this.roomEntrySpawn = { roomId, spawnX, spawnY, facing: data?.facing ?? 1 };
          this.quickRespawnTimerMs = 0;
          this.unlockFreezeTimerMs = 0;
          this.room = chaseMode ? CHASE_CORRIDOR.room : gymMode ? GYM_WAREHOUSE.room : getRoom(roomId);
          const level = this.room.level;

          this.movement = createMovement();
          this.combat = createCombatState();
          this.slashVisualFrames = 0;
          this.chaseState = chaseMode ? createChaseState(spawnX) : null;
          const roomEnemies = chaseMode ? [] : gymMode ? GYM_WAREHOUSE.enemies : (this.room.enemies ?? []);
          const roomDrones = chaseMode ? [] : gymMode ? GYM_WAREHOUSE.drones : (this.room.drones ?? []);
          const roomMimics = chaseMode
            ? (CHASE_CORRIDOR.room.mimics ?? [])
            : gymMode ? GYM_WAREHOUSE.mimics : (this.room.mimics ?? []);
          const roomPranks = chaseMode
            ? (CHASE_CORRIDOR.room.pranks ?? { dropFloors: [], killerProps: [], popupSpikes: [], flyingSpikes: [] })
            : gymMode
              ? GYM_WAREHOUSE.pranks
              : (this.room.pranks ?? { dropFloors: [], killerProps: [], popupSpikes: [], flyingSpikes: [] });
          this.enemies = roomEnemies.map(createPatrolEnemy);
          this.drones = roomDrones.map(createClosureDrone);
          this.mimics = roomMimics.map(createMimicCreature);
          this.orbs = [];
          this.orbSeq = 0;
          this.pranks = createPrankWorldState(roomPranks);
          if (level.fakeGoal) {
            const baseTrap = createFakeDoctorTrap(level.fakeGoal);
            this.fakeDoctorTrap = !gymMode && run.hitFakeGoal
              ? { ...baseTrap, state: 'spent', reachPx: 10 }
              : baseTrap;
          } else {
            this.fakeDoctorTrap = null;
          }
          this.fakeDoctorBonkText = null;
          this.prankLabels.clear();
          this.fakeCpVisuals.clear();
          this.enemySprites.clear();
          this.blastSprites.clear();
          this.droneSprites.clear();
          this.mimicSprites.clear();
          this.orbSpritePool = [];
          this.slashSprite = null;
          this.chaseKaltsitSprite = null;
          this.chaseKaltsitGlow = null;
          this.chaseKaltsitGhosts = [];
          this.chaseFootY = 384;
          this.chaseDoctorSprite = null;
          this.chaseDoctorTag = null;
          this.chaseDocX = spawnX - 34;
          this.chaseDocY = spawnY + RULES.bodyHeight;
          this.prtsBoss = null;
          this.prtsBossSprite = null;
          this.prtsBossGlow = null;
          this.prtsBossGfx = null;
          this.prtsBossTag = null;
          this.prtsBossDropVisuals.clear();
          this.prtsBossCurrentAnim = '';
          this.prtsBossShotSfxCooldownMs = 0;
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
          audio.setBgmOverride(null, 420);
          audio.setRoomTheme(this.room.theme);

          const world = this.physics.world;
          world.forceX = false;

          const cpCodes = level.checkpoints.map((_, idx) => {
            const gIdx = GLOBAL_CHECKPOINT_INDEX.get(`${roomId}:${idx}`) ?? idx;
            return `CP-0${gIdx + 1}`;
          });

          this.visuals = drawScene(this, this.room, reducedMotion, cpCodes, { isChaseEscape: chaseMode });
          this.prankGfx = this.add.graphics().setDepth(16);
          this.enemyGfx = this.add.graphics().setDepth(19);
          this.chaseGfx = this.add.graphics().setDepth(22);
          this.slashSprite = this.add.image(0, 0, COMBAT_VFX_SHEET_KEY, 0)
            .setOrigin(0.5, 0.5)
            .setDepth(21)
            .setVisible(false);

          for (const enemy of this.enemies) {
            const baseFrame = enemy.kind === 'bomb_slug' ? 8 : enemy.kind === 'prank_slug' ? 4 : 0;
            const spr = this.add.image(enemy.x + enemy.width / 2, enemy.y + enemy.height + 1, ENEMY_SHEET_KEY, baseFrame)
              .setOrigin(0.5, 1)
              .setDepth(18);
            this.enemySprites.set(enemy.id, spr);
            if (enemy.kind === 'bomb_slug') {
              const blast = this.add.image(enemy.x + enemy.width / 2, enemy.y + enemy.height / 2, COMBAT_VFX_SHEET_KEY, 12)
                .setOrigin(0.5, 0.5)
                .setDepth(20)
                .setVisible(false);
              this.blastSprites.set(enemy.id, blast);
            }
          }
          for (const drone of this.drones) {
            const spr = this.add.image(drone.x + drone.width / 2, drone.y + drone.height / 2, ENEMY_SHEET_KEY, 12)
              .setOrigin(0.5, 0.5)
              .setDepth(18);
            this.droneSprites.set(drone.id, spr);
          }
          for (const mimic of this.mimics) {
            const baseFrame = mimic.kind === 'mimic_crate' ? 0 : mimic.kind === 'runaway_sanity' ? 4 : 8;
            const spr = this.add.image(mimic.x + mimic.width / 2, mimic.y + mimic.height + 2, MIMIC_SHEET_KEY, baseFrame)
              .setOrigin(0.5, 1)
              .setDepth(18)
              .setVisible(mimic.kind !== 'fake_checkpoint');
            this.mimicSprites.set(mimic.id, spr);
          }
          this.chaseLabel = chaseMode
            ? this.add.text(0, 118, 'Mon3tr，回来打疫苗!', {
              fontFamily: "Bender, 'Source Han Sans SC', sans-serif",
              fontSize: '10px',
              fontStyle: 'bold',
              color: '#ffe4e6',
              backgroundColor: '#881337dd',
              padding: { x: 4, y: 2 },
            }).setOrigin(0.5, 1).setDepth(24)
            : null;
          if (chaseMode) {
            this.chaseKaltsitGlow = this.add.image(-120, 344, TEX.glowOrb)
              .setTint(THEME.green)
              .setDisplaySize(136, 136)
              .setBlendMode(Phaser.BlendModes.ADD)
              .setAlpha(0.32)
              .setDepth(22);
            if (!reducedMotion) {
              for (let g = 0; g < 2; g += 1) {
                this.chaseKaltsitGhosts.push(
                  this.add.image(-120, 384, KALTSIT_CHASE_SHEET_KEY, g)
                    .setOrigin(0.5, 1)
                    .setTint(g === 0 ? THEME.green : THEME.hazard)
                    .setAlpha(g === 0 ? 0.36 : 0.2)
                    .setDepth(22),
                );
              }
            }
            this.chaseKaltsitSprite = this.add.sprite(-120, 384, KALTSIT_CHASE_SHEET_KEY, 0)
              .setOrigin(0.5, 1)
              .setDepth(23);
            if (!reducedMotion && this.anims.exists('kaltsit-chase-run')) {
              this.chaseKaltsitSprite.play('kaltsit-chase-run');
            }
            // M3 已救下博士并带着一起逃命：正常 1:1 比例博士紧跟在 M3 身后一路狂奔
            this.chaseDoctorSprite = this.add.sprite(this.chaseDocX, this.chaseDocY, DOCTOR_CHASE_SHEET_KEY, 0)
              .setOrigin(0.5, 1)
              .setDepth(14);
            if (!reducedMotion && this.anims.exists('doctor-chase-run')) {
              this.chaseDoctorSprite.play('doctor-chase-run');
            }
            this.chaseDoctorTag = this.add.text(this.chaseDocX, this.chaseDocY - 78, '跑快点!', {
              fontFamily: "Bender, 'Source Han Sans SC', sans-serif",
              fontSize: '8px',
              fontStyle: 'bold',
              color: '#fef08a',
              backgroundColor: '#0b1016cc',
              padding: { x: 4, y: 1 },
            }).setOrigin(0.5, 1).setDepth(19);
          }

          if (level.prtsCore && !gymMode && !chaseMode) {
            const anchorX = level.prtsCore.x + level.prtsCore.width / 2;
            const anchorY = level.prtsCore.y - 38;
            this.prtsBoss = createPrtsBoss(anchorX, anchorY, run.defeatedPrtsBoss);
            this.visuals.setPrtsCoreVisualVisible(false);
            if (!this.anims.exists('prts-boss-idle')) {
              this.anims.create({
                key: 'prts-boss-idle',
                frames: this.anims.generateFrameNumbers(PRTS_BOSS_SHEET_KEY, { start: 0, end: 5 }),
                frameRate: 7,
                repeat: -1,
              });
              this.anims.create({
                key: 'prts-boss-cast',
                frames: this.anims.generateFrameNumbers(PRTS_BOSS_SHEET_KEY, { start: 6, end: 11 }),
                frameRate: 10,
                repeat: -1,
              });
              this.anims.create({
                key: 'prts-boss-overdrive',
                frames: this.anims.generateFrameNumbers(PRTS_BOSS_SHEET_KEY, { start: 12, end: 17 }),
                frameRate: 11,
                repeat: -1,
              });
              this.anims.create({
                key: 'prts-boss-hit',
                frames: this.anims.generateFrameNumbers(PRTS_BOSS_SHEET_KEY, { start: 18, end: 19 }),
                frameRate: 14,
                repeat: 0,
              });
              this.anims.create({
                key: 'prts-boss-shatter',
                frames: this.anims.generateFrameNumbers(PRTS_BOSS_SHEET_KEY, { start: 20, end: 23 }),
                frameRate: 4,
                repeat: 0,
              });
            }
            this.prtsBossGlow = this.add.image(anchorX, anchorY, TEX.glowOrb)
              .setTint(THEME.hazard)
              .setDisplaySize(172, 172)
              .setBlendMode(Phaser.BlendModes.ADD)
              .setAlpha(run.defeatedPrtsBoss ? 0 : 0.45)
              .setDepth(15);
            this.prtsBossSprite = this.add.sprite(anchorX, anchorY, PRTS_BOSS_SHEET_KEY, 0)
              .setOrigin(0.5)
              .setDepth(16)
              .setVisible(!run.defeatedPrtsBoss);
            if (!run.defeatedPrtsBoss) {
              this.prtsBossSprite.play('prts-boss-idle');
              this.prtsBossCurrentAnim = 'prts-boss-idle';
            }
            this.prtsBossGfx = this.add.graphics().setDepth(21);
            this.prtsBossTag = this.add.text(
              anchorX,
              anchorY - 62,
              run.defeatedPrtsBoss ? 'PRTS // 核心已静默' : 'PRTS // 底层核心',
              {
                fontFamily: "Bender, SourceHan, 'Noto Sans SC', sans-serif",
                fontSize: '9px',
                fontStyle: 'bold',
                color: run.defeatedPrtsBoss ? '#94a3b8' : '#ff8a95',
                backgroundColor: '#12080ee6',
                padding: { x: 6, y: 2 },
              },
            ).setOrigin(0.5).setDepth(19);
          }

          for (const prop of this.pranks.killerProps) {
            const label = this.add.text(prop.x + prop.width / 2, prop.y + prop.height / 2, 'SAFE', {
              fontFamily: "Bender, 'Source Han Sans SC', monospace",
              fontSize: '7px',
              fontStyle: 'bold',
              color: '#bbf7d0',
            }).setOrigin(0.5).setDepth(17);
            this.prankLabels.set(prop.id, label);
          }
          const roomScars = scarredPranksByRoom.get(roomId);
          for (const floor of this.pranks.dropFloors) {
            const seenBefore = Boolean(roomScars?.has(floor.id));
            const scar = this.add.text(floor.x + floor.width / 2, floor.baseY - 10, seenBefore ? '警示：螺丝松动' : '螺丝没拧紧', {
              fontFamily: "SourceHan, 'Noto Sans SC', sans-serif",
              fontSize: '7px',
              color: '#fde68a',
            }).setOrigin(0.5).setDepth(15).setVisible(seenBefore);
            this.prankLabels.set(`scar:${floor.id}`, scar);
          }
          let fakeCpSeq = 0;
          for (const mimic of this.mimics) {
            if (mimic.kind === 'fake_checkpoint') {
              fakeCpSeq += 1;
              // 伪装态 100% 复用真实 PRTS 检查点贴图、橙色光晕与 CP 编号样式，触发后暴露为 THRM-EX 作业小车
              const cpX = mimic.x + 1;
              const cpY = mimic.y + 16;
              const glow = this.add.image(cpX + 8, cpY + 5, TEX.glowOrb)
                .setTint(THEME.orange)
                .setDisplaySize(38, 38)
                .setBlendMode(Phaser.BlendModes.ADD)
                .setAlpha(0.32)
                .setDepth(12);
              const sprite = this.add.image(cpX, cpY, TEX.tiles, String(TILE_FRAME.checkpointOff))
                .setOrigin(0, 0)
                .setDepth(13);
              this.fakeCpVisuals.set(mimic.id, { sprite, glow });
              const fakeCode = chaseMode ? 'CP-05' : `CP-0${Math.min(9, 4 + fakeCpSeq)}`;
              const tag = this.add.text(cpX + 8, cpY - 12, fakeCode, {
                fontFamily: 'Bender, sans-serif',
                fontSize: '8px',
                fontStyle: 'bold',
                color: '#f5b82e',
                backgroundColor: '#0b1016b8',
                padding: { x: 3, y: 1 },
              }).setOrigin(0.5).setDepth(18);
              tag.setData('fakeCode', fakeCode);
              this.prankLabels.set(`mimic:${mimic.id}`, tag);
              continue;
            }
            const tag = this.add.text(mimic.x + mimic.width / 2, mimic.y - 10, '', {
              fontFamily: "Bender, 'Source Han Sans SC', monospace",
              fontSize: '7px',
              fontStyle: 'bold',
              color: '#fef08a',
            }).setOrigin(0.5).setDepth(19).setVisible(false);
            this.prankLabels.set(`mimic:${mimic.id}`, tag);
          }

          // 实验大仓库内绘制 A1~T2 编号铭牌，做到“可见即可得”
          if (gymMode && !chaseMode) {
            const signGfx = this.add.graphics().setDepth(9);
            for (const zone of GYM_ZONES) {
              const bx = Math.max(24, zone.x - 16);
              const by = 82;
              const isCombat = zone.id.startsWith('C') || zone.id.startsWith('T');
              const isMech = zone.id.startsWith('B');
              const accent = isCombat ? 0xfb7185 : isMech ? 0xffd802 : 0x38bdf8;
              signGfx.fillStyle(0x0b1016, 0.78).fillRect(bx, by, 134, 34);
              signGfx.fillStyle(accent, 0.95).fillRect(bx, by, 3, 34);
              this.add.text(bx + 7, by + 4, zone.label, {
                fontFamily: "Bender, 'Source Han Sans SC', sans-serif",
                fontSize: '10px',
                fontStyle: 'bold',
                color: isCombat ? '#fda4af' : isMech ? '#fde68a' : '#7dd3fc',
              }).setDepth(9);
              this.add.text(bx + 7, by + 18, zone.desc.slice(0, 15), {
                fontFamily: "SourceHan, 'Noto Sans SC', sans-serif",
                fontSize: '8px',
                color: '#cbd5e1',
              }).setDepth(9);
            }
          }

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
          // 纵向 maxVelocity 留出弹簧 -768px/s 上升空间，下落终速在 fixedStep 里单向钳制为 +RULES.maxFall*60
          this.body.setAllowGravity(true).setMaxVelocity(1000, 1000);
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

          if (!worldBooted) {
            worldBooted = true;
            if (!gymMode) this.triggerNarrative('start');
          } else if (this.room.enterStory && !gymMode) {
            this.triggerNarrative(this.room.enterStory);
          }
          this.emitSnapshot(true);

          if (!resolved) {
            resolved = true;
            resolve(buildSceneApi());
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
        if (gymMode) return gymWindEnabled;
        if (!this.room.hasWind) return false;
        return (elapsedMs % WIND_CYCLE_MS) >= WIND_ACTIVE_START_MS;
      }

      teleportToGymZone(zoneId: string) {
        const zone = GYM_ZONES.find((z) => z.id === zoneId);
        if (!zone || !this.body) return;
        gymAnchor = { x: zone.x, y: zone.y };
        if (chaseMode) {
          chaseMode = false;
          this.scene.restart({ roomId: GYM_WAREHOUSE.room.id, spawnX: zone.x, spawnY: zone.y, facing: 1, chase: false });
          return;
        }
        this.player.setPosition(zone.x, zone.y);
        this.body.position.set(zone.x, zone.y);
        this.body.setVelocity(0, 0);
        this.body.setAllowGravity(true);
        this.movement = createMovement();
        this.combat = createCombatState();
        this.slashVisualFrames = 0;
        this.invulnTimerMs = 200;
        this.knockbackTimerMs = 0;
        this.cameras.main.centerOn(zone.x + RULES.bodyWidth / 2, zone.y + RULES.bodyHeight / 2);
        this.emitSnapshot(true);
      }

      resetGymTargets() {
        run = {
          ...run,
          status: 'playing',
          hp: run.maxHp,
          shield: Math.max(1, run.shield),
          hitFakeGoal: false,
        };
        storyFeed = createStoryFeed();
        collectedSanity.clear();
        collectedShield.clear();
        this.scene.restart({
          roomId: this.room.id,
          spawnX: gymAnchor.x,
          spawnY: gymAnchor.y,
          facing: this.movement.facing,
        });
      }

      startChaseFinale() {
        chaseMode = true;
        audio.playSfx('unlock');
        this.triggerNarrative('chase_start');
        this.scene.restart({ roomId: CHASE_CORRIDOR.room.id, chase: true });
      }

      private drawCombatVisuals() {
        this.chaseGfx.clear();
        if (chaseMode && this.chaseState) {
          const wallX = Math.round(this.chaseState.chaseX);
          const sweepLeft = Math.max(0, wallX - 240);
          const sweepW = Math.max(0, wallX - sweepLeft);
          if (sweepW > 0) {
            this.chaseGfx.fillStyle(0x881337, 0.26).fillRect(sweepLeft, 0, sweepW, RULES.height);
          }
          this.chaseGfx.fillStyle(0xf43f5e, 0.78).fillRect(wallX - 3, 0, 4, RULES.height);
          this.chaseGfx.fillStyle(0x4ade80, 0.92).fillRect(wallX + 1, 0, 2, RULES.height);

          // 凯尔希追捕精灵：按自身所处列的真实地面高度奔跑，不与 M3 跳跃绑定；仅在自己跨坑时平滑轻跃
          const kx = wallX - 22;
          let groundY: number | null = null;
          for (const solid of this.room.level.solids) {
            if (solid.y < 280 || solid.y > 400) continue;
            if (kx >= solid.x - 4 && kx <= solid.x + solid.width + 4) {
              groundY = groundY === null ? solid.y : Math.min(groundY, solid.y);
            }
          }
          const targetFootY = groundY !== null ? groundY : 362;
          this.chaseFootY += (targetFootY - this.chaseFootY) * 0.2;
          const ky = Math.round(this.chaseFootY);

          if (this.chaseKaltsitGlow) {
            this.chaseKaltsitGlow
              .setPosition(kx - 4, ky - 38)
              .setAlpha(reducedMotion ? 0.28 : 0.24 + Math.abs(Math.sin(elapsedMs * 0.008)) * 0.16);
          }
          if (this.chaseKaltsitSprite) {
            this.chaseKaltsitSprite.setPosition(kx, ky);
            const curFrame = Number(this.chaseKaltsitSprite.frame.name) || 0;
            this.chaseKaltsitGhosts.forEach((ghost, idx) => {
              const lagFrame = (curFrame + 4 - (idx + 1)) % 4;
              ghost.setPosition(kx - (idx + 1) * 18, ky - (idx + 1) * 2).setFrame(lagFrame);
            });
          }
          if (this.chaseLabel) {
            const quips = ['Mon3tr，回来打疫苗!', '别跑，把博士放下!'];
            const qIdx = Math.floor(elapsedMs / 3200) % quips.length;
            this.chaseLabel.setText(quips[qIdx]);
            this.chaseLabel.setPosition(Math.max(54, kx), Math.max(46, ky - 82));
          }
          // 随行博士以正常人型大小紧跟 M3 身后狂奔（拖尾跟随）
          if (this.chaseDoctorSprite) {
            const targetDocX = this.body.x + this.body.width / 2 - this.animState.facing * 36;
            const targetDocY = this.body.y + this.body.height + 1;
            const prevDocX = this.chaseDocX;
            this.chaseDocX += (targetDocX - this.chaseDocX) * 0.18;
            this.chaseDocY += (targetDocY - this.chaseDocY) * 0.22;
            const dx = Math.round(this.chaseDocX);
            const dy = Math.round(this.chaseDocY);
            const moving = Math.abs(this.chaseDocX - prevDocX) > 0.35 || Math.abs(this.body.velocity.x) > 15;
            if (!reducedMotion && this.anims.exists('doctor-chase-run')) {
              if (moving && !this.chaseDoctorSprite.anims.isPlaying) {
                this.chaseDoctorSprite.play('doctor-chase-run');
              } else if (!moving && this.chaseDoctorSprite.anims.isPlaying) {
                this.chaseDoctorSprite.anims.pause();
                this.chaseDoctorSprite.setFrame(0);
              }
            }
            this.chaseDoctorSprite.setPosition(dx, dy).setFlipX(this.animState.facing === -1);
            if (this.chaseDoctorTag) {
              const docLines = ['跑快点!', '凯尔希追上来了!', '逃生艇在前面!'];
              this.chaseDoctorTag
                .setText(docLines[Math.floor(elapsedMs / 3400) % docLines.length])
                .setPosition(dx, dy - 78);
            }
          }
        }

        this.prankGfx.clear();

        // 1. 诈尸塌陷地板（与普通甲板几乎一致，塌落后留下吐槽标语）
        const activeRoomScars = scarredPranksByRoom.get(this.room.id);
        for (const floor of this.pranks.dropFloors) {
          const scarLabel = this.prankLabels.get(`scar:${floor.id}`);
          if (scarLabel) {
            const triggeredNow = floor.scarShown && floor.state !== 'intact';
            const scarredBefore = Boolean(activeRoomScars?.has(floor.id));
            scarLabel.setVisible(triggeredNow || scarredBefore);
            if (triggeredNow) scarLabel.setText('螺丝没拧紧');
          }
          if (floor.state === 'gone') continue;
          const jitterX = floor.state === 'shaking' && !reducedMotion ? (floor.timerFrames % 2 === 0 ? -1 : 1) : 0;
          const fx = Math.round(floor.x + jitterX);
          const fy = Math.round(floor.y);
          const tiles = Math.max(1, Math.round(floor.width / RULES.tile));
          for (let i = 0; i < tiles; i += 1) {
            const tx = fx + i * RULES.tile;
            this.prankGfx.fillStyle(0x1e2b38, 1).fillRect(tx, fy, RULES.tile, floor.height);
            this.prankGfx.fillStyle(0x3a4e63, 1).fillRect(tx, fy, RULES.tile, 2);
            this.prankGfx.lineStyle(1, 0x0f1822, 0.9).strokeRect(tx + 0.5, fy + 0.5, RULES.tile - 1, floor.height - 1);
            this.prankGfx.fillStyle(floor.state === 'intact' ? 0x38bdf8 : 0xfbbf24, 0.85)
              .fillRect(tx + 5, fy + 7, 6, 2);
          }
        }

        // 2. 翻脸杀手安全牌（平时绿牌 SAFE，一碰翻脸爆刺 SAFE?）
        for (const prop of this.pranks.killerProps) {
          const px = Math.round(prop.x);
          const py = Math.round(prop.y);
          const revealed = prop.state === 'revealed';
          const pulse = revealed && prop.revealFrames > 0 ? 2 : 0;
          this.prankGfx.fillStyle(revealed ? 0x450a0a : 0x064e3b, 0.95)
            .fillRoundedRect(px - pulse, py - pulse, prop.width + pulse * 2, prop.height + pulse * 2, 3);
          this.prankGfx.lineStyle(1.5, revealed ? 0xfb7185 : 0x4ade80, 0.95)
            .strokeRoundedRect(px - pulse, py - pulse, prop.width + pulse * 2, prop.height + pulse * 2, 3);
          if (revealed) {
            // 四面爆出尖刺
            this.prankGfx.fillStyle(0xfb7185, 1);
            for (let sx = px + 3; sx < px + prop.width - 3; sx += 6) {
              this.prankGfx.fillTriangle(sx, py, sx + 3, py - 6, sx + 6, py);
              this.prankGfx.fillTriangle(sx, py + prop.height, sx + 3, py + prop.height + 6, sx + 6, py + prop.height);
            }
            this.prankGfx.fillTriangle(px, py + 4, px - 6, py + prop.height / 2, px, py + prop.height - 4);
            this.prankGfx.fillTriangle(px + prop.width, py + 4, px + prop.width + 6, py + prop.height / 2, px + prop.width, py + prop.height - 4);
          }
          const label = this.prankLabels.get(prop.id);
          if (label) {
            label.setText(revealed ? 'SAFE?' : 'SAFE');
            label.setColor(revealed ? '#fecdd3' : '#bbf7d0');
          }
        }

        // 3. 诱饵突刺（藏于地面，触发瞬间弹出）
        for (const spike of this.pranks.popupSpikes) {
          const sx = Math.round(spike.x);
          const sy = Math.round(spike.y);
          if (spike.state === 'hidden') {
            this.prankGfx.fillStyle(0x475569, 0.55).fillRect(sx + 1, sy + spike.height - 2, spike.width - 2, 2);
            continue;
          }
          const h = Math.max(4, Math.round((spike.height - 2) * spike.extendRatio));
          const count = Math.max(2, Math.round(spike.width / 8));
          const step = spike.width / count;
          this.prankGfx.fillStyle(spike.state === 'arming' ? 0xfbbf24 : 0xfb7185, 1);
          for (let i = 0; i < count; i += 1) {
            const x0 = sx + i * step;
            this.prankGfx.fillTriangle(
              x0 + 1, sy + spike.height,
              x0 + step / 2, sy + spike.height - h,
              x0 + step - 1, sy + spike.height,
            );
          }
        }

        // 4. I Wanna 横飞/冲天突袭刺
        for (const spike of this.pranks.flyingSpikes) {
          if (spike.state === 'gone') continue;
          const fx = Math.round(spike.x);
          const fy = Math.round(spike.y);
          const cx = fx + spike.width / 2;
          const cy = fy + spike.height / 2;
          if (spike.state === 'flying') {
            this.prankGfx.fillStyle(0xfb7185, 0.28);
            if (spike.dir === 'left') this.prankGfx.fillRect(fx + spike.width, fy + 4, 18, 8);
            else if (spike.dir === 'right') this.prankGfx.fillRect(fx - 18, fy + 4, 18, 8);
            else this.prankGfx.fillRect(fx + 4, fy + spike.height, 8, 18);
          }
          this.prankGfx.fillStyle(spike.state === 'flying' ? 0xf43f5e : 0xe11d48, 1);
          if (spike.dir === 'left') {
            this.prankGfx.fillTriangle(fx, cy, fx + spike.width, fy + 2, fx + spike.width, fy + spike.height - 2);
          } else if (spike.dir === 'right') {
            this.prankGfx.fillTriangle(fx + spike.width, cy, fx, fy + 2, fx, fy + spike.height - 2);
          } else {
            this.prankGfx.fillTriangle(cx, fy, fx + 2, fy + spike.height, fx + spike.width - 2, fy + spike.height);
          }
          this.prankGfx.fillStyle(0xffe4e6, 0.9).fillCircle(cx, cy, 2);
        }

        // 5. 博士纸板立牌隐藏弹簧拳套机关
        if (this.fakeDoctorTrap && this.fakeDoctorTrap.state !== 'armed') {
          const trap = this.fakeDoctorTrap;
          const ax = Math.round(trap.anchorX);
          const ay = Math.round(trap.anchorY);
          const gx = Math.round(ax + trap.dir * trap.reachPx);

          // 立牌底座固定盒
          this.prankGfx.fillStyle(0x1e293b, 1).fillRect(ax - 6, ay - 7, 12, 14);
          this.prankGfx.lineStyle(1, 0xffd802, 0.95).strokeRect(ax - 6, ay - 7, 12, 14);

          if (trap.state === 'arming') {
            // 蓄力蓄弹感：压缩黄黑弹簧 + 抖动惊叹号
            const jx = reducedMotion ? 0 : (trap.timerFrames % 2 === 0 ? -1 : 1);
            this.prankGfx.lineStyle(2, 0xfbbf24, 1);
            this.prankGfx.lineBetween(ax + jx, ay - 5, ax + trap.dir * 8 + jx, ay + 5);
            this.prankGfx.lineBetween(ax + jx, ay + 5, ax + trap.dir * 8 + jx, ay - 5);
            this.prankGfx.fillStyle(0xffd802, 1)
              .fillRect(ax - 1, ay - 28, 3, 9)
              .fillRect(ax - 1, ay - 16, 3, 3);
          } else {
            // 锯齿折线金属弹簧
            const segs = 6;
            const span = gx - ax;
            this.prankGfx.lineStyle(2.2, 0xfbbf24, 0.96);
            this.prankGfx.beginPath();
            this.prankGfx.moveTo(ax, ay);
            for (let i = 1; i < segs; i += 1) {
              const sx = ax + (span * i) / segs;
              const sy = ay + (i % 2 === 0 ? -6 : 6);
              this.prankGfx.lineTo(sx, sy);
            }
            this.prankGfx.lineTo(gx, ay);
            this.prankGfx.strokePath();

            // 大号卡通红色弹簧拳套（袖口 + 拳头 + 拇指 + 高光）
            const cuffX = gx - trap.dir * 9;
            this.prankGfx.fillStyle(0xffd802, 1).fillRoundedRect(cuffX - 4, ay - 8, 8, 16, 2);
            this.prankGfx.lineStyle(1.5, 0x0d131a, 1).strokeRoundedRect(cuffX - 4, ay - 8, 8, 16, 2);

            this.prankGfx.fillStyle(0xef4444, 1).fillRoundedRect(gx - 10, ay - 11, 20, 22, 7);
            this.prankGfx.fillStyle(0x991b1b, 0.65).fillRoundedRect(gx - 9, ay + 2, 18, 8, 4);
            this.prankGfx.fillStyle(0xfecaca, 0.9).fillCircle(gx + trap.dir * 3, ay - 5, 3);
            this.prankGfx.fillStyle(0xdc2626, 1).fillCircle(gx - trap.dir * 2, ay - 10, 4.5);
            this.prankGfx.lineStyle(1.5, 0x0d131a, 1).strokeRoundedRect(gx - 10, ay - 11, 20, 22, 7);

            if (trap.state === 'punching' && trap.timerFrames > 14) {
              // 拳套前端冲击星芒线条
              const tipX = gx + trap.dir * 13;
              this.prankGfx.lineStyle(2, 0xfef08a, 0.95);
              this.prankGfx.lineBetween(tipX, ay - 9, tipX + trap.dir * 7, ay - 13);
              this.prankGfx.lineBetween(tipX + trap.dir * 2, ay, tipX + trap.dir * 9, ay);
              this.prankGfx.lineBetween(tipX, ay + 9, tipX + trap.dir * 7, ay + 13);
            }
          }
        }

        this.enemyGfx.clear();
        const animTick = Math.floor(elapsedMs / 150);
        for (const enemy of this.enemies) {
          const spr = this.enemySprites.get(enemy.id);
          const blastSpr = this.blastSprites.get(enemy.id);
          if (enemy.blastFrames > 0) {
            const progress = 1 - enemy.blastFrames / COMBAT_RULES.bombBlastFrames;
            const blastFrame = 12 + Math.min(3, Math.floor(progress * 4));
            if (blastSpr) {
              const sc = 1.15 + progress * 0.95;
              blastSpr
                .setPosition(Math.round(enemy.blastX), Math.round(enemy.blastY))
                .setFrame(blastFrame)
                .setScale(sc)
                .setAlpha(Math.max(0.2, 1 - progress * 0.7))
                .setVisible(true);
            }
            const radius = 14 + progress * COMBAT_RULES.bombBlastRadius;
            const alpha = Math.max(0.1, 1 - progress);
            this.enemyGfx.lineStyle(1.5, 0xfef08a, 0.75 * alpha).strokeCircle(enemy.blastX, enemy.blastY, radius);
          } else if (blastSpr) {
            blastSpr.setVisible(false);
          }
          if (!enemy.alive) {
            if (spr) spr.setVisible(false);
            if (gymMode && enemy.respawnFrames > 0) {
              const cx = enemy.x + enemy.width / 2;
              const cy = enemy.y + enemy.height - 6;
              this.enemyGfx.lineStyle(1, 0x38bdf8, 0.5).strokeCircle(cx, cy, 6);
            }
            continue;
          }
          const x = Math.round(enemy.x);
          const y = Math.round(enemy.y);
          const cx = x + Math.round(enemy.width / 2);
          const footY = y + enemy.height + 1;
          const isBomb = enemy.kind === 'bomb_slug';
          const isPrank = enemy.kind === 'prank_slug';
          const hitFlash = enemy.hitstunFrames > 0 && enemy.hitstunFrames % 4 < 2;

          // 底部柔和接触投影
          this.enemyGfx.fillStyle(0x05080d, 0.42).fillEllipse(cx, footY - 1, 26, 5);

          if (spr) {
            let frame = 0;
            if (isBomb) {
              if (enemy.fuseFrames > 0) {
                frame = enemy.fuseFrames % 6 < 3 ? 11 : 10;
              } else {
                frame = 8 + (animTick % 2);
              }
            } else if (isPrank) {
              frame = hitFlash ? 7 : enemy.prankTriggered ? 6 : 4 + (animTick % 2);
            } else {
              frame = hitFlash ? 3 : animTick % 3;
            }
            const jitterX = isBomb && enemy.fuseFrames > 0 && !reducedMotion
              ? (enemy.fuseFrames % 4 < 2 ? -1 : 1)
              : 0;
            spr
              .setPosition(cx + jitterX, footY)
              .setFrame(frame)
              .setFlipX(enemy.facing === -1)
              .setTint(hitFlash && isBomb ? 0xffffff : 0xffffff)
              .setVisible(true);
            if (hitFlash && isBomb) {
              spr.setTint(0xffffff);
              spr.setTintFill();
            } else {
              spr.clearTint();
            }
          }

          if (isBomb && enemy.fuseFrames > 0) {
            const fuseRatio = enemy.fuseFrames / COMBAT_RULES.bombFuseFrames;
            this.enemyGfx.lineStyle(1.5, 0xfb7185, 0.72)
              .strokeCircle(cx, y + 8, COMBAT_RULES.bombBlastRadius * (1 - fuseRatio * 0.45));
            this.enemyGfx.fillStyle(0xfef08a, 1).fillRect(cx - 1, y - 15, 2, 6).fillRect(cx - 1, y - 7, 2, 2);
          } else if (enemy.prankTriggered) {
            this.enemyGfx.fillStyle(0xffd802, 1).fillRect(cx - 1, y - 14, 2, 6).fillRect(cx - 1, y - 6, 2, 2);
          }
          if (enemy.hp < enemy.maxHp) {
            this.enemyGfx.fillStyle(0x0b1016, 0.85).fillRect(cx - 10, y - 11, 20, 3);
            this.enemyGfx.fillStyle(0xfb7185, 1).fillRect(cx - 9, y - 10, Math.round((enemy.hp / enemy.maxHp) * 18), 1);
          }
        }

        // 可露希尔原版蝙蝠无人机精灵渲染
        for (const drone of this.drones) {
          const spr = this.droneSprites.get(drone.id);
          if (!drone.alive) {
            if (spr) spr.setVisible(false);
            if (gymMode && drone.respawnFrames > 0) {
              this.enemyGfx.lineStyle(1, 0x38bdf8, 0.45)
                .strokeCircle(drone.x + drone.width / 2, drone.baseY + drone.height / 2, 8);
            }
            continue;
          }
          const dx = Math.round(drone.x);
          const dy = Math.round(drone.y);
          const cx = dx + Math.round(drone.width / 2);
          const cy = dy + Math.round(drone.height / 2);
          const flash = drone.hitstunFrames > 0 && drone.hitstunFrames % 4 < 2;
          const charging = drone.chargingFrames > 0;

          if (spr) {
            const frame = charging
              ? (drone.chargingFrames < 8 ? 15 : 14)
              : 12 + (Math.floor(elapsedMs / 110) % 2);
            spr
              .setPosition(cx, cy)
              .setFrame(frame)
              .setFlipX(drone.facing === -1)
              .setVisible(true);
            if (flash) {
              spr.setTint(0xffffff);
              spr.setTintFill();
            } else {
              spr.clearTint();
            }
          }
          if (charging) {
            const chargeR = 8 + (drone.chargingFrames / COMBAT_RULES.droneChargeFrames) * 12;
            this.enemyGfx.lineStyle(1.5, 0xfbbf24, 0.85).strokeCircle(cx, cy, chargeR);
          }
          if (drone.hp < drone.maxHp) {
            this.enemyGfx.fillStyle(0x0b1016, 0.85).fillRect(cx - 10, dy - 11, 20, 3);
            this.enemyGfx.fillStyle(0x38bdf8, 1).fillRect(cx - 9, dy - 10, Math.round((drone.hp / drone.maxHp) * 18), 1);
          }
        }

        // 无人机能量弹 / 被猫爪拍回的弹反光球（复用半像素特效精灵池，6 列精灵表 Row 3 = 18..21）
        while (this.orbSpritePool.length < this.orbs.length) {
          this.orbSpritePool.push(
            this.add.image(0, 0, COMBAT_VFX_SHEET_KEY, 18).setOrigin(0.5, 0.5).setDepth(19).setVisible(false),
          );
        }
        const orbTick = Math.floor(elapsedMs / 80) % 2;
        for (let i = 0; i < this.orbSpritePool.length; i += 1) {
          const sp = this.orbSpritePool[i];
          const orb = this.orbs[i];
          if (!orb) {
            sp.setVisible(false);
            continue;
          }
          const frame = orb.owner === 'player' ? 20 + orbTick : 18 + orbTick;
          sp.setPosition(Math.round(orb.x), Math.round(orb.y)).setFrame(frame).setScale(0.75).setVisible(true);
        }

        // 第三类整活怪：罗德岛原版补给箱拟态怪 / 原版逃跑应急理智液 / PRTS 原版 THRM-EX 火箭
        for (const mimic of this.mimics) {
          const tag = this.prankLabels.get(`mimic:${mimic.id}`);
          const cpVis = this.fakeCpVisuals.get(mimic.id);
          const spr = this.mimicSprites.get(mimic.id);
          if (mimic.state === 'defeated') {
            if (tag) tag.setVisible(false);
            if (spr) spr.setVisible(false);
            if (cpVis) {
              cpVis.sprite.setVisible(false);
              cpVis.glow.setVisible(false);
            }
            if (gymMode && mimic.respawnFrames > 0) {
              this.enemyGfx.lineStyle(1, 0xfbbf24, 0.45)
                .strokeCircle(mimic.baseX + mimic.width / 2, mimic.baseY + mimic.height / 2, 7);
            }
            continue;
          }
          const mx = Math.round(mimic.x);
          const my = Math.round(mimic.y);
          const cx = mx + Math.round(mimic.width / 2);
          const footY = my + mimic.height + 1;
          const flash = mimic.hitstunFrames > 0 && mimic.hitstunFrames % 4 < 2;
          const legTick = Math.floor(Math.abs(mimic.legPhase) / 2.2) % 2;

          if (mimic.kind === 'mimic_crate') {
            const awake = mimic.state !== 'disguised';
            if (spr) {
              const frame = !awake ? 0 : mimic.state === 'waking' ? 1 : 2 + legTick;
              spr
                .setPosition(cx, footY)
                .setFrame(frame)
                .setFlipX(mimic.facing === -1)
                .setVisible(true);
              if (flash) {
                spr.setTint(0xffffff);
                spr.setTintFill();
              } else {
                spr.clearTint();
              }
            }
            if (tag) {
              tag.setPosition(cx, my - 12);
              tag.setText(awake ? '咬你!' : '');
              tag.setColor('#fda4af');
              tag.setVisible(awake);
            }
          } else if (mimic.kind === 'runaway_sanity') {
            const fleeing = mimic.state !== 'disguised';
            if (spr) {
              const frame = !fleeing ? 4 : 6 + legTick;
              spr
                .setPosition(cx, footY)
                .setFrame(frame)
                .setFlipX(mimic.facing === -1)
                .setVisible(true);
              if (flash) {
                spr.setTint(0xffffff);
                spr.setTintFill();
              } else {
                spr.clearTint();
              }
            }
            if (tag) {
              tag.setPosition(cx, my - 12);
              tag.setText(fleeing ? '别喝我!' : '');
              tag.setColor('#7dd3fc');
              tag.setVisible(fleeing);
            }
          } else {
            // 伪装检查点：未触发时完全显示真检查点贴图，触发后变形为 PRTS 原版 THRM-EX 喷火窜天
            const rocketing = mimic.state === 'rocketing';
            if (cpVis) {
              cpVis.sprite.setVisible(!rocketing);
              cpVis.glow.setVisible(!rocketing);
            }
            if (spr) {
              if (rocketing) {
                const rocketFrame = 8 + (Math.floor(elapsedMs / 55) % 4);
                spr
                  .setPosition(cx, footY + 4)
                  .setFrame(rocketFrame)
                  .setFlipX(false)
                  .setVisible(true);
              } else {
                spr.setVisible(false);
              }
            }
            if (tag) {
              if (rocketing) {
                tag.setPosition(cx, my - 14);
                tag.setText(mimic.exposedBySlash ? 'THRM-EX 被识破!' : 'THRM-EX 升空!');
                tag.setColor('#fed7aa');
              } else {
                const fakeCode = (tag.getData('fakeCode') as string) || 'CP-05';
                tag.setPosition(mx + 9, my + 4);
                tag.setText(fakeCode);
                tag.setColor('#f5b82e');
              }
              tag.setVisible(true);
            }
          }
        }

        // M3 三技能背后四爪向中心聚点前刺 / 空中下刺特效（与 getSlashHitbox 1:1 严格对齐，避免“视觉够到却打不到”）
        this.drawPrtsBossVisuals();
        if (this.slashVisualFrames <= 0 || !this.slashSprite) {
          this.slashSprite?.setVisible(false);
          return;
        }
        const playerRect = { x: this.body.x, y: this.body.y, width: this.body.width, height: this.body.height };
        const rangeMult = run.hasClawReach ? COMBAT_RULES.extendedRangeMultiplier : 1;
        // 复用 getSlashHitbox 计算真实判定中心：特效主体严格绘制在 30×20 / 26×26 范围内，scale = rangeMult 精确 1:1 贴合
        const visualBox = getSlashHitbox(
          playerRect,
          { activeFrames: 1, cooldownFrames: 1, dir: this.slashVisualDir, hitIds: [] },
          rangeMult,
        );
        if (!visualBox) {
          this.slashSprite.setVisible(false);
          return;
        }
        const totalVis = Math.max(1, this.slashVisualTotalFrames);
        const elapsedVis = Math.max(0, totalVis - this.slashVisualFrames);
        const stepIdx = Math.min(5, Math.floor((elapsedVis / totalVis) * 6));
        const cx = Math.round(visualBox.x + visualBox.width / 2);
        const cy = Math.round(visualBox.y + visualBox.height / 2);
        // 6 列精灵表：基础聚点前刺 Row 0(0..5) / 下刺 Row 1(6..11)；熔毁强化前刺 Row 4(24..29) / 下刺 Row 5(30..35)
        const rowBase = run.hasClawAmp ? 24 : 0;
        this.slashSprite.clearTint();
        if (this.slashVisualDir === 'down') {
          this.slashSprite
            .setPosition(cx, cy)
            .setFrame(rowBase + 6 + stepIdx)
            .setFlipX(this.movement.facing === -1)
            .setScale(rangeMult)
            .setVisible(true);
        } else {
          this.slashSprite
            .setPosition(cx, cy)
            .setFrame(rowBase + stepIdx)
            .setFlipX(this.slashVisualDir === 'left')
            .setScale(rangeMult)
            .setVisible(true);
        }
      }

      private drawPrtsBossVisuals() {
        if (!this.prtsBoss || !this.prtsBossGfx) return;
        const boss = this.prtsBoss;
        const gfx = this.prtsBossGfx;
        gfx.clear();

        const t = elapsedMs * 0.001;
        const isCombatActive = boss.mode === 'awakening' || boss.mode === 'fighting' || boss.mode === 'phase_shift';

        // 1. PRTS 底层核心防火墙（战斗中封锁东侧出口，确保整个 768×432 竞技场完全可见）
        if (isCombatActive || boss.mode === 'shattering') {
          const fx = boss.arena.firewallX;
          const pulse = reducedMotion ? 0.8 : 0.62 + Math.abs(Math.sin(t * 7)) * 0.34;
          gfx.fillStyle(0xd93848, 0.16 * pulse).fillRect(fx - 4, 16, 12, boss.arena.floorY - 16);
          gfx.lineStyle(2.5, 0xff4d6d, 0.92 * pulse).lineBetween(fx, 16, fx, boss.arena.floorY);
          gfx.lineStyle(1, 0xffe4e6, 0.72 * pulse).lineBetween(fx + 3, 16, fx + 3, boss.arena.floorY);
          for (let y = 36; y < boss.arena.floorY - 16; y += 36) {
            const dy = reducedMotion ? y : y + ((t * 48) % 36) - 18;
            gfx.lineStyle(1.2, 0xff8a95, 0.65)
              .strokePoints([
                new Phaser.Math.Vector2(fx, dy - 6),
                new Phaser.Math.Vector2(fx + 5, dy),
                new Phaser.Math.Vector2(fx, dy + 6),
                new Phaser.Math.Vector2(fx - 5, dy),
              ], true);
          }
        }

        // 2. Boss 3D 像素精灵本体、相位光环与受击/碎裂表现
        if (this.prtsBossSprite && this.prtsBossGlow) {
          if (boss.mode === 'defeated') {
            this.prtsBossSprite.setVisible(false);
            this.prtsBossGlow.setVisible(false);
            // 击败后保留休眠底座微光
            gfx.lineStyle(1.5, 0x475569, 0.55)
              .strokePoints([
                new Phaser.Math.Vector2(boss.homeX, boss.homeY + 26),
                new Phaser.Math.Vector2(boss.homeX + 18, boss.homeY + 34),
                new Phaser.Math.Vector2(boss.homeX, boss.homeY + 42),
                new Phaser.Math.Vector2(boss.homeX - 18, boss.homeY + 34),
              ], true);
            if (this.prtsBossTag) {
              this.prtsBossTag.setPosition(boss.homeX, boss.homeY + 8)
                .setText('PRTS // 核心已静默')
                .setColor('#94a3b8')
                .setVisible(true);
            }
            return;
          }

          const hoverOffset = boss.mode === 'dormant' && !reducedMotion ? Math.sin(t * 2.1) * 6 : 0;
          const glitchX = (boss.phase === 3 || boss.mode === 'phase_shift' || boss.mode === 'shattering') && !reducedMotion && Math.floor(elapsedMs / 75) % 4 === 0
            ? ((Math.floor(elapsedMs / 37) % 3) - 1) * 2
            : 0;
          const bx = Math.round(boss.x + glitchX);
          const by = Math.round(boss.y + hoverOffset);

          this.prtsBossSprite.setVisible(true).setPosition(bx, by);
          this.prtsBossGlow.setVisible(true).setPosition(bx, by);

          const scaleBoost = boss.mode === 'phase_shift' ? 1.14 : boss.phase === 3 ? 1.08 : 1.0;
          this.prtsBossSprite.setScale(scaleBoost);
          const glowSize = boss.phase === 3 ? 210 : boss.mode === 'dormant' ? 146 : 182;
          this.prtsBossGlow
            .setDisplaySize(glowSize, glowSize)
            .setTint(boss.hitFlashFrames > 0 ? 0xffffff : boss.phase === 3 ? 0xff2a55 : THEME.hazard)
            .setAlpha(boss.mode === 'dormant' ? 0.36 + Math.abs(Math.sin(t * 2.2)) * 0.22 : 0.52 + Math.abs(Math.sin(t * 4.5)) * 0.25);

          let targetAnim = 'prts-boss-idle';
          if (boss.mode === 'shattering') targetAnim = 'prts-boss-shatter';
          else if (boss.hitFlashFrames > 4) targetAnim = 'prts-boss-hit';
          else if (boss.phase >= 2 || boss.mode === 'phase_shift') targetAnim = 'prts-boss-overdrive';
          else if (boss.casting || boss.mode === 'awakening') targetAnim = 'prts-boss-cast';

          if (targetAnim !== this.prtsBossCurrentAnim && this.anims.exists(targetAnim)) {
            this.prtsBossCurrentAnim = targetAnim;
            this.prtsBossSprite.play(targetAnim, true);
          }

          if (this.prtsBossTag) {
            if (boss.mode === 'dormant') {
              this.prtsBossTag.setPosition(bx, by - 58).setText('PRTS // 底层核心').setColor('#ff8a95').setVisible(true);
            } else {
              this.prtsBossTag.setVisible(false);
            }
          }

          // 阶段切换扩散菱形冲击波
          if (boss.mode === 'phase_shift' || boss.mode === 'awakening') {
            const total = boss.mode === 'phase_shift' ? PRTS_BOSS_RULES.phaseShiftFrames : PRTS_BOSS_RULES.awakeningFrames;
            const prog = 1 - boss.modeFrames / total;
            const rad = 36 + prog * 150;
            const alpha = Math.max(0.05, 1 - prog);
            gfx.lineStyle(2.5, 0xff4d6d, alpha).strokePoints([
              new Phaser.Math.Vector2(bx, by - rad),
              new Phaser.Math.Vector2(bx + rad * 0.82, by),
              new Phaser.Math.Vector2(bx, by + rad),
              new Phaser.Math.Vector2(bx - rad * 0.82, by),
            ], true);
            gfx.lineStyle(1.2, 0xffffff, alpha * 0.8).strokePoints([
              new Phaser.Math.Vector2(bx, by - rad * 0.68),
              new Phaser.Math.Vector2(bx + rad * 0.56, by),
              new Phaser.Math.Vector2(bx, by + rad * 0.68),
              new Phaser.Math.Vector2(bx - rad * 0.56, by),
            ], true);
          }
        }

        // 3. PRTS 矩阵激光（先闪烁预警细线 -> 后爆发耀眼白红光束）
        for (const laser of boss.lasers) {
          if (laser.telegraphFrames > 0) {
            const ratio = 1 - laser.telegraphFrames / Math.max(1, laser.maxTelegraphFrames);
            const blink = laser.telegraphFrames % 6 < 3 ? 0.95 : 0.42;
            gfx.lineStyle(1.5 + ratio * 2.5, 0xff4d6d, blink * (0.45 + ratio * 0.55));
            gfx.lineBetween(laser.x1, laser.y1, laser.x2, laser.y2);
            gfx.lineStyle(1, 0xffe4e6, blink * 0.7);
            gfx.lineBetween(laser.x1, laser.y1, laser.x2, laser.y2);
          } else if (laser.activeFrames > 0) {
            const fade = Math.min(1, laser.activeFrames / 6);
            gfx.lineStyle(laser.width + 6, 0xd93848, 0.34 * fade);
            gfx.lineBetween(laser.x1, laser.y1, laser.x2, laser.y2);
            gfx.lineStyle(laser.width, 0xff2a55, 0.92 * fade);
            gfx.lineBetween(laser.x1, laser.y1, laser.x2, laser.y2);
            gfx.lineStyle(Math.max(4, laser.width * 0.42), 0xffffff, 0.98 * fade);
            gfx.lineBetween(laser.x1, laser.y1, laser.x2, laser.y2);
          }
        }

        // 4. 多形态 PRTS 弹幕渲染（深红源石菱弹 / 黑曜棱枪 / 青白可弹反核弹 / 十字爆裂雷 / 玩家弹反光弹）
        for (const b of boss.bullets) {
          const bx = Math.round(b.x);
          const by = Math.round(b.y);
          const r = b.radius;

          if (b.kind === 'parry_orb') {
            // 青白高辨识度可弹反核心弹（外圈旋转青环 + 亮白菱心，提醒玩家可用猫爪劈回）
            const pulse = 1 + Math.sin(t * 14 + b.ageFrames * 0.2) * 0.14;
            gfx.fillStyle(0x38bdf8, 0.28).fillCircle(bx, by, (r + 5) * pulse);
            gfx.lineStyle(2, 0x7dd3fc, 0.96).strokeCircle(bx, by, (r + 1.5) * pulse);
            gfx.fillStyle(0xe0f2fe, 1).fillPoints([
              new Phaser.Math.Vector2(bx, by - r * 0.85),
              new Phaser.Math.Vector2(bx + r * 0.72, by),
              new Phaser.Math.Vector2(bx, by + r * 0.85),
              new Phaser.Math.Vector2(bx - r * 0.72, by),
            ], true);
            gfx.lineStyle(1.2, 0xffd802, 0.92).strokePoints([
              new Phaser.Math.Vector2(bx, by - (r + 3)),
              new Phaser.Math.Vector2(bx + (r + 3), by),
              new Phaser.Math.Vector2(bx, by + (r + 3)),
              new Phaser.Math.Vector2(bx - (r + 3), by),
            ], true);
          } else if (b.kind === 'counter_bolt') {
            // 玩家弹反后的高能青金反击棱弹
            gfx.fillStyle(0x38bdf8, 0.42).fillCircle(bx, by, r + 5);
            gfx.fillStyle(0xfef08a, 1).fillPoints([
              new Phaser.Math.Vector2(bx, by - r),
              new Phaser.Math.Vector2(bx + r, by),
              new Phaser.Math.Vector2(bx, by + r),
              new Phaser.Math.Vector2(bx - r, by),
            ], true);
            gfx.lineStyle(1.8, 0xffffff, 1).strokeCircle(bx, by, r + 1);
          } else if (b.kind === 'mine') {
            // 定时十字爆裂雷：倒计时越短闪烁越快，显示十字预警线
            const rem = b.detonateFrames ?? 20;
            const fastBlink = rem < 14 ? (rem % 4 < 2) : (rem % 8 < 4);
            const crossLen = rem < 14 ? 22 : 12;
            gfx.lineStyle(1, 0xff8a95, fastBlink ? 0.85 : 0.35);
            gfx.lineBetween(bx - crossLen, by, bx + crossLen, by);
            gfx.lineBetween(bx, by - crossLen, bx, by + crossLen);
            gfx.fillStyle(0x0b0f18, 1).fillCircle(bx, by, r);
            gfx.lineStyle(2, fastBlink ? 0xffd802 : 0xff2a55, 1).strokeCircle(bx, by, r);
            gfx.fillStyle(fastBlink ? 0xffffff : 0xff2a55, 1).fillCircle(bx, by, 3);
          } else if (b.kind === 'obsidian_lance') {
            // 尖锐黑曜红刃棱枪（沿速度方向拉长）
            const ang = Math.atan2(b.vy, b.vx);
            const cos = Math.cos(ang);
            const sin = Math.sin(ang);
            const tipX = bx + cos * (r * 2.1);
            const tipY = by + sin * (r * 2.1);
            const tailX = bx - cos * (r * 1.6);
            const tailY = by - sin * (r * 1.6);
            const sideX = -sin * (r * 0.85);
            const sideY = cos * (r * 0.85);
            gfx.fillStyle(0x0d121d, 1).fillPoints([
              new Phaser.Math.Vector2(tipX, tipY),
              new Phaser.Math.Vector2(bx + sideX, by + sideY),
              new Phaser.Math.Vector2(tailX, tailY),
              new Phaser.Math.Vector2(bx - sideX, by - sideY),
            ], true);
            gfx.lineStyle(1.6, 0xff3355, 0.96).strokePoints([
              new Phaser.Math.Vector2(tipX, tipY),
              new Phaser.Math.Vector2(bx + sideX, by + sideY),
              new Phaser.Math.Vector2(tailX, tailY),
              new Phaser.Math.Vector2(bx - sideX, by - sideY),
            ], true);
            gfx.fillStyle(0xffe4e6, 0.95).fillCircle(bx + cos * 3, by + sin * 3, 2);
          } else {
            // 深邃黑红棱晶弹（crimson_diamond）
            gfx.fillStyle(0xd93848, 0.26).fillCircle(bx, by, r + 3);
            gfx.fillStyle(0x140b14, 1).fillPoints([
              new Phaser.Math.Vector2(bx, by - (r + 1.5)),
              new Phaser.Math.Vector2(bx + r, by),
              new Phaser.Math.Vector2(bx, by + (r + 1.5)),
              new Phaser.Math.Vector2(bx - r, by),
            ], true);
            gfx.lineStyle(1.6, 0xff2e55, 0.96).strokePoints([
              new Phaser.Math.Vector2(bx, by - (r + 1.5)),
              new Phaser.Math.Vector2(bx + r, by),
              new Phaser.Math.Vector2(bx, by + (r + 1.5)),
              new Phaser.Math.Vector2(bx - r, by),
            ], true);
            gfx.fillStyle(0xffe4e6, 1).fillPoints([
              new Phaser.Math.Vector2(bx, by - r * 0.45),
              new Phaser.Math.Vector2(bx + r * 0.38, by),
              new Phaser.Math.Vector2(bx, by + r * 0.45),
              new Phaser.Math.Vector2(bx - r * 0.38, by),
            ], true);
          }
        }

        // 5. 阶段切换掉落的加血与加护盾补给道具
        const liveDropIds = new Set(boss.drops.map((d) => d.id));
        for (const [id, vis] of this.prtsBossDropVisuals.entries()) {
          if (!liveDropIds.has(id)) {
            vis.sprite.destroy();
            vis.glow.destroy();
            vis.tag.destroy();
            this.prtsBossDropVisuals.delete(id);
          }
        }
        for (const drop of boss.drops) {
          let vis = this.prtsBossDropVisuals.get(drop.id);
          if (!vis) {
            const isSanity = drop.kind === 'sanity';
            const glow = this.add.image(drop.x, drop.y, TEX.glowOrb)
              .setTint(isSanity ? THEME.orange : THEME.shieldCyan)
              .setDisplaySize(44, 44)
              .setBlendMode(Phaser.BlendModes.ADD)
              .setAlpha(0.55)
              .setDepth(19);
            const sprite = this.add.image(drop.x, drop.y, isSanity ? ITEM_SANITY_KEY : ITEM_DEVICE_KEY)
              .setDisplaySize(22, 22)
              .setDepth(20);
            const tag = this.add.text(drop.x, drop.y - 18, isSanity ? '+HP' : '+SHIELD', {
              fontFamily: 'Bender, sans-serif',
              fontSize: '8px',
              fontStyle: 'bold',
              color: isSanity ? '#fed7aa' : '#bae6fd',
              backgroundColor: '#0b1016cc',
              padding: { x: 3, y: 1 },
            }).setOrigin(0.5).setDepth(20);
            vis = { sprite, glow, tag };
            this.prtsBossDropVisuals.set(drop.id, vis);
          }
          const bob = reducedMotion ? 0 : Math.sin(t * 6 + drop.x * 0.05) * 2.5;
          const dx = Math.round(drop.x);
          const dy = Math.round(drop.y + bob);
          vis.sprite.setPosition(dx, dy);
          vis.glow.setPosition(dx, dy).setAlpha(0.45 + Math.abs(Math.sin(t * 5)) * 0.25);
          vis.tag.setPosition(dx, dy - 18);
        }

        // 6. 东方弹幕风格中心单点判定点显形（清晰标识 M3 真正受击的 2.5px 核心点）
        if (isCombatActive && this.body) {
          const corePt = getPlayerBossCorePoint({
            x: this.body.x,
            y: this.body.y,
            width: this.body.width,
            height: this.body.height,
          });
          const cx = Math.round(corePt.x);
          const cy = Math.round(corePt.y);
          const dashInvuln = isDashInvulnerable(this.movement, run.metThorns);
          const ringColor = dashInvuln ? 0xffd802 : 0xa3e635;
          const ringRadius = reducedMotion ? 5 : 5.2 + Math.sin(t * 10) * 0.7;
          gfx.lineStyle(1.4, ringColor, dashInvuln ? 0.95 : 0.85).strokeCircle(cx, cy, ringRadius);
          gfx.fillStyle(0x070a10, 0.95).fillCircle(cx, cy, 3.2);
          gfx.fillStyle(dashInvuln ? 0xfef08a : 0xffffff, 1).fillCircle(cx, cy, 2.2);
        }
      }

      private isDashReady(): boolean {
        return run.hasDash && this.movement.dashCooldown === 0 && this.movement.dashTimer === 0;
      }

      private triggerNarrative(key: StoryTriggerKey) {
        storyFeed = triggerStory(storyFeed, key, elapsedMs);
      }

      onShopPurchase(itemId: ShopItemId) {
        this.triggerNarrative(itemId === 'prts_radar' ? 'radar_signal' : 'closure_shop_buy');
      }

      private triggerAbilityUnlock(id: AbilityUnlockId) {
        lastAbilityUnlock = { id, at: Date.now() };
        this.unlockFreezeTimerMs = reducedMotion ? 0 : 220;
        this.visuals.spawnAbilityUnlockFx(
          this.body.x + RULES.bodyWidth / 2,
          this.body.y + RULES.bodyHeight,
          id,
        );
        audio.playSfx('unlock');
        this.emitSnapshot(true);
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
        if (lastAbilityUnlock && Date.now() - lastAbilityUnlock.at >= ABILITY_DURATION_MS) lastAbilityUnlock = undefined;
        const activeStory = getActiveStoryLine(storyFeed, elapsedMs);
        const dashReady = this.isDashReady();
        const dashCooldownFrames = run.metThorns ? RULES.destrezaDashCooldownFrames : RULES.dashCooldownFrames;
        const dashProgress = dashCooldownProgress(run.hasDash, this.movement.dashCooldown, dashCooldownFrames);
        const windActive = this.isWindActive();
        const playerNorm = this.getPlayerNorm();
        const movedEnough = Math.abs(playerNorm.x - this.lastEmittedNormX) >= 0.03
          || Math.abs(playerNorm.y - this.lastEmittedNormY) >= 0.05;
        const chaseTenths = chaseMode && this.chaseState ? Math.ceil(this.chaseState.timeLeftMs / 100) : -1;
        const prtsBossSnap: M3PrtsBossSnapshot | undefined = this.prtsBoss
          && (this.prtsBoss.mode === 'awakening'
            || this.prtsBoss.mode === 'fighting'
            || this.prtsBoss.mode === 'phase_shift'
            || this.prtsBoss.mode === 'shattering')
          ? {
            active: true,
            hp: this.prtsBoss.hp,
            maxHp: this.prtsBoss.maxHp,
            phase: this.prtsBoss.phase,
            mode: this.prtsBoss.mode,
          }
          : undefined;
        const bossKey = prtsBossSnap
          ? `${prtsBossSnap.mode}:${prtsBossSnap.phase}:${prtsBossSnap.hp}`
          : '';
        if (
          !force
          && !movedEnough
          && run === this.lastEmittedRun
          && activeStory?.id === this.lastEmittedStoryId
          && dashReady === this.lastEmittedDashReady
          && dashProgress === this.lastEmittedDashProgress
          && windActive === this.lastEmittedWindActive
          && this.nearClosure === this.lastEmittedNearClosure
          && this.nearVine === this.lastEmittedNearVine
          && prtsScareAt === this.lastEmittedScareAt
          && bossKey === this.lastEmittedBossKey
          && prtsBossRewardModalAt === this.lastEmittedBossRewardAt
          && quickRespawnAt === this.lastEmittedQuickRespawnAt
          && lastAbilityUnlock?.at === this.lastEmittedAbilityUnlockAt
          && unlockedCheckpointRooms.size === this.lastEmittedUnlockedCpCount
          && chaseTenths === this.lastEmittedChaseTenths
        ) return;
        this.lastEmittedRun = run;
        this.lastEmittedStoryId = activeStory?.id;
        this.lastEmittedDashReady = dashReady;
        this.lastEmittedDashProgress = dashProgress;
        this.lastEmittedWindActive = windActive;
        this.lastEmittedNearClosure = this.nearClosure;
        this.lastEmittedNearVine = this.nearVine;
        this.lastEmittedScareAt = prtsScareAt;
        this.lastEmittedBossKey = bossKey;
        this.lastEmittedBossRewardAt = prtsBossRewardModalAt;
        this.lastEmittedQuickRespawnAt = quickRespawnAt;
        this.lastEmittedAbilityUnlockAt = lastAbilityUnlock?.at;
        this.lastEmittedUnlockedCpCount = unlockedCheckpointRooms.size;
        this.lastEmittedChaseTenths = chaseTenths;
        this.lastEmittedNormX = playerNorm.x;
        this.lastEmittedNormY = playerNorm.y;
        const snapshot: M3SceneSnapshot = {
          run,
          activeStory,
          dashReady,
          dashCooldownProgress: dashProgress,
          windActive,
          nearClosure: this.nearClosure,
          nearVine: this.nearVine,
          prtsScareAt,
          ...(prtsBossSnap ? { prtsBoss: prtsBossSnap } : {}),
          prtsBossRewardModalAt,
          quickRespawnAt,
          abilityUnlock: lastAbilityUnlock,
          unlockedCheckpointRooms: [...unlockedCheckpointRooms],
          ...(chaseMode && this.chaseState ? { chaseTimeLeftMs: this.chaseState.timeLeftMs } : {}),
          playerNorm,
          gymMode,
          gymWindEnabled,
        };
        hud.snapshot = snapshot;
        onStatus(snapshot);
      }

      fastTravelToCheckpoint(targetRoomId: RoomId) {
        if (gymMode || !unlockedCheckpointRooms.has(targetRoomId)) return;
        const targetRoom = getRoom(targetRoomId);
        const cp = targetRoom.level.checkpoints[0];
        if (!cp) return;
        run = refillAtCheckpoint(run);
        const spawn = {
          x: cp.x + (RULES.tile - RULES.bodyWidth) / 2,
          y: cp.y + RULES.tile - RULES.bodyHeight,
        };
        this.transitionToRoom(targetRoomId, spawn);
      }

      private triggerRecall(alreadyCounted = false) {
        if (run.status === 'recalled' || this.transitioning) return;
        audio.setBgmOverride(null, 380);
        audio.playSfx('recall');
        input.clear();
        run = {
          ...run,
          status: 'recalled',
          hp: 0,
          recallCount: alreadyCounted ? run.recallCount : run.recallCount + 1,
        };
        this.body.setVelocity(0, 0);
        this.body.setAllowGravity(false);
        if (!reducedMotion) {
          this.cameras.main.flash(200, 217, 56, 72, true);
        }
        this.emitSnapshot(true);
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

      private handleDamage(
        sourceX: number,
        opts?: Readonly<{ knockbackVx?: number; suppressHurtQuip?: boolean }>,
      ) {
        if (this.invulnTimerMs > 0 || run.status !== 'playing' || isDashInvulnerable(this.movement, run.metThorns)) {
          return;
        }
        const result = applyDamage(run, 1);
        run = result.run;
        const px = this.body.x + this.body.width / 2;
        const py = this.body.y + this.body.height / 2;
        this.visuals.spawnHitFx(px, py, result.absorbedByShield);

        if (result.recalled) {
          if (gymMode) {
            audio.playSfx('recall');
            this.resetGymTargets();
            return;
          }
          // applyDamage 已将 status 置为 recalled 并累加 recallCount，直接展示凯尔希拎猫回收弹窗
          this.triggerRecall(true);
          return;
        }
        audio.playSfx(result.absorbedByShield ? 'shieldBlock' : 'hurt');
        if (!opts?.suppressHurtQuip) {
          storyFeed = triggerMon3trHurtLine(
            storyFeed,
            { absorbedByShield: result.absorbedByShield, hpAfter: result.run.hp },
            elapsedMs,
          );
        }
        this.invulnTimerMs = RULES.invulnMs;
        this.knockbackTimerMs = KNOCKBACK_MS;
        const pushDir = px < sourceX ? -1 : 1;
        this.knockbackVx = pushDir * (opts?.knockbackVx ?? RULES.knockbackVx) * 60;
        this.movement.dashTimer = 0;
        this.movement.climbing = false;
        this.body.setAllowGravity(true);
        this.body.setVelocity(this.knockbackVx, RULES.knockbackVy * 60);
        this.emitSnapshot(true);
      }

      private fixedStep() {
        if (run.status !== 'playing' || this.transitioning || paused || this.quickRespawnTimerMs > 0) return;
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

        const sampledInput = input.sample();
        const decision = decideMovement(
          this.movement,
          sampledInput,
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
        const combatStep = stepCombat(this.combat, {
          attackPressed: sampledInput.attackPressed,
          down: sampledInput.down,
          grounded: groundedBefore,
          facing: this.movement.facing,
          cooldownFrames: run.hasClawHaste
            ? COMBAT_RULES.fastSlashCooldownFrames
            : COMBAT_RULES.slashCooldownFrames,
        });
        this.combat = combatStep.state;
        if (combatStep.justStarted && combatStep.dir) {
          // 常规攻击保持 21 帧（约 350ms）完整呈现四爪展开→前扎→停顿→回撤；高频伺服略提速至 14 帧（约 233ms）
          this.slashVisualTotalFrames = run.hasClawHaste ? 14 : 21;
          this.slashVisualFrames = this.slashVisualTotalFrames;
          this.slashVisualDir = combatStep.dir;
          this.slashAttackSeq += 1;
          audio.playSfx('slash');
          this.visuals.spawnSlashFx(
            this.body.x + RULES.bodyWidth / 2,
            this.body.y + RULES.bodyHeight,
            combatStep.dir,
            {
              amp: run.hasClawAmp,
              reach: run.hasClawReach,
              haste: run.hasClawHaste,
            },
          );
        } else if (this.slashVisualFrames > 0) {
          this.slashVisualFrames -= 1;
        }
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
        // 仅钳制向下最大下落速度，避免切断弹簧弹射的向上高速
        if (this.body.velocity.y > RULES.maxFall * 60) {
          this.body.setVelocityY(RULES.maxFall * 60);
        }

        // 轨道移动吊台与诈尸塌陷地板单向站立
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
          if (!this.groundedOnMoving) {
            for (const floor of this.pranks.dropFloors) {
              if (floor.state !== 'intact' && floor.state !== 'shaking') continue;
              const horizOverlap = this.body.x + this.body.width > floor.x + 2 && this.body.x < floor.x + floor.width - 2;
              const crossedTop = prevFeetY <= floor.y + 5 && curFeetY >= floor.y - 2 && curFeetY <= floor.y + 14;
              if (horizOverlap && crossedTop) {
                this.player.setPosition(this.body.x, floor.y - this.body.height);
                this.body.position.set(this.body.x, floor.y - this.body.height);
                this.body.setVelocityY(0);
                this.groundedOnMoving = true;
                const trig = triggerDropFloor(this.pranks, floor.id);
                if (trig.justTriggered) {
                  this.pranks = trig.state;
                  let scars = scarredPranksByRoom.get(roomId);
                  if (!scars) { scars = new Set(); scarredPranksByRoom.set(roomId, scars); }
                  scars.add(floor.id);
                  audio.playSfx('dropFloorWarn');
                  this.triggerNarrative('drop_floor_prank');
                }
                break;
              }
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

        // PRTS 检查点激活：满血满盾补给 + 解锁小地图快速传送锚点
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
            const refilled = refillAtCheckpoint(run);
            const didRefill = refilled !== run;
            if (firstTime || changedAnchor || didRefill) {
              activatedCheckpoints.add(cpKey);
              unlockedCheckpointRooms.add(roomId);
              run = activateRoomCheckpoint(refilled, globalIdx, roomId, pos);
              persistCheckpointSave();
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
            this.triggerNarrative('elysium_rescue');
            this.triggerAbilityUnlock('double_jump');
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
            this.triggerNarrative('thorns_cameo');
            this.triggerAbilityUnlock('destreza');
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
            this.triggerNarrative('closure_gift');
            this.triggerAbilityUnlock('dash');
          }
        } else {
          this.nearClosure = false;
        }

        // PRTS 核心高难隐藏 Boss 战触发（首次靠近同步保留普瑞赛斯惊吓，并立刻拉起乱序 BGM 与防火墙）
        if (level.prtsCore && this.prtsBoss && this.prtsBoss.mode === 'dormant') {
          const distToCore = Math.hypot(centerX - (level.prtsCore.x + 8), centerY - level.prtsCore.y);
          if (distToCore < 138) {
            if (!run.discoveredPrtsCore) {
              run = markPrtsCoreDiscovered(run);
              prtsScareAt = Date.now();
              audio.playSfx('priestessScare');
              this.visuals.triggerPrtsCoreScareFx();
            }
            this.prtsBoss = awakenPrtsBoss(this.prtsBoss);
            audio.setBgmOverride('boss_luanxu', 360);
            audio.playSfx('bossAwaken');
            this.triggerNarrative('prts_boss_start');
            this.cameras.main.setBounds(0, 0, RULES.width, level.height);
            if (!reducedMotion) {
              this.cameras.main.shake(240, 0.009);
            }
            this.emitSnapshot(true);
          }
        }

        // Boss 战防火墙限制：战斗期间封锁东侧通道，保证所有弹幕与激光都在当前屏内可读
        if (
          this.prtsBoss
          && (this.prtsBoss.mode === 'awakening'
            || this.prtsBoss.mode === 'fighting'
            || this.prtsBoss.mode === 'phase_shift'
            || this.prtsBoss.mode === 'shattering')
        ) {
          const maxPlayerX = this.prtsBoss.arena.firewallX - this.body.width - 2;
          if (this.body.x > maxPlayerX) {
            this.player.setPosition(maxPlayerX, this.body.y);
            this.body.position.set(maxPlayerX, this.body.y);
            if (this.body.velocity.x > 0) this.body.setVelocityX(0);
          }
        }

        // 博士纸板立牌整活惩罚：靠近或挥爪击中立牌都会触发背后隐藏的弹簧拳套重击
        if (level.fakeGoal && this.fakeDoctorTrap) {
          const fakeZone = {
            x: level.fakeGoal.x - 18,
            y: level.fakeGoal.y - 34,
            width: level.fakeGoal.width + 36,
            height: level.fakeGoal.height + 38,
          };
          const slashBox = getSlashHitbox(
            rect,
            this.combat,
            run.hasClawReach ? COMBAT_RULES.extendedRangeMultiplier : 1,
          );
          const touchedFake = overlaps(rect, fakeZone) || Boolean(slashBox && overlaps(slashBox, fakeZone));
          if (this.fakeDoctorTrap.state === 'armed' && touchedFake) {
            const trig = triggerFakeDoctorTrap(this.fakeDoctorTrap, centerX);
            this.fakeDoctorTrap = trig.trap;
            run = markFakeGoalHit(run);
            this.visuals.revealFakeDoctor();
            audio.playSfx('fakeGoal');
            this.triggerNarrative('fake_doctor');
          }
          const trapStep = stepFakeDoctorTrap(this.fakeDoctorTrap, rect);
          this.fakeDoctorTrap = trapStep.trap;
          if (trapStep.justPunched) {
            audio.playSfx('boxingBonk');
            const gx = trapStep.trap.anchorX + trapStep.trap.dir * 28;
            this.visuals.spawnHitFx(gx, trapStep.trap.anchorY, false);
          }
          if (trapStep.hitPlayerNow && trapStep.damageSourceX !== null) {
            audio.playSfx('boxingBonk');
            const bonkX = Math.round(trapStep.trap.anchorX + trapStep.trap.dir * trapStep.trap.reachPx);
            const bonkY = Math.round(trapStep.trap.anchorY - 18);
            this.fakeDoctorBonkText?.destroy();
            this.fakeDoctorBonkText = this.add.text(bonkX, bonkY, 'BONK!', {
              fontFamily: 'Bender, sans-serif',
              fontSize: '13px',
              fontStyle: 'bold',
              color: '#fef08a',
              backgroundColor: '#b91c1cee',
              padding: { x: 5, y: 2 },
            }).setOrigin(0.5).setDepth(26);
            if (!reducedMotion) {
              this.tweens.add({
                targets: this.fakeDoctorBonkText,
                y: bonkY - 26,
                scaleX: 1.18,
                scaleY: 1.18,
                alpha: 0,
                duration: 680,
                ease: 'Quad.easeOut',
                onComplete: () => {
                  this.fakeDoctorBonkText?.destroy();
                  this.fakeDoctorBonkText = null;
                },
              });
            } else {
              this.time.delayedCall(600, () => {
                this.fakeDoctorBonkText?.destroy();
                this.fakeDoctorBonkText = null;
              });
            }
            this.handleDamage(trapStep.damageSourceX, {
              knockbackVx: FAKE_DOCTOR_TRAP_RULES.knockbackVx,
              suppressHurtQuip: true,
            });
            if (run.status !== 'playing') return;
          }
        }

        // 1. 坠入非通道深渊：Gym 普通展区瞬间重置，正式与追捕模式均触发凯尔希回收弹窗
        const fellInPit = this.body.y > level.height - 4;
        if (fellInPit) {
          if (gymMode && !chaseMode) {
            audio.playSfx('recall');
            this.resetGymTargets();
            return;
          }
          this.triggerRecall(false);
          return;
        }

        // 1.2 终章「凯尔希大追捕」倒计时与追捕线推进
        if (chaseMode && this.chaseState) {
          this.chaseState = stepChase(this.chaseState, this.body.x, RULES.stepMs);
          if (this.chaseState.caught || this.chaseState.timedOut) {
            this.triggerNarrative('chase_caught');
            this.triggerRecall(false);
            return;
          }
        }

        // 1.5 轻动作战斗：推进源石虫（含高能自爆虫）、可露希尔无人机与可拍回能量弹
        const dtSec = RULES.stepMs / 1000;
        let didPogoThisStep = false;
        let pogoVyThisStep = 0;

        const combatMods = {
          damageBonus: run.hasClawAmp ? 1 : 0,
          rangeMultiplier: run.hasClawReach ? COMBAT_RULES.extendedRangeMultiplier : 1,
        };
        if (this.enemies.length > 0) {
          const prevFuses = this.enemies.map((e) => e.fuseFrames);
          const prevBlasts = this.enemies.map((e) => e.blastFrames);
          this.enemies = this.enemies.map((enemy) => stepPatrolEnemy(enemy, rect, dtSec, gymMode));
          this.enemies.forEach((enemy, idx) => {
            if (prevFuses[idx] === 0 && enemy.fuseFrames > 0) {
              audio.playSfx('bombFuse');
              this.triggerNarrative('bomb_slug_prank');
            }
            if (prevBlasts[idx] === 0 && enemy.blastFrames > 0) {
              audio.playSfx('bombExplode');
            }
          });
          const slashRes = resolveSlashOnEnemies(this.combat, rect, this.enemies, combatMods);
          this.combat = slashRes.state;
          this.enemies = slashRes.enemies;
          if (slashRes.hitCount > 0) {
            audio.playSfx(slashRes.defeatedCount > 0 ? 'enemyDefeat' : 'enemyHit');
            this.visuals.spawnSlashHitFx(centerX + this.movement.facing * 18, centerY, this.combat.dir, {
              amp: run.hasClawAmp,
              reach: run.hasClawReach,
              defeated: slashRes.defeatedCount > 0,
            });
          }
          if (slashRes.pogoTriggered) {
            didPogoThisStep = true;
            pogoVyThisStep = slashRes.pogoVy;
          }
        }

        if (this.drones.length > 0 || this.orbs.length > 0) {
          const droneStep = stepClosureDrones(this.drones, rect, dtSec, gymMode, this.orbSeq);
          this.drones = droneStep.drones;
          this.orbSeq = droneStep.nextOrbSeq;
          if (droneStep.startedChargeCount > 0) audio.playSfx('droneCharge');
          if (droneStep.firedCount > 0) audio.playSfx('droneShoot');
          if (droneStep.spawnedOrbs.length > 0) {
            this.orbs = [...this.orbs, ...droneStep.spawnedOrbs];
          }
          this.orbs = stepProjectiles(this.orbs, dtSec, level.width, level.height);

          const droneSlash = resolveSlashOnDronesAndOrbs(this.combat, rect, this.drones, this.orbs, combatMods);
          this.combat = droneSlash.state;
          this.drones = droneSlash.drones;
          this.orbs = droneSlash.orbs;
          if (droneSlash.deflectedOrbCount > 0) {
            audio.playSfx('deflect');
            this.triggerNarrative('drone_deflect_prank');
            this.visuals.spawnSlashHitFx(centerX + this.movement.facing * 18, centerY, this.combat.dir, {
              amp: run.hasClawAmp,
              deflect: true,
            });
          } else if (droneSlash.hitDroneCount > 0) {
            audio.playSfx(droneSlash.defeatedDroneCount > 0 ? 'enemyDefeat' : 'enemyHit');
            this.visuals.spawnSlashHitFx(centerX + this.movement.facing * 18, centerY, this.combat.dir, {
              amp: run.hasClawAmp,
              reach: run.hasClawReach,
              defeated: droneSlash.defeatedDroneCount > 0,
            });
          }
          if (droneSlash.pogoTriggered) {
            didPogoThisStep = true;
            pogoVyThisStep = droneSlash.pogoVy;
          }

          const orbImpact = resolvePlayerOrbsOnTargets(this.orbs, this.drones, this.enemies);
          this.orbs = orbImpact.orbs;
          this.drones = orbImpact.drones;
          this.enemies = orbImpact.enemies;
          if (orbImpact.hitCount > 0) {
            audio.playSfx(orbImpact.defeatedCount > 0 ? 'enemyDefeat' : 'enemyHit');
            this.visuals.spawnHitFx(centerX, centerY - 24, true);
          }
        }

        if (this.mimics.length > 0) {
          const mimicSlash = resolveSlashOnMimics(this.combat, rect, this.mimics, combatMods);
          this.combat = mimicSlash.state;
          this.mimics = mimicSlash.mimics;
          if (mimicSlash.hitCount > 0) {
            if (mimicSlash.exposedFakeCpCount > 0) {
              audio.playSfx('fakeCpRocket');
              this.triggerNarrative('fake_cp_exposed');
            } else if (mimicSlash.caughtSanityCount > 0) {
              audio.playSfx('mimicCatch');
              this.triggerNarrative('runaway_sanity_catch');
            } else {
              audio.playSfx(mimicSlash.defeatedCrateCount > 0 ? 'enemyDefeat' : 'enemyHit');
            }
            this.visuals.spawnSlashHitFx(centerX + this.movement.facing * 18, centerY, this.combat.dir, {
              amp: run.hasClawAmp,
              reach: run.hasClawReach,
              defeated: mimicSlash.defeatedCrateCount > 0 || mimicSlash.caughtSanityCount > 0,
            });
          }
          if (mimicSlash.rewardLmd > 0) {
            run = addLmd(run, mimicSlash.rewardLmd);
            audio.playSfx('lmd');
          }
          if (mimicSlash.grantedHealOrShield) {
            run = healOrShield(run).run;
          }
          if (mimicSlash.pogoTriggered) {
            didPogoThisStep = true;
            pogoVyThisStep = mimicSlash.pogoVy;
          }

          const mimicStep = stepMimics(this.mimics, rect, decision.dashing, dtSec, gymMode);
          this.mimics = mimicStep.mimics;
          if (mimicStep.events.wokeCrateIds.length > 0) {
            audio.playSfx('mimicWake');
            this.triggerNarrative('mimic_crate_wake');
          }
          if (mimicStep.events.fledSanityIds.length > 0) {
            audio.playSfx('mimicFlee');
            this.triggerNarrative('runaway_sanity_flee');
          }
          if (mimicStep.events.caughtSanityIds.length > 0) {
            audio.playSfx('mimicCatch');
            this.triggerNarrative('runaway_sanity_catch');
          }
          if (mimicStep.events.fakeCpTrappedIds.length > 0) {
            audio.playSfx('fakeCpRocket');
            this.triggerNarrative('fake_cp_trapped');
          }
          if (mimicStep.events.rewardLmd > 0) {
            run = addLmd(run, mimicStep.events.rewardLmd);
          }
          if (mimicStep.events.grantedHealOrShield) {
            run = healOrShield(run).run;
          }
          if (mimicStep.events.damageSourceX !== null && !didPogoThisStep) {
            this.handleDamage(mimicStep.events.damageSourceX);
            if (run.status !== 'playing') return;
          }
        }

        if (this.prtsBoss && this.prtsBoss.mode !== 'dormant' && this.prtsBoss.mode !== 'defeated') {
          const prevBossMode = this.prtsBoss.mode;
          if (this.prtsBossShotSfxCooldownMs > 0) {
            this.prtsBossShotSfxCooldownMs = Math.max(0, this.prtsBossShotSfxCooldownMs - RULES.stepMs);
          }
          const bossSlash = resolveSlashOnPrtsBoss(this.combat, rect, this.prtsBoss, combatMods);
          this.combat = bossSlash.state;
          this.prtsBoss = bossSlash.boss;
          if (bossSlash.deflectedCount > 0) {
            audio.playSfx('deflect');
            this.visuals.spawnSlashHitFx(centerX + this.movement.facing * 20, centerY - 6, this.combat.dir, {
              amp: run.hasClawAmp,
              deflect: true,
            });
          }
          if (bossSlash.hitBoss) {
            audio.playSfx('enemyHit');
            this.visuals.spawnSlashHitFx(this.prtsBoss.x, this.prtsBoss.y + 8, this.combat.dir, {
              amp: run.hasClawAmp,
              reach: run.hasClawReach,
            });
          }
          if (bossSlash.pogoTriggered) {
            didPogoThisStep = true;
            pogoVyThisStep = bossSlash.pogoVy;
          }
          if (bossSlash.enteredPhase) {
            audio.playSfx('bossPhase');
            if (!reducedMotion) {
              this.cameras.main.flash(220, 217, 56, 72, true);
              this.cameras.main.shake(220, 0.009);
            }
            this.triggerNarrative(bossSlash.enteredPhase === 2 ? 'prts_boss_phase2' : 'prts_boss_phase3');
          }

          const bossStep = stepPrtsBoss(
            this.prtsBoss,
            rect,
            dtSec,
            didPogoThisStep || isDashInvulnerable(this.movement, run.metThorns),
          );
          this.prtsBoss = bossStep.boss;

          if (bossStep.events.counterHitBoss) {
            audio.playSfx('enemyHit');
            this.visuals.spawnHitFx(this.prtsBoss.x, this.prtsBoss.y, true);
            if (!reducedMotion) this.cameras.main.shake(100, 0.006);
          }
          if (bossStep.events.justEnteredPhase) {
            audio.playSfx('bossPhase');
            if (!reducedMotion) {
              this.cameras.main.flash(220, 217, 56, 72, true);
              this.cameras.main.shake(220, 0.009);
            }
            this.triggerNarrative(bossStep.events.justEnteredPhase === 2 ? 'prts_boss_phase2' : 'prts_boss_phase3');
          }
          if (prevBossMode !== 'shattering' && this.prtsBoss.mode === 'shattering') {
            audio.playSfx('bossDefeat');
            audio.setBgmOverride(null, 950);
            if (!reducedMotion) {
              this.cameras.main.flash(320, 255, 240, 245, true);
              this.cameras.main.shake(380, 0.012);
            }
            this.visuals.spawnHitFx(this.prtsBoss.x, this.prtsBoss.y, false);
          }
          if (bossStep.events.firedShot && this.prtsBossShotSfxCooldownMs <= 0) {
            audio.playSfx('bossShot');
            this.prtsBossShotSfxCooldownMs = 95;
          }
          if (bossStep.events.laserWarned) audio.playSfx('bossLaserWarn');
          if (bossStep.events.laserFired) {
            audio.playSfx('bossLaserFire');
            if (!reducedMotion) this.cameras.main.shake(110, 0.006);
          }
          if (bossStep.events.mineExploded) audio.playSfx('bombExplode');
          if (bossStep.events.collectedDropKinds.length > 0) {
            for (const kind of bossStep.events.collectedDropKinds) {
              if (kind === 'sanity') run = healOrShield(run).run;
              else run = grantShield(run);
            }
            audio.playSfx('pickup');
            this.visuals.spawnHitFx(centerX, centerY, true);
            this.emitSnapshot(true);
          }
          if (bossStep.events.justDefeated) {
            run = markPrtsBossDefeated(run);
            this.cameras.main.setBounds(0, 0, level.width, level.height);
            this.triggerNarrative('prts_boss_defeat');
            prtsBossRewardModalAt = Date.now();
            this.emitSnapshot(true);
          }
          if (bossStep.events.damageSourceX !== null && !didPogoThisStep) {
            this.handleDamage(bossStep.events.damageSourceX);
            if (run.status !== 'playing') return;
          }
        }

        if (didPogoThisStep) {
          audio.playSfx('pogoBounce');
          this.movement.airJumpUsed = false;
          this.movement.airDashUsed = false;
          this.movement.dashTimer = 0;
          this.movement.climbing = false;
          this.movement.hold = RULES.holdFrames;
          this.movement.cut = true;
          this.body.setAllowGravity(true);
          this.body.setVelocityY(pogoVyThisStep);
        } else {
          // 敌方接触 / 自爆冲击波 / 敌方能量弹受伤结算
          const blastIdx = this.enemies.findIndex((enemy) => isPlayerInBlast(enemy, rect));
          if (blastIdx >= 0) {
            const blastX = this.enemies[blastIdx].blastX;
            this.enemies = this.enemies.map((e, i) => (i === blastIdx ? markBlastHitPlayer(e) : e));
            this.handleDamage(blastX);
            if (run.status !== 'playing') return;
          }
          const hitEnemy = this.enemies.find(
            (enemy) => enemy.alive && enemy.hitstunFrames === 0 && overlaps(rect, {
              x: enemy.x + 2,
              y: enemy.y + 2,
              width: enemy.width - 4,
              height: enemy.height - 2,
            }),
          );
          if (hitEnemy) {
            this.handleDamage(hitEnemy.x + hitEnemy.width / 2);
            if (run.status !== 'playing') return;
          }
          const hitDrone = this.drones.find(
            (drone) => drone.alive && drone.hitstunFrames === 0 && overlaps(rect, {
              x: drone.x + 2,
              y: drone.y + 2,
              width: drone.width - 4,
              height: drone.height - 4,
            }),
          );
          if (hitDrone) {
            this.handleDamage(hitDrone.x + hitDrone.width / 2);
            if (run.status !== 'playing') return;
          }
          const hitOrbIdx = isDashInvulnerable(this.movement, run.metThorns)
            ? -1
            : this.orbs.findIndex(
              (orb) => orb.owner === 'enemy' && overlaps(rect, {
                x: orb.x - orb.radius,
                y: orb.y - orb.radius,
                width: orb.radius * 2,
                height: orb.radius * 2,
              }),
            );
          if (hitOrbIdx >= 0) {
            const orbX = this.orbs[hitOrbIdx].x;
            this.orbs = this.orbs.filter((_, idx) => idx !== hitOrbIdx);
            this.handleDamage(orbX);
            if (run.status !== 'playing') return;
          }
        }

        // 1.6 猫里奥 & I Wanna 整活陷阱步进与触发
        if (
          this.pranks.dropFloors.length > 0
          || this.pranks.killerProps.length > 0
          || this.pranks.popupSpikes.length > 0
          || this.pranks.flyingSpikes.length > 0
        ) {
          const prankRes = stepPrankWorld(this.pranks, rect, dtSec, level.width, level.height);
          this.pranks = prankRes.state;
          if (prankRes.events.droppedFloorIds.length > 0) audio.playSfx('decoyBreak');
          if (prankRes.events.revealedPropIds.length > 0) {
            audio.playSfx('killerPropSnap');
            this.triggerNarrative('killer_prop_prank');
          }
          if (prankRes.events.extendedPopupIds.length > 0) {
            audio.playSfx('popupSpike');
            this.triggerNarrative('popup_spike_prank');
          }
          if (prankRes.events.launchedFlyingIds.length > 0) {
            audio.playSfx('flyingSpike');
            this.triggerNarrative('flying_spike_prank');
          }
          if (prankRes.events.damageSourceX !== null) {
            this.handleDamage(prankRes.events.damageSourceX);
            if (run.status !== 'playing') return;
          }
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

        // 3. 真终点营救博士：首次救到博士切入「凯尔希大追捕逃脱通道」，逃出通道后正式通关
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
        if (reachedGoal && !chaseMode && !gymMode) {
          this.startChaseFinale();
          return;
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
          attackDir: this.slashVisualFrames > 0 ? this.slashVisualDir : null,
        });

        if (next.status !== run.status) {
          input.clear();
          run = next;
          if (next.status === 'complete') {
            if (!gymMode) {
              clearM3Save();
              options?.onHasSaveChange?.(false);
            }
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
          chaseMode = false;
          run = gymMode
            ? {
              ...createRun(TOTAL_ORIGINITE_COUNT),
              hasDoubleJump: true,
              hasDash: true,
              shield: 1,
              sectionTitle: GYM_WAREHOUSE.room.title,
              currentRoomId: GYM_WAREHOUSE.room.id,
            }
            : createRun(TOTAL_ORIGINITE_COUNT);
          storyFeed = createStoryFeed();
          prtsScareAt = undefined;
          prtsBossRewardModalAt = undefined;
          quickRespawnAt = undefined;
          lastAbilityUnlock = undefined;
          audio.setBgmOverride(null, 300);
          collectedSanity.clear();
          collectedShield.clear();
          activatedCheckpoints.clear();
          unlockedCheckpointRooms.clear();
          scarredPranksByRoom.clear();
          const initial = gymMode
            ? { roomId: GYM_WAREHOUSE.room.id, x: GYM_ZONES[0].x, y: GYM_ZONES[0].y }
            : getInitialSpawn();
          if (!gymMode) this.triggerNarrative('start');
          this.scene.restart({ roomId: initial.roomId, spawnX: initial.x, spawnY: initial.y, facing: 1, chase: false });
          return;
        }

        run = retryRun(run);
        collectedSanity.clear();
        collectedShield.clear();
        if (chaseMode) {
          this.scene.restart({ ...this.roomEntrySpawn, chase: true });
          return;
        }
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
          if (this.quickRespawnTimerMs > 0) {
            this.quickRespawnTimerMs = Math.max(0, this.quickRespawnTimerMs - clampedDelta);
            if (this.quickRespawnTimerMs === 0) {
              run = { ...run, status: 'playing', hp: run.maxHp };
              this.scene.restart({ ...this.roomEntrySpawn, chase: chaseMode });
              return;
            }
          } else if (this.unlockFreezeTimerMs > 0) {
            this.unlockFreezeTimerMs = Math.max(0, this.unlockFreezeTimerMs - clampedDelta);
            this.loop.reset();
          } else {
            this.loop.advance(delta);
          }
        }
        this.visuals.updatePlayer(this.body.x, this.body.y, this.animState.anim, this.animState.facing, {
          invuln: this.invulnTimerMs > 0,
          dashing: this.movement.dashTimer > 0,
          dashInvuln: isDashInvulnerable(this.movement, run.metThorns),
          climbing: this.movement.climbing,
          shield: run.shield,
          timeMs: elapsedMs,
          attackSeq: this.slashAttackSeq,
          attackTimeScale: run.hasClawHaste ? 1.45 : 1,
        });
        this.drawCombatVisuals();
        this.visuals.updateCameraEffects(this.cameras.main, time, clampedDelta, this.isWindActive());
        this.emitSnapshot(false);
      }
    }

    try {
      const TitleScene = createTitleScene(host, reducedMotion, {
        onAction: (action) => options?.onTitleAction?.(action),
        hasSave: () => !gymMode && hasCheckpointSave(loadM3Save()),
        isModalOpen: () => titleModalOpen,
        preloadExtra: queueGameplayAssets,
        onLoadProgress: (progress) => options?.onLoadProgress?.(progress),
        onReady: () => {
          host.querySelector('canvas')?.setAttribute('aria-hidden', 'true');
          options?.onHasSaveChange?.(!gymMode && hasCheckpointSave(loadM3Save()));
          if (!resolved && !disposed) {
            resolved = true;
            resolve(buildSceneApi());
          }
        },
      });
      const HudScene = createHudScene(host, hud, reducedMotion);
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
        scene: showTitle ? [TitleScene, RhodesWorldScene, HudScene] : [RhodesWorldScene, HudScene],
      });
    } catch (error) {
      reject(error);
    }
  });
}
