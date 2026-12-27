import Phaser from 'phaser';
import bgCargoUrl from '../../../assets/m3/bg-rhodes-cargo.png';
import bgCommandUrl from '../../../assets/m3/bg-rhodes-command.png';
import bgSunFarUrl from '../../../assets/m3/bg-rhodes-sun-far.png';
import titleDoctorUrl from '../../../assets/m3/title-doctor.png';
import titleElysiumUrl from '../../../assets/m3/title-elysium.png';
import titleM3CatUrl from '../../../assets/m3/title-m3-cat.png';
import { RULES } from '../core/rules';
import { BG_CARGO_KEY, BG_COMMAND_KEY, BG_SUN_FAR_KEY } from './drawScene';
import { THEME } from './theme';

export const TITLE_DOCTOR_KEY = 'm3-title-doctor';
export const TITLE_ELYSIUM_KEY = 'm3-title-elysium';
export const TITLE_M3_CAT_KEY = 'm3-title-m3-cat';

export type TitleButtonId = 'continue' | 'start' | 'settings' | 'back';

export type TitleButtonBox = Readonly<{
  id: TitleButtonId;
  x: number;
  y: number;
  width: number;
  height: number;
  label: string;
}>;

// 标题页按钮在 768×432 逻辑画布内的固定布局，有存档时在顶部显示「继续游戏」
export function getTitleButtons(hasSave: boolean): readonly TitleButtonBox[] {
  if (hasSave) {
    return [
      { id: 'continue', x: 526, y: 204, width: 196, height: 42, label: '继续游戏' },
      { id: 'start', x: 526, y: 256, width: 196, height: 40, label: '开始游戏' },
      { id: 'settings', x: 526, y: 306, width: 196, height: 38, label: '设置' },
      { id: 'back', x: 526, y: 354, width: 196, height: 38, label: '返回' },
    ];
  }
  return [
    { id: 'start', x: 526, y: 212, width: 196, height: 48, label: '开始游戏' },
    { id: 'settings', x: 526, y: 274, width: 196, height: 42, label: '设置' },
    { id: 'back', x: 526, y: 330, width: 196, height: 42, label: '返回' },
  ];
}

export type TitleSceneHooks = Readonly<{
  onAction: (action: TitleButtonId) => void;
  hasSave: () => boolean;
  isModalOpen: () => boolean;
  onReady: () => void;
  preloadExtra?: (scene: Phaser.Scene) => void;
  onLoadProgress?: (progress: number) => void;
}>;

function drawHazardStripe(
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  width: number,
  height: number,
  stripeW: number,
) {
  g.fillStyle(0x141a21, 1).fillRect(x, y, width, height);
  g.fillStyle(THEME.yellow, 1);
  for (let sx = -height; sx < width + height; sx += stripeW * 2) {
    g.beginPath();
    g.moveTo(x + sx, y + height);
    g.lineTo(x + sx + stripeW, y + height);
    g.lineTo(x + sx + stripeW + height, y);
    g.lineTo(x + sx + height, y);
    g.closePath();
    g.fillPath();
  }
}

function drawCraneHook(
  g: Phaser.GameObjects.Graphics,
  cx: number,
  topY: number,
  bodyColor: number,
  ropeColor: number,
  strapEndY: number,
  spreadX: number,
) {
  // 钢索虚线
  g.fillStyle(0x1e293b, 1).fillRect(cx - 2, topY, 4, 24);
  g.fillStyle(0x94a3b8, 1);
  for (let sy = topY; sy < topY + 24; sy += 6) {
    g.fillRect(cx - 1, sy, 2, 3);
  }
  // 滑轮块
  const by = topY + 22;
  g.fillStyle(0x0b1016, 1).fillRect(cx - 13, by, 26, 22);
  g.fillStyle(bodyColor, 1).fillRect(cx - 11, by + 2, 22, 18);
  g.fillStyle(0xffffff, 0.25).fillRect(cx - 11, by + 2, 22, 3);
  g.fillStyle(0x0b1016, 1).fillRect(cx - 4, by + 7, 8, 8);
  g.fillStyle(0x475569, 1).fillRect(cx - 2, by + 9, 4, 4);
  // 金属吊钩
  g.lineStyle(4, 0x0b1016, 1);
  g.beginPath();
  g.moveTo(cx, by + 22);
  g.lineTo(cx, by + 32);
  g.lineTo(cx + 5, by + 36);
  g.lineTo(cx + 1, by + 42);
  g.lineTo(cx - 6, by + 40);
  g.strokePath();
  g.lineStyle(2, 0x94a3b8, 1);
  g.beginPath();
  g.moveTo(cx, by + 22);
  g.lineTo(cx, by + 32);
  g.lineTo(cx + 5, by + 36);
  g.lineTo(cx + 1, by + 42);
  g.lineTo(cx - 6, by + 40);
  g.strokePath();
  // 绑定脚踝的绳索
  g.lineStyle(3, 0x0b1016, 1);
  g.beginPath();
  g.moveTo(cx, by + 41);
  g.lineTo(cx - spreadX, strapEndY);
  g.moveTo(cx, by + 41);
  g.lineTo(cx + spreadX, strapEndY);
  g.strokePath();
  g.lineStyle(2, ropeColor, 1);
  g.beginPath();
  g.moveTo(cx, by + 41);
  g.lineTo(cx - spreadX, strapEndY);
  g.moveTo(cx, by + 41);
  g.lineTo(cx + spreadX, strapEndY);
  g.strokePath();
}

