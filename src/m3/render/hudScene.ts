import Phaser from 'phaser';
import type { M3SceneSnapshot } from '../createM3Scene';
import { ABILITY_UNLOCKS, type StorySpeaker } from '../core/story';
import { PRTS_BOSS_RULES } from '../core/prtsBoss';
import { NORMAL_ROOM_COUNT } from '../world/worldMap';
import { getMapLayout } from '../ui/mapLayout';
import { ABILITY_DURATION_MS, BOSS_PHASES, hudLayout, MAP_SIZE, TOOL_GAP, TOOL_SIZE } from '../ui/hudModel';
import { ITEM_DEVICE_KEY, ITEM_LMD_KEY, ITEM_ORIGINITE_KEY, ITEM_SANITY_KEY } from './drawScene';
import { THEME } from './theme';
import closure from '../../../assets/m3/portrait-closure.png';
import doctor from '../../../assets/m3/portrait-doctor.png';
import elysium from '../../../assets/m3/portrait-elysium.png';
import kaltsit from '../../../assets/m3/portrait-kaltsit.png';
import mon3tr from '../../../assets/m3/portrait-mon3tr.png';
import priestess from '../../../assets/m3/portrait-priestess.png';
import thorns from '../../../assets/m3/portrait-thorns.png';

export type HudState = { snapshot?: M3SceneSnapshot; paused: boolean; muted: boolean };
const portraits = { closure, doctor, elysium, kaltsit, mon3tr, priestess, thorns };
const accent: Record<StorySpeaker, number> = {
  closure: 0xfb7185, doctor: 0x7dd3fc, elysium: THEME.cyanBright, kaltsit: THEME.green,
  mon3tr: 0xa3e635, priestess: THEME.hazardGlow, thorns: THEME.amber, prts: THEME.yellow,
};
const white = 0xedf2f1;
const ink = THEME.shadow;
const sky = THEME.cyanBright;
const rgb = (color: string) => parseInt(color.slice(1), 16);
const glyphs = {
  back: [8, 24, 56, 127, 56, 24, 8],
  full: [119, 65, 65, 0, 65, 65, 119],
  map: [49, 79, 73, 73, 73, 121, 70],
  audio: [8, 26, 57, 121, 57, 26, 8],
  muted: [8, 24, 53, 114, 53, 24, 8],
  help: [62, 99, 3, 14, 12, 0, 12],
};

