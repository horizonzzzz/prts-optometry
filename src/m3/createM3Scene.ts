import Phaser from 'phaser';
import bgFarUrl from '../../assets/m3/bg-rhodes-far.png';
import bgMidUrl from '../../assets/m3/bg-rhodes-mid.png';
import catSheetUrl from '../../assets/m3/m3-cat-sheet.png';
import npcsSheetUrl from '../../assets/m3/npcs-sheet.png';
import { createCatAnimState, updateCatAnim, type CatAnimState } from './core/animation';
import type { GameInput } from './core/input';
import { createFixedLoop } from './core/loop';
import { createMovement, decideMovement } from './core/movement';
import {
  createRun,
  finishStep,
  markThornsMet,
  retryRun,
  setSectionTitle,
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
  BG_MID_KEY,
  CAT_SHEET_KEY,
  drawScene,
  NPC_SHEET_KEY,
  type SceneVisuals,
} from './render/drawScene';
import { THEME } from './render/theme';
import { DECK_LEVEL, DECK_SECTIONS } from './world/deckLevel';
import { overlaps } from './world/level';

export type M3SceneSnapshot = Readonly<{
  run: Run;
  activeStory?: StoryLine;
}>;

export type M3Scene = { retry(): void; destroy(): void };

const DECOY_COLLAPSE_MS = 260;

type DecoyRuntime = {
  index: number;
  body: Phaser.Physics.Arcade.StaticBody;
  state: 'intact' | 'shaking' | 'broken';
  timerMs: number;
};

function resolveSectionTitle(x: number): string {
  const col = Math.floor(x / RULES.tile);
  const found = DECK_SECTIONS.find((section) => col >= section.startCol && col <= section.endCol);
  return found?.title ?? DECK_SECTIONS[0].title;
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
      private run: Run = createRun();
      private movement = createMovement();
      private animState: CatAnimState = createCatAnimState();
      private storyFeed: StoryFeed = createStoryFeed();
      private elapsedMs = 0;
      private wasGrounded = false;
      private lastEmittedRun?: Run;
      private lastEmittedStoryId?: string;
      private loop = createFixedLoop(() => this.fixedStep());

      preload() {
        if (!this.textures.exists(CAT_SHEET_KEY)) {
          this.load.spritesheet(CAT_SHEET_KEY, catSheetUrl, { frameWidth: 48, frameHeight: 48 });
        }
        if (!this.textures.exists(NPC_SHEET_KEY)) {
          this.load.spritesheet(NPC_SHEET_KEY, npcsSheetUrl, { frameWidth: 64, frameHeight: 64 });
        }
        if (!this.textures.exists(BG_FAR_KEY)) {
          this.load.image(BG_FAR_KEY, bgFarUrl);
        }
        if (!this.textures.exists(BG_MID_KEY)) {
          this.load.image(BG_MID_KEY, bgMidUrl);
        }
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

          // 宽关卡世界边界：上下各留一屏缓冲，左右为地图外墙。
          world.setBounds(0, -RULES.height, level.width, level.height * 3, true, true, false, false);

          const solids = this.physics.add.staticGroup();
          const platforms = this.physics.add.staticGroup();
          const decoysGroup = this.physics.add.staticGroup();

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

          // 宽屏横向卷轴相机跟随，开启整数像素对齐避免像素抖动。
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
            retry: () => this.retry(),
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

      private triggerNarrative(key: StoryTriggerKey) {
        this.storyFeed = triggerStory(this.storyFeed, key, this.elapsedMs);
      }

      private emitSnapshot(force = false) {
        const activeStory = getActiveStoryLine(this.storyFeed, this.elapsedMs);
        if (!force && this.run === this.lastEmittedRun && activeStory?.id === this.lastEmittedStoryId) return;
        this.lastEmittedRun = this.run;
        this.lastEmittedStoryId = activeStory?.id;
        onStatus({ run: this.run, activeStory });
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

      private fixedStep() {
        if (this.run.status !== 'playing') return;
        const level = DECK_LEVEL;
        const prevAirJumpUsed = this.movement.airJumpUsed;
        const groundedBefore = this.body.blocked.down || this.body.touching.down;

        const decision = decideMovement(
          this.movement,
          input.sample(),
          groundedBefore,
          this.body.velocity.y,
          this.run.hasDoubleJump,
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

        this.body.setVelocity(decision.vx, decision.vy);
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

        // 区域名动态更新
        this.run = setSectionTitle(this.run, resolveSectionTitle(this.body.x + this.body.width / 2));

        // 极境互动：靠近触发吐槽，触碰解锁二段跳！
        if (level.elysium) {
          const distToElysium = Math.hypot(rect.x - level.elysium.x, rect.y - level.elysium.y);
          if (distToElysium < 140) {
            this.triggerNarrative('elysium_near');
          }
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

        // 棘刺互动：登上能力门高台碰面触发“至高之术/海胆”吐槽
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

        const goalZone = {
          x: level.goal.x - 10,
          y: level.goal.y - 24,
          width: level.goal.width + 20,
          height: level.goal.height + 30,
        };
        const failed = this.body.y > level.height || level.hazards.some((hazard) => overlaps(rect, hazard));
        const reachedGoal = overlaps(rect, goalZone);
        const next = finishStep(this.run, failed, reachedGoal);

        this.animState = updateCatAnim(this.animState, {
          vx: this.body.velocity.x,
          vy: this.body.velocity.y,
          grounded: groundedAfter,
          justLanded,
          justAirJumped,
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

      private retry() {
        const level = DECK_LEVEL;
        const wasComplete = this.run.status === 'complete';
        this.clearClock();
        this.movement = createMovement();
        this.animState = createCatAnimState();
        this.wasGrounded = false;
        if (wasComplete) {
          this.run = createRun();
          this.storyFeed = createStoryFeed();
          this.triggerNarrative('start');
        } else {
          this.run = setSectionTitle(retryRun(this.run), resolveSectionTitle(level.spawn.x));
        }
        this.body.reset(level.spawn.x, level.spawn.y);
        this.body.setVelocity(0, 0);
        for (const decoy of this.decoyRuntimes) {
          decoy.state = 'intact';
          decoy.timerMs = 0;
          decoy.body.enable = true;
        }
        this.visuals.resetVisuals(this.run.hasDoubleJump);
        this.visuals.updatePlayer(this.body.x, this.body.y, this.animState.anim, this.animState.facing);
        this.emitSnapshot(true);
      }

      update(time: number, delta: number) {
        if (disposed || !this.body) return;
        const clampedDelta = Math.min(Math.max(delta, 0), 50);
        if (!document.hidden && document.hasFocus()) {
          this.elapsedMs += clampedDelta;
          this.loop.advance(delta);
        }
        this.visuals.updatePlayer(this.body.x, this.body.y, this.animState.anim, this.animState.facing);
        this.visuals.updateCameraEffects(this.cameras.main, time, clampedDelta);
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