function drawPolaroid(
  scene: Phaser.Scene,
  x: number,
  y: number,
  w: number,
  h: number,
  angleDeg: number,
  bgKey: string,
  tapeOffsets: readonly { x: number; y: number; w: number; h: number; angle: number }[],
) {
  const container = scene.add.container(x, y);
  container.setAngle(angleDeg);

  // 投影
  const g = scene.add.graphics();
  g.fillStyle(0x05090d, 0.58).fillRect(-w / 2 + 6, -h / 2 + 8, w, h);
  // 拍立得纸框
  g.fillStyle(0xe8e5db, 1).fillRect(-w / 2, -h / 2, w, h);
  g.lineStyle(2, 0x0b1016, 1).strokeRect(-w / 2, -h / 2, w, h);
  // 内部暗底照片槽
  const pw = w - 18;
  const ph = h - 34;
  const px = -pw / 2;
  const py = -h / 2 + 9;
  g.fillStyle(0x16202c, 1).fillRect(px, py, pw, ph);
  container.add(g);

  if (scene.textures.exists(bgKey)) {
    const img = scene.add.image(0, py + ph / 2, bgKey);
    const scale = Math.max(pw / img.width, ph / img.height);
    img.setScale(scale).setTint(0x6d7d8c).setAlpha(0.72);
    const maskG = scene.make.graphics({ x: 0, y: 0 });
    const rad = Phaser.Math.DegToRad(angleDeg);
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const corners = [
      { lx: px, ly: py },
      { lx: px + pw, ly: py },
      { lx: px + pw, ly: py + ph },
      { lx: px, ly: py + ph },
    ].map(({ lx, ly }) => ({ x: x + lx * cos - ly * sin, y: y + lx * sin + ly * cos }));
    maskG.fillStyle(0xffffff).beginPath();
    maskG.moveTo(corners[0].x, corners[0].y);
    corners.slice(1).forEach((c) => maskG.lineTo(c.x, c.y));
    maskG.closePath().fillPath();
    img.setMask(maskG.createGeometryMask());
    container.add(img);
  }

  // 半透明胶带
  for (const tape of tapeOffsets) {
    const tg = scene.add.rectangle(tape.x, tape.y, tape.w, tape.h, 0xf3f0e4, 0.56)
      .setAngle(tape.angle)
      .setStrokeStyle(1, 0x0b1016, 0.28);
    container.add(tg);
  }
  return container;
}