type Layer = Phaser.GameObjects.Container;
function rect(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, color: number, alpha = 1) {
  g.fillStyle(color, alpha).fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function panel(layer: Layer, x: number, y: number, w: number, h: number, color: number) {
  const g = layer.scene.add.graphics();
  layer.add(g);
  rect(g, x + 2, y + 2, w, h, ink, .48);
  rect(g, x, y, w, h, ink, .87);
  rect(g, x + 1, y + 1, w - 2, h - 2, THEME.steelDark, .65);
  rect(g, x + 2, y, w - 4, 1, THEME.steelLit);
  rect(g, x, y + 2, 2, h - 4, color);
  rect(g, x + w - 8, y + h - 2, 6, 2, color, .8);
  return g;
}

function label(layer: Layer, x: number, y: number, text: string, size: number, color = white, right = false) {
  const t = layer.scene.add.text(x, y, text, {
    fontFamily: 'Bender, SourceHan, sans-serif', fontStyle: 'bold', fontSize: size + 'px',
    color: '#' + color.toString(16).padStart(6, '0'), padding: { bottom: 2 },
  }).setOrigin(right ? 1 : 0, 0);
  layer.add(t);
  return t;
}

function icon(layer: Layer, x: number, y: number, texture: string, size: number) {
  if (layer.scene.textures.exists(texture)) {
    layer.add(layer.scene.add.image(x, y, texture).setOrigin(0).setDisplaySize(size, size));
  }
}
const DASH_RADIUS = 13;
const DASH_GLYPH = [0, 36, 18, 9, 18, 36, 0];

function drawDashIcon(g: Phaser.GameObjects.Graphics, progress: number, ready: boolean, enhanced: boolean) {
  g.clear();
  const color = ready ? (enhanced ? THEME.yellow : accent.closure) : THEME.edge;
  g.fillStyle(ink, .94).fillCircle(0, 0, DASH_RADIUS);
  g.fillStyle(THEME.steelDark, .9).fillCircle(0, 0, DASH_RADIUS - 2);
  if (!ready) {
    const inner = DASH_RADIUS - 2;
    const height = Math.max(0, Math.min(1, progress)) * inner * 2;
    for (let i = 0; i < Math.ceil(height); i++) {
      const y = inner - 1 - i;
      const half = Math.sqrt(Math.max(0, inner * inner - y * y));
      g.fillStyle(enhanced ? THEME.yellow : accent.closure, .55).fillRect(-half, y, half * 2, 1);
    }
  }
  g.lineStyle(2, color, ready ? 1 : .9).strokeCircle(0, 0, DASH_RADIUS - 1);
  DASH_GLYPH.forEach((row, j) => {
    for (let k = 0; k < 7; k++) {
      if (row & (64 >> k)) rect(g, -7 + k * 2, -7 + j * 2, 2, 2, color, ready ? 1 : .72);
    }
  });
}

function drawDashFlash(g: Phaser.GameObjects.Graphics, t: number, enhanced: boolean) {
  g.clear();
  g.fillStyle(white, (1 - t) * .28).fillCircle(0, 0, DASH_RADIUS - 2);
  g.lineStyle(2, enhanced ? THEME.yellow : accent.closure, 1 - t).strokeCircle(0, 0, DASH_RADIUS + t * 9);
}

function drawTools(layer: Layer, gym: boolean, muted: boolean) {
  const buttons: (keyof typeof glyphs)[] = ['back', 'full'];
  if (!gym) buttons.push('map');
  buttons.push(muted ? 'muted' : 'audio', 'help');
  buttons.forEach((key, i) => {
    const x = i * (TOOL_SIZE + TOOL_GAP);
    const color = key === 'help' ? THEME.yellow : key === 'audio' ? THEME.green
      : key === 'muted' ? THEME.hazardGlow : key === 'map' ? sky : white;
    const g = panel(layer, x, 0, TOOL_SIZE, TOOL_SIZE, color);
    glyphs[key].forEach((row, j) => {
      for (let k = 0; k < 7; k++) {
        if (row & (64 >> k)) rect(g, x + 10 + k * 2, 10 + j * 2, 2, 2, color);
      }
    });
  });
}

function drawMap(layer: Layer, { run }: M3SceneSnapshot) {
  const { width, height } = MAP_SIZE;
  const g = panel(layer, 0, 0, width, height, sky);
  const { rooms, connectors, totalW, totalH } = getMapLayout(run, false);
  const count = rooms.filter(r => r.known && !r.room.secret).length;
  label(layer, 7, 3, run.hasRadar ? 'RADAR  /  M' : 'MAP  /  M', 10, sky);
  label(layer, width - 7, 3, count + '/' + NORMAL_ROOM_COUNT + (run.visitedRooms.includes('prts_core') ? '+1' : ''), 10, white, true);
  const px = (v: number) => 5 + Math.round(v * (width - 10) / totalW);
  const py = (v: number) => 16 + Math.round(v * (height - 20) / totalH);
  for (const c of connectors) {
    rect(g, px(c.x1), py(c.y1), Math.max(1, px(c.x2) - px(c.x1)), Math.max(1, py(c.y2) - py(c.y1)),
      c.secret ? THEME.hazard : c.known ? sky : THEME.amber);
  }
  let current: { x: number; y: number; w: number; h: number } | undefined;
  let signal: { x: number; y: number; w: number; h: number } | undefined;
  for (const b of rooms) {
    const x = px(b.x), y = py(b.y), w = px(b.x + b.w) - x, h = py(b.y + b.h) - y;
    if (b.signal) {
      signal = { x, y, w, h };
      rect(g, x - 1, y - 1, w + 2, h + 2, THEME.hazardGlow, .95);
      rect(g, x, y, w, h, THEME.hazard, 1);
      rect(g, x + 2, y + h / 2 - 1, w - 4, 2, THEME.hazardGlow, .7);
      rect(g, x + w / 2 - 1, y + h / 2 - 1, 2, 2, 0xffd1d6);
      continue;
    }
    rect(g, x, y, w, h, rgb(b.stroke), b.known ? 1 : .65);
    rect(g, x + 1, y + 1, w - 2, h - 2, rgb(b.fill));
    if (!b.known && !b.scanned) rect(g, x + w / 2 - 1, y + h / 2 - 1, 2, 2, THEME.edge);
    if (b.originite) rect(g, x + w - 3, y + 1, 2, 2, THEME.yellow);
    if (b.checkpoint) rect(g, x + 1, y + h - 3, 2, 2, rgb(b.checkpoint));
    if (b.operator) rect(g, x + w - 3, y + h - 3, 2, 2, rgb(b.operator));
    if (b.goal) rect(g, x + 1, y + 1, 3, 2, THEME.yellow);
    if (b.current) current = { x, y, w, h };
  }
  return { current, signal };
}

function drawVitals(layer: Layer, s: M3SceneSnapshot) {
  const { run } = s;
  const color = run.hp <= 1 ? THEME.hazardGlow : THEME.green;
  const g = panel(layer, -218, 0, 218, 47, run.zoneIndex === 2 ? THEME.yellow : sky);
  label(layer, -210, 6, 'R / ' + String(run.recallCount).padStart(2, '0'), 11, THEME.edge);
  const title = label(layer, -7, 4, run.sectionTitle, 13, white, true);
  if (title.width > 163) title.setScale(163 / title.width, 1);
  rect(g, -211, 22, 204, 1, THEME.steelMid);
  icon(layer, -212, 26, ITEM_SANITY_KEY, 16);
  for (let i = 0; i < run.maxHp; i++) {
    rect(g, -193 + i * 10, 30, 8, 8, i < run.hp ? color : THEME.steelMid);
    if (i < run.hp) rect(g, -193 + i * 10, 30, 8, 2, white, .45);
  }
  if (run.shield) {
    icon(layer, -150, 26, ITEM_DEVICE_KEY, 16);
    label(layer, -132, 27, '×' + run.shield, 12, THEME.shieldCyan);
  }
  icon(layer, -107, 26, ITEM_LMD_KEY, 16);
  label(layer, -90, 27, String(run.lmd), 12, 0xbae6fd);
  icon(layer, -53, 26, ITEM_ORIGINITE_KEY, 16);
  label(layer, -35, 27, run.originiteCount + '/' + run.totalOriginite, 12, THEME.yellow);
}

function drawStory(layer: Layer, line: NonNullable<M3SceneSnapshot['activeStory']>) {
  const color = accent[line.speaker];
  const x = line.speaker === 'prts' ? 10 : 54;
  const g = panel(layer, 0, 0, 292, 58, color);
  if (line.speaker !== 'prts') {
    rect(g, 6, 7, 44, 44, color);
    icon(layer, 7, 8, 'hud-' + line.speaker, 42);
  }
  label(layer, x, 4, line.speakerCode + ' // ' + line.speakerName, 11, color);
  for (let i = 0; i < 4; i++) rect(g, 267 + i * 4, 14 - i * 2, 2, 3 + i * 2, color);
  const chars = Array.from(line.text);
  const limit = Math.floor((284 - x) / 13);
  let split = Math.min(chars.length, limit);
  if (chars.length > limit && '，。？！……、；'.includes(chars[split])) split--;
  const body = label(layer, x, 20, chars.slice(0, split).join('') + (chars.length > split ? '\n' + chars.slice(split).join('') : ''), 13);
  if (body.width > 284 - x) body.setScale((284 - x) / body.width, 1);
}

function drawAbility(layer: Layer, id: keyof typeof ABILITY_UNLOCKS) {
  const a = ABILITY_UNLOCKS[id];
  const color = a.accent === 'gold' ? THEME.yellow : accent[a.speaker];
  const g = panel(layer, 0, 0, 410, 112, color);
  rect(g, 2, 1, 406, 109, ink, .75);
  rect(g, 2, 1, 406, 2, color);
  rect(g, 12, 15, 82, 82, color);
  icon(layer, 13, 16, 'hud-' + a.speaker, 80);
  rect(g, 106, 10, 74, 18, color);
  label(layer, 112, 11, a.badge, 12, ink);
  label(layer, 187, 12, a.code, 11, color);
  for (let i = 0; i < 6; i++) rect(g, 357 + 6 * i, 12, 4, 12, color, .2 + i * .15);
  label(layer, 105, 29, a.title, 24);
  const effect = label(layer, 106, 58, a.effect, 12);
  if (effect.width > 294) effect.setScale(294 / effect.width, 1);
  let x = 106;
  for (const hint of a.keys) {
    const t = label(layer, x + 6, 81, hint, 12, color);
    rect(g, x, 79, t.width + 12, 20, color, .15);
    rect(g, x, 98, t.width + 12, 1, color, .6);
    x += t.width + 20;
  }
  const timer = layer.scene.add.rectangle(2, 107, 406, 3, color).setOrigin(0);
  layer.add(timer);
  return timer;
}

// 独立场景保留同一组界面对象，世界重启、震屏与淡出不改变按钮位置。
export function createHudScene(host: HTMLElement, state: HudState, reduced: boolean) {
  return class HudScene extends Phaser.Scene {
    constructor() { super({ key: 'M3Hud', active: true }); }

    preload() {
      for (const [speaker, url] of Object.entries(portraits)) this.load.image('hud-' + speaker, url);
    }

    create() {
      const tools = this.add.container();
      const map = this.add.container();
      const marker = this.add.rectangle(0, 0, 4, 4, THEME.green).setStrokeStyle(1, ink).setVisible(false);
      const signalPulse = this.add.graphics();
      const vitals = this.add.container();
      const dash = this.add.container();
      const dashG = this.add.graphics();
      const dashFlash = this.add.graphics();
      dash.add([dashG, dashFlash]);
      const battle = this.add.container(258, 8);
      const story = this.add.container(238, 49);
      const ability = this.add.container(179, 160);
      const viewport = host.parentElement;
      if (!viewport) return;
      const canvas = this.game.canvas;
      let current: { x: number; y: number; w: number; h: number } | undefined;
      let signal: { x: number; y: number; w: number; h: number } | undefined;
      let timer: Phaser.GameObjects.Rectangle | undefined;
      let previous: M3SceneSnapshot | undefined;
      let muted: boolean | undefined;
      let dashFlashAt: number | undefined;
      const layout = () => {
        const box = canvas.getBoundingClientRect();
        if (!box.width || !box.height) return;
        const bounds = viewport.getBoundingClientRect();
        const style = getComputedStyle(host);
        const safe = (side: string) => parseFloat(style.getPropertyValue('--safe-' + side)) || 0;
        const dx = box.left - bounds.left, dy = box.top - bounds.top;
        const { x, y, mapY, right, sx, sy, battleX, battleWidth, storyX } = hudLayout(box.width, box.height,
          safe('left') - dx, safe('right') - (bounds.right - box.right), safe('top') - dy);
        tools.setPosition(x, y);
        map.setPosition(x, mapY); signalPulse.setPosition(x, mapY);
        vitals.setPosition(right, y);
        dash.setPosition(right - DASH_RADIUS - 4, y + 47 + 8 + DASH_RADIUS);
        battle.setPosition(battleX, y).setScale(battleWidth / 252, 1);
        story.setPosition(storyX, y + 41);
        const anchors = {
          left: dx + x * sx, top: dy + y * sy, size: TOOL_SIZE * sx, gap: TOOL_GAP * sx,
          'map-top': dy + mapY * sy, 'map-width': MAP_SIZE.width * sx, 'map-height': MAP_SIZE.height * sy,
        };
        for (const [name, value] of Object.entries(anchors)) viewport.style.setProperty('--hud-' + name, value + 'px');
      };
      layout();
      const observer = new ResizeObserver(layout);
      observer.observe(canvas);
      observer.observe(viewport);
      const scale = this.scale;
      scale.on('resize', layout);
      const cleanup = () => {
        observer.disconnect();
        scale.off('resize', layout);
      };
      this.events.once('destroy', cleanup);
      const bossBar = this.add.graphics();
      battle.add(bossBar);
      const chase = label(battle, 10, 5, '', 13, THEME.amber);
      const hp = label(battle, 242, 5, '', 12, white, true);
      const phase = label(battle, 9, 5, '', 12, 0xffa4ae);
      this.events.on('update', () => {
        const s = state.snapshot;
        if (!s) return;
        const playing = s.run.status === 'playing' && !state.paused;
        const showMap = playing && !s.gymMode;
        map.setVisible(showMap);
        vitals.setVisible(playing);
        dash.setVisible(playing && s.run.hasDash);
        tools.setVisible(playing);
        story.setVisible(playing && !!s.activeStory);
        battle.setVisible(playing && (!!s.prtsBoss || s.chaseTimeLeftMs !== undefined));
        ability.setVisible(playing && !!s.abilityUnlock);
        if (s !== previous || state.muted !== muted) {
          if (muted !== state.muted || previous?.gymMode !== s.gymMode) {
            tools.removeAll(true);
            drawTools(tools, !!s.gymMode, state.muted);
            muted = state.muted;
          }
          if (previous?.run !== s.run || previous.dashReady !== s.dashReady || previous.windActive !== s.windActive) {
            vitals.removeAll(true);
            drawVitals(vitals, s);
          }
          if (previous?.run.hasDash !== s.run.hasDash || previous?.run.metThorns !== s.run.metThorns
            || previous?.dashReady !== s.dashReady || previous?.dashCooldownProgress !== s.dashCooldownProgress) {
            drawDashIcon(dashG, s.dashCooldownProgress ?? 1, Boolean(s.dashReady), s.run.metThorns);
          }
          if (!reduced && s.run.hasDash && previous?.run.hasDash && previous.dashReady === false && s.dashReady) {
            dashFlashAt = Date.now();
          }
          if (!s.gymMode && previous?.run !== s.run) {
            map.removeAll(true);
            const drawn = drawMap(map, s);
            current = drawn.current;
            signal = drawn.signal;
          }
          if (s.activeStory && previous?.activeStory?.id !== s.activeStory.id) {
            story.removeAll(true);
            drawStory(story, s.activeStory);
          }
          if (s.abilityUnlock && previous?.abilityUnlock?.at !== s.abilityUnlock.at) {
            ability.removeAll(true);
            timer = drawAbility(ability, s.abilityUnlock.id);
          }
          const boss = s.prtsBoss;
          if (boss?.hp !== previous?.prtsBoss?.hp || boss?.phase !== previous?.prtsBoss?.phase || s.chaseTimeLeftMs !== previous?.chaseTimeLeftMs) {
            bossBar.clear();
            rect(bossBar, 0, 0, 252, boss ? 35 : 27, ink, .92);
            rect(bossBar, 0, 0, 252, 2, THEME.hazardGlow);
            phase.setText(boss ? 'PRTS  /  底层核心    ' + BOSS_PHASES[boss.phase] : '');
            if (boss) phase.setScale(Math.min(1, 182 / phase.width), 1);
            hp.setText(boss ? boss.hp + '/' + boss.maxHp : '');
            chase.setText(s.chaseTimeLeftMs === undefined ? '' : '追捕中   ' + (s.chaseTimeLeftMs / 1000).toFixed(1) + 's   ›   冲进右侧逃生艇！');
            if (s.chaseTimeLeftMs !== undefined) chase.setScale(Math.min(1, 232 / chase.width), 1);
            if (boss) {
              rect(bossBar, 8, 23, 236, 7, THEME.steelMid);
              rect(bossBar, 8, 23, 236 * boss.hp / boss.maxHp, 7, THEME.hazardGlow);
              const { phase3Threshold, phase2Threshold } = PRTS_BOSS_RULES;
              for (const n of [phase3Threshold, phase2Threshold]) rect(bossBar, 8 + 236 * n / boss.maxHp, 23, 2, 7, ink);
            }
          }
          previous = s;
        }
        marker.setVisible(showMap && !!current);
        if (showMap && current) {
          const p = s.playerNorm ?? { x: .2, y: .8 };
          marker.setPosition(map.x + current.x + 2 + Math.round(p.x * (current.w - 4)),
            map.y + current.y + 2 + Math.round(p.y * (current.h - 4)));
        }
        if (showMap && signal && !reduced) {
          signalPulse.clear();
          const phase = (Date.now() % 1100) / 1100;
          signalPulse.lineStyle(1, THEME.hazardGlow, 1 - phase)
            .strokeRect(signal.x - 1 - phase * 4, signal.y - 1 - phase * 4, signal.w + 2 + phase * 8, signal.h + 2 + phase * 8);
        } else {
          signalPulse.clear();
        }
        if (s.abilityUnlock && timer && !reduced) {
          const remaining = Math.max(0, 1 - (Date.now() - s.abilityUnlock.at) / ABILITY_DURATION_MS);
          timer.setScale(Math.ceil(remaining * 50) / 50, 1);
        }
        if (reduced || dashFlashAt === undefined) {
          dashFlash.clear();
        } else {
          const t = (Date.now() - dashFlashAt) / 360;
          if (t >= 1) {
            dashFlashAt = undefined;
            dashFlash.clear();
          } else {
            drawDashFlash(dashFlash, t, s.run.metThorns);
          }
        }
      });
    }
  };
}