export function createTitleScene(
  host: HTMLDivElement,
  reducedMotion: boolean,
  hooks: TitleSceneHooks,
) {
  return class M3TitleScene extends Phaser.Scene {
    private docGroup?: Phaser.GameObjects.Container;
    private elyGroup?: Phaser.GameObjects.Container;
    private catSprite?: Phaser.GameObjects.Image;
    private buttonGraphics = new Map<TitleButtonId, Phaser.GameObjects.Graphics>();
    private buttonLabels = new Map<TitleButtonId, Phaser.GameObjects.Text>();
    private buttonArrows = new Map<TitleButtonId, Phaser.GameObjects.Text>();
    private activeButtons: readonly TitleButtonBox[] = [];
    private hoveredId: TitleButtonId | null = null;
    private pressedId: TitleButtonId | null = null;
    private t = 0;

    constructor() {
      super({ key: 'M3TitleScene' });
    }

    preload() {
      if (hooks.onLoadProgress) {
        const handleProgress = (value: number) => {
          hooks.onLoadProgress?.(Math.max(0, Math.min(1, value)));
        };
        this.load.on('progress', handleProgress);
        this.load.once('complete', () => {
          this.load.off('progress', handleProgress);
          hooks.onLoadProgress?.(1);
        });
      }
      if (!this.textures.exists(BG_COMMAND_KEY)) this.load.image(BG_COMMAND_KEY, bgCommandUrl);
      if (!this.textures.exists(BG_CARGO_KEY)) this.load.image(BG_CARGO_KEY, bgCargoUrl);
      if (!this.textures.exists(BG_SUN_FAR_KEY)) this.load.image(BG_SUN_FAR_KEY, bgSunFarUrl);
      if (!this.textures.exists(TITLE_DOCTOR_KEY)) this.load.image(TITLE_DOCTOR_KEY, titleDoctorUrl);
      if (!this.textures.exists(TITLE_ELYSIUM_KEY)) this.load.image(TITLE_ELYSIUM_KEY, titleElysiumUrl);
      if (!this.textures.exists(TITLE_M3_CAT_KEY)) this.load.image(TITLE_M3_CAT_KEY, titleM3CatUrl);
      hooks.preloadExtra?.(this);
    }

    create() {
      this.t = 0;
      this.hoveredId = null;
      this.pressedId = null;

      // 1. 罗德岛舰桥半像素背景 + 冷工业压暗与扫描线
      if (this.textures.exists(BG_COMMAND_KEY)) {
        const bg = this.add.image(RULES.width / 2, RULES.height / 2, BG_COMMAND_KEY);
        const scale = Math.max(RULES.width / bg.width, RULES.height / bg.height);
        bg.setScale(scale).setTint(0x56687a);
      } else {
        this.add.rectangle(RULES.width / 2, RULES.height / 2, RULES.width, RULES.height, THEME.background);
      }

      const shade = this.add.graphics();
      shade.fillStyle(0x0b1016, 0.48).fillRect(0, 0, RULES.width, RULES.height);
      shade.fillStyle(0x0b1016, 0.36).fillRect(468, 0, 300, RULES.height);
      // 柔和色偏氛围块
      shade.fillStyle(THEME.hazard, 0.09).fillCircle(120, 96, 170);
      shade.fillStyle(THEME.green, 0.08).fillCircle(616, 98, 165);
      shade.fillStyle(THEME.cyan, 0.07).fillCircle(320, 370, 180);
      // 工业扫描线
      shade.fillStyle(0xffffff, 0.025);
      for (let sy = 0; sy < RULES.height; sy += 4) {
        shade.fillRect(0, sy, RULES.width, 1);
      }

      // 2. 左右两张倾斜拍立得战术相框
      drawPolaroid(this, 134, 212, 168, 286, -4.5, BG_SUN_FAR_KEY, [
        { x: 56, y: -140, w: 56, h: 16, angle: 24 },
        { x: -64, y: 126, w: 46, h: 14, angle: -18 },
      ]);
      drawPolaroid(this, 344, 214, 186, 284, 3, BG_CARGO_KEY, [
        { x: 66, y: -138, w: 58, h: 16, angle: 32 },
      ]);

      // 3. 倒挂半像素博士（带微幅摆动锚点在脚踝吊钩）
      this.docGroup = this.add.container(132, 86);
      const docHook = this.add.graphics();
      drawCraneHook(docHook, 0, -86, 0xeab308, 0xfacc15, 16, 14);
      this.docGroup.add(docHook);
      if (this.textures.exists(TITLE_DOCTOR_KEY)) {
        const docSpr = this.add.image(0, 12, TITLE_DOCTOR_KEY)
          .setOrigin(0.5, 0)
          .setAngle(180);
        // origin(0.5, 0) + 180° 会朝上展开，改为 origin(0.5, 1) 从脚踝向下倒挂
        docSpr.setOrigin(0.5, 1).setPosition(2, 10);
        this.docGroup.add(docSpr);
      }
      this.docGroup.setAngle(-3);

      // 4. 倒挂半像素极境
      this.elyGroup = this.add.container(350, 82);
      const elyHook = this.add.graphics();
      drawCraneHook(elyHook, 0, -82, 0x0ea5e9, 0x38bdf8, 18, 16);
      this.elyGroup.add(elyHook);
      if (this.textures.exists(TITLE_ELYSIUM_KEY)) {
        const elySpr = this.add.image(-20, 8, TITLE_ELYSIUM_KEY)
          .setOrigin(0.5, 1)
          .setAngle(180);
        this.elyGroup.add(elySpr);
      }
      this.elyGroup.setAngle(2);

      // 5. 红色 SOS 印章（斜盖在博士拍立得左上角）
      const sos = this.add.container(64, 108).setAngle(-14);
      const sosG = this.add.graphics();
      sosG.fillStyle(0x0b1016, 0.56).fillRect(-38, -19, 76, 38);
      sosG.lineStyle(3, THEME.hazard, 1).strokeRect(-38, -19, 76, 38);
      sosG.lineStyle(1, THEME.hazardGlow, 0.65).strokeRect(-33, -14, 66, 28);
      sos.add(sosG);
      sos.add(this.add.text(0, 0, 'SOS', {
        fontFamily: 'Bender, sans-serif',
        fontSize: '24px',
        fontStyle: 'bold',
        color: '#f87171',
      }).setOrigin(0.5));

      // 6. 博士与极境的漫画气泡
      const db = this.add.graphics();
      db.fillStyle(0x0b1016, 0.55).fillRoundedRect(32, 356, 114, 34, 14);
      db.fillStyle(0xffffff, 1).fillRoundedRect(29, 353, 114, 34, 14);
      db.lineStyle(3, 0x0b1016, 1).strokeRoundedRect(29, 353, 114, 34, 14);
      // 气泡小尖角指向博士
      db.fillStyle(0xffffff, 1).fillTriangle(94, 353, 108, 353, 102, 341);
      db.lineStyle(3, 0x0b1016, 1).beginPath();
      db.moveTo(94, 353);
      db.lineTo(102, 341);
      db.lineTo(108, 353);
      db.strokePath();
      this.add.text(86, 370, '……先救我。', {
        fontFamily: 'Bender, SourceHan, sans-serif',
        fontSize: '14px',
        fontStyle: 'bold',
        color: '#0d131a',
      }).setOrigin(0.5);

      const eb = this.add.graphics();
      const burstPts = [
        { x: 406, y: 122 }, { x: 416, y: 108 }, { x: 428, y: 120 }, { x: 446, y: 112 },
        { x: 444, y: 126 }, { x: 468, y: 126 }, { x: 454, y: 138 }, { x: 472, y: 150 },
        { x: 450, y: 154 }, { x: 456, y: 168 }, { x: 434, y: 160 }, { x: 422, y: 172 },
        { x: 410, y: 160 }, { x: 392, y: 168 }, { x: 392, y: 152 }, { x: 374, y: 146 },
        { x: 390, y: 134 }, { x: 382, y: 118 },
      ];
      eb.fillStyle(0x0b1016, 0.5).beginPath();
      burstPts.forEach((p, idx) => (idx === 0 ? eb.moveTo(p.x + 3, p.y + 3) : eb.lineTo(p.x + 3, p.y + 3)));
      eb.closePath().fillPath();
      eb.fillStyle(0xffffff, 1).beginPath();
      burstPts.forEach((p, idx) => (idx === 0 ? eb.moveTo(p.x, p.y) : eb.lineTo(p.x, p.y)));
      eb.closePath().fillPath();
      eb.lineStyle(3, 0x0b1016, 1).strokePath();
      this.add.text(422, 140, '先救帅哥！', {
        fontFamily: 'Bender, SourceHan, sans-serif',
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#0d131a',
      }).setOrigin(0.5);

      // 7. 《123罗德岛！？》黑色小猫 M3 从画面底边探头
      if (this.textures.exists(TITLE_M3_CAT_KEY)) {
        const catGlow = this.add.graphics();
        catGlow.fillStyle(THEME.green, 0.22).fillCircle(244, 412, 48);
        // 用一圈淡白描边模拟贴纸质感，防止黑毛融入暗背景
        const outlineOffsets = [[-2, 0], [2, 0], [0, -2], [0, 2]];
        const catGroup = this.add.container(244, 434);
        for (const [ox, oy] of outlineOffsets) {
          catGroup.add(this.add.image(ox, oy, TITLE_M3_CAT_KEY).setOrigin(0.5, 1).setTint(0xedf2f1));
        }
        this.catSprite = this.add.image(0, 0, TITLE_M3_CAT_KEY).setOrigin(0.5, 1);
        catGroup.add(this.catSprite);
        catGroup.setScale(1.12);
        this.data.set('catGroup', catGroup);
      }

      // 8. 右侧主标题 + 「拯救大兵博士」警戒黄丝带
      this.add.text(628, 66, 'M3', {
        fontFamily: 'Bender, sans-serif',
        fontSize: '64px',
        fontStyle: 'bold',
        color: '#4ade80',
        stroke: '#0b1016',
        strokeThickness: 8,
        shadow: { offsetX: 4, offsetY: 4, color: '#05090d', fill: true },
      }).setOrigin(0.5);

      this.add.text(624, 126, '营救博士', {
        fontFamily: 'Bender, SourceHan, sans-serif',
        fontSize: '42px',
        fontStyle: 'bold',
        color: '#f8fafc',
        stroke: '#0b1016',
        strokeThickness: 7,
        shadow: { offsetX: 3, offsetY: 3, color: '#05090d', fill: true },
      }).setOrigin(0.5);

      const ribG = this.add.graphics();
      drawHazardStripe(ribG, 520, 162, 208, 28, 9);
      ribG.fillStyle(0x141a21, 1).fillRect(548, 164, 152, 24);
      ribG.lineStyle(2, THEME.yellow, 1).strokeRect(520, 162, 208, 28);
      this.add.text(624, 176, '拯救大兵博士', {
        fontFamily: 'Bender, SourceHan, sans-serif',
        fontSize: '18px',
        fontStyle: 'bold',
        color: '#ffd802',
      }).setOrigin(0.5);

      // 9. 原生 Phaser 像素风按钮（有存档时置顶显示继续游戏）
      this.buttonGraphics.clear();
      this.buttonLabels.clear();
      this.buttonArrows.clear();
      const hasSave = hooks.hasSave();
      this.activeButtons = getTitleButtons(hasSave);
      for (const btn of this.activeButtons) {
        const isPrimary = hasSave ? btn.id === 'continue' : btn.id === 'start';
        const g = this.add.graphics();
        this.buttonGraphics.set(btn.id, g);
        const text = this.add.text(btn.x + btn.width / 2, btn.y + btn.height / 2, btn.label, {
          fontFamily: 'Bender, SourceHan, sans-serif',
          fontSize: isPrimary ? '20px' : '17px',
          fontStyle: 'bold',
          color: isPrimary ? '#0b1016' : '#edf2f1',
        }).setOrigin(0.5);
        this.buttonLabels.set(btn.id, text);
        const arrow = this.add.text(btn.x + 18, btn.y + btn.height / 2, '▸', {
          fontFamily: 'Bender, sans-serif',
          fontSize: '15px',
          fontStyle: 'bold',
          color: isPrimary ? '#0b1016' : '#4ade80',
        }).setOrigin(0.5).setVisible(false);
        this.buttonArrows.set(btn.id, arrow);

        const zone = this.add.zone(btn.x + btn.width / 2, btn.y + btn.height / 2, btn.width, btn.height)
          .setInteractive({ useHandCursor: true });
        zone.on('pointerover', () => {
          if (hooks.isModalOpen()) return;
          this.hoveredId = btn.id;
          this.paintButtons();
        });
        zone.on('pointerout', () => {
          if (this.hoveredId === btn.id) this.hoveredId = null;
          if (this.pressedId === btn.id) this.pressedId = null;
          this.paintButtons();
        });
        zone.on('pointerdown', () => {
          if (hooks.isModalOpen()) return;
          this.pressedId = btn.id;
          this.paintButtons();
        });
        zone.on('pointerup', () => {
          if (hooks.isModalOpen()) return;
          const wasPressed = this.pressedId === btn.id;
          this.pressedId = null;
          this.paintButtons();
          if (wasPressed) hooks.onAction(btn.id);
        });
      }
      this.paintButtons();

      // 10. 工业外框与角落斜纹警戒条
      const frame = this.add.graphics();
      frame.lineStyle(6, 0x0b1016, 1).strokeRect(3, 3, RULES.width - 6, RULES.height - 6);
      frame.lineStyle(2, 0x3b4d60, 1).strokeRect(6, 6, RULES.width - 12, RULES.height - 12);
      const tlTape = this.add.graphics();
      drawHazardStripe(tlTape, -26, 22, 170, 18, 10);
      tlTape.setRotation(Phaser.Math.DegToRad(-38)).setPosition(-10, 56);
      const brTape = this.add.graphics();
      drawHazardStripe(brTape, 0, 0, 170, 18, 10);
      brTape.setRotation(Phaser.Math.DegToRad(-38)).setPosition(RULES.width - 124, RULES.height + 16);

      this.syncOverlayVars();
      this.scale.on('resize', this.syncOverlayVars, this);
      this.events.once('shutdown', () => {
        this.scale.off('resize', this.syncOverlayVars, this);
      });
      hooks.onReady();
    }

    private paintButtons() {
      const hasSave = hooks.hasSave();
      for (const btn of this.activeButtons) {
        const g = this.buttonGraphics.get(btn.id);
        const text = this.buttonLabels.get(btn.id);
        const arrow = this.buttonArrows.get(btn.id);
        if (!g || !text || !arrow) continue;
        const hovered = this.hoveredId === btn.id;
        const pressed = this.pressedId === btn.id;
        const dy = pressed ? 2 : 0;
        const isPrimary = hasSave ? btn.id === 'continue' : btn.id === 'start';
        const accent = isPrimary
          ? THEME.yellow
          : btn.id === 'start'
            ? THEME.green
            : btn.id === 'settings'
              ? THEME.cyanBright
              : 0x94a3b8;

        g.clear();
        // 像素阴影
        g.fillStyle(0x05090d, 0.72).fillRect(btn.x + 4, btn.y + 4, btn.width, btn.height);
        // 主底板
        const bg = isPrimary
          ? (hovered ? 0xffe44d : THEME.yellow)
          : (hovered ? 0x1f3042 : 0x121d28);
        g.fillStyle(bg, 1).fillRect(btn.x, btn.y + dy, btn.width, btn.height);
        // 边框与顶部高光
        g.lineStyle(2, isPrimary ? 0x0b1016 : accent, hovered ? 1 : 0.78)
          .strokeRect(btn.x, btn.y + dy, btn.width, btn.height);
        g.fillStyle(0xffffff, isPrimary ? 0.35 : 0.14).fillRect(btn.x + 2, btn.y + 2 + dy, btn.width - 4, 3);
        g.fillStyle(0x0b1016, 0.25).fillRect(btn.x + 2, btn.y + btn.height - 4 + dy, btn.width - 4, 2);
        // 左侧色条
        if (!isPrimary) {
          g.fillStyle(accent, 1).fillRect(btn.x + 2, btn.y + 2 + dy, 4, btn.height - 4);
        }

        text.setY(btn.y + btn.height / 2 + dy);
        arrow.setY(btn.y + btn.height / 2 + dy).setVisible(hovered || isPrimary);
      }
    }

    // 把 Phaser Scale.FIT 缩放后的按钮位置写到宿主 CSS 变量，确保透明无障碍按钮严格重合
    private syncOverlayVars() {
      const canvas = this.game.canvas;
      if (!canvas) return;
      const hostRect = host.getBoundingClientRect();
      const canvasRect = canvas.getBoundingClientRect();
      if (canvasRect.width <= 0 || canvasRect.height <= 0) return;
      const sx = canvasRect.width / RULES.width;
      const sy = canvasRect.height / RULES.height;
      const ox = canvasRect.left - hostRect.left;
      const oy = canvasRect.top - hostRect.top;
      for (const btn of this.activeButtons) {
        host.style.setProperty(`--m3-title-${btn.id}-left`, `${(ox + btn.x * sx).toFixed(1)}px`);
        host.style.setProperty(`--m3-title-${btn.id}-top`, `${(oy + btn.y * sy).toFixed(1)}px`);
        host.style.setProperty(`--m3-title-${btn.id}-width`, `${(btn.width * sx).toFixed(1)}px`);
        host.style.setProperty(`--m3-title-${btn.id}-height`, `${(btn.height * sy).toFixed(1)}px`);
      }
    }

    update(_time: number, delta: number) {
      if (reducedMotion || hooks.isModalOpen()) return;
      const dt = Math.min(delta, 50) / 1000;
      this.t += dt;
      if (this.docGroup) this.docGroup.setAngle(-3 + Math.sin(this.t * 1.15) * 1.6);
      if (this.elyGroup) this.elyGroup.setAngle(2 + Math.sin(this.t * 1.45 + 1.2) * 2.1);
      const catGroup = this.data.get('catGroup') as Phaser.GameObjects.Container | undefined;
      if (catGroup) catGroup.setY(434 + Math.round(Math.sin(this.t * 2.6) * 3));
    }
  };
}
