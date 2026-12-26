#!/usr/bin/env node
/**
 * 生成 M3 Game Bible 可视化白板（docs/m3-game-bible.html）。
 * 仅使用 Node 内置模块；读取本地诊断 SVG 并内联，保证 file:// 可直接打开且零外部请求。
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const svgPath = resolve(root, 'docs', 'm3-world-diagnostic.svg');
const outPath = resolve(root, 'docs', 'm3-game-bible.html');

if (!existsSync(svgPath)) {
  console.error(`[build-m3-bible] 缺少诊断图：${svgPath}`);
  process.exit(1);
}

const rawSvg = readFileSync(svgPath, 'utf8').trim();
const svgMatch = rawSvg.match(/<svg\b[\s\S]*<\/svg>/i);
if (!svgMatch) {
  console.error(`[build-m3-bible] 无法在 ${svgPath} 中找到 <svg> 内容`);
  process.exit(1);
}

const inlineSvg = svgMatch[0].replace(
  /<svg\b/i,
  '<svg class="diag-svg" role="img" aria-label="M3 世界 13 房诊断拓扑与截面图"',
);
const diagMatch = rawSvg.match(/ERRORS:\s*(\d+)\s*·\s*WARNINGS:\s*(\d+)/i);
const diagErrors = diagMatch ? diagMatch[1] : '?';
const diagWarnings = diagMatch ? diagMatch[2] : '?';

const esc = (value) =>
  String(value).replace(/[&<>"']/g, (ch) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]
  ));

const statusItems = [
  { id: '01', name: '60Hz 移动与物理包络', state: 'locked', note: 'RULES + 固定步长；改动须重跑包络与可达性校验' },
  { id: '02', name: '16×3 LDtk 单一数据源', state: 'locked', note: '正式世界只维护 src/m3/world/rhodes-world.ldtk；ASCII 仅作校验/导出' },
  { id: '03', name: '4 层校验器', state: 'locked', note: 'npm run validate:m3 -- --strict；静态 linter、真实物理可达图、防软锁/门禁全清' },
  { id: '04', name: '二段跳', state: 'locked', note: '8 格高墙门禁；dj 档可达温室与可露希尔' },
  { id: '05', name: '冲刺', state: 'locked', note: 'closure_workshop 东侧解锁；保留约 30% 裕量' },
  { id: '06', name: '低净空 11 格冲刺门', state: 'locked', note: '4 格净空 + 11 格（176px）无底深渊；dj 极限约 142.5px 不可过' },
  { id: '07', name: '14 格无底深渊', state: 'locked', note: '224px；含逆风常规二段跳+冲刺约 290px，留 ≥20% 裕量' },
  { id: '08', name: 'PRTS 6 分区原版 BGM + Web Audio 音效', state: 'locked', note: '按主题映射 6 首本地 MP3；prts_core 静默；切区交叉淡入淡出' },
  { id: '09', name: '每房 ≥10 格战斗预留平地', state: 'locked', note: 'row 24 主地面连续无起伏；prts_core 不参与战斗' },
  { id: '10', name: 'Combat_Reserved 层', state: 'locked', note: '战斗/敌人布点只写该层，不改地形 ASCII 与既有 4 层校验' },
  { id: '11', name: '猫爪挥击 / 下劈手感', state: 'locked', note: '水平挥击 + 空中 ↓+攻击 Pogo（不踩尖刺）；已全量接入主线' },
  { id: '12', name: '巡逻源石虫（含突进/自爆）', state: 'locked', note: '普通/突进/高能自爆虫已按分配表铺设进 rhodes-world.ldtk' },
  { id: '13', name: '可露希尔失控无人机', state: 'locked', note: '悬浮巡航 + 能量弹弹反/Pogo；已铺设进反应堆、训练室与舰首' },
  { id: '14', name: '伪装整活怪', state: 'locked', note: '长腿源石箱 / 逃跑假理智液 / 火箭假检查点；已铺设进温室、工坊与舰桥' },
  { id: '15', name: '0.5s 房口复活 + 检查点传送', state: 'locked', note: '死亡 0.5s 拎回本房入口；CP-01~04 改为满血+护盾补给 + 小地图传送' },
  { id: '16', name: '轻量化商店调整（4 件）', state: 'locked', note: '收束为 4 件实用 + 整活道具（真理智液/护盾电容/探矿芯片/磁力靴）' },
  { id: '17', name: '凯尔希大追捕逃脱通道', state: 'pending', note: '35 秒限时冲刺 + 4 个整活坑；主线救博士后自动接入，Gym 可点「追捕终章」直测' },
  { id: '18', name: '美术精绘替换', state: 'pending', note: '程序占位先行；玩法全部跑通后再用 Blender/生图统一精绘' },
];

const gymBays = [
  { code: 'A1', zone: 'A', name: '单跳标尺', desc: '满跳抬升 88.2px，平地水平位移 122.5px；base 档上限。', metric: '88.2 / 122.5 px' },
  { code: 'A2', zone: 'A', name: '二段跳标尺', desc: '抬升 174.6px，平地水平位移 245px；对应 8 格（128px）高墙门禁。', metric: '174.6 / 245 px' },
  { code: 'A3', zone: 'A', name: '低净空冲刺门', desc: '4 格（64px）净空 + 11 格（176px）无底深渊；dj 极限约 142.5px 不可过，冲刺后单跳+冲刺 190px 通过。', metric: '176 px' },
  { code: 'A4', zone: 'A', name: '逆风深渊标尺', desc: '14 格（224px）无底深渊；持续逆风下常规二段跳+冲刺约 290px，保留 ≥20% 裕量。', metric: '224 px' },
  { code: 'B1', zone: 'B', name: '弹簧高台', desc: '紧贴表面放置；单弹 130.2px 直上 8 格高台，弹簧 + 二段跳 218.4px。', metric: '130.2 / 218.4 px' },
  { code: 'B2', zone: 'B', name: '碎桥冲刺', desc: '7 格悬空真实 B 桥；踩碎坠落无底深渊，练习节奏与冲刺。', metric: 'breakable · abyss' },
  { code: 'B3', zone: 'B', name: '输送带节奏', desc: '顺/逆输送带紧贴地面；对照顺带推力、逆带阻力与箱体起跳。', metric: '1.8 px/step' },
  { code: 'B4', zone: 'B', name: '藤蔓 / 气流 / 移动平台', desc: '垂直攀爬、上升气流与水平移动吊台组合；手机端 ↑ 仅在攀藤蔓时补显。', metric: 'climb 2.6 · updraft 3.4' },
  { code: 'C1', zone: 'C', name: '源石虫下劈战斗', desc: '2 只巡逻源石虫（含靠近突然加速的整活变体）+ 下劈高台，支持 3 秒自动重生。', metric: 'Enemy 01 · Live' },
  { code: 'T1', zone: 'C', name: '整活坑三连展示', desc: '3 格尖刺坑 + 头顶隐形砖 I + 违章吊梁 F + 纸板假博士 D；点“重置机关/怪”可反复踩坑。', metric: 'Cat-Mario · Live' },
  { code: 'C2', zone: 'C', name: '无人机弹反 + 自爆源石虫', desc: '高能自爆源石虫（红温读条可拍飞/下劈）+ 可露希尔失控无人机（能量弹可拍回反杀或下劈借力）。', metric: 'Enemy 02 · Live' },
  { code: 'T2', zone: 'C', name: '猫里奥 & I Wanna 四连坑', desc: '诈尸塌陷地板 + 翻脸杀手安全牌（SAFE? ✗）+ 诱饵金币突刺 + 横飞/冲天突袭刺。', metric: 'Prank Lab · Live' },
  { code: 'C3', zone: 'C', name: '伪装整活怪三连', desc: '长腿源石箱追咬 + 逃跑假理智液（冲刺/挥爪抓喝）+ 火箭假检查点（先挥爪可无伤识破）。', metric: 'Enemy 03 · Live' },
];

const bgmTracks = [
  { id: 'rhodes', title: '生命流 / 罗德岛主界面', file: 'm3-bgm-rhodes.mp3', source: 'm_sys_void_loop.mp3', volume: '0.36', rooms: ['医务室逃脱廊', '主枢纽气闸', '信号天线井'] },
  { id: 'greenhouse', title: '温暖日常', file: 'm3-bgm-greenhouse.mp3', source: 'm_dia_newhope01_loop.mp3', volume: '0.38', rooms: ['生态植物温室'] },
  { id: 'facility', title: '罗德岛基建 RIIC', file: 'm3-bgm-facility.mp3', source: 'm_sys_science_loop.mp3', volume: '0.34', rooms: ['下层货舱', '蒸汽管廊', '反应堆管路井'] },
  { id: 'shop', title: '采购中心', file: 'm3-bgm-shop.mp3', source: 'm_sys_shop_loop.mp3', volume: '0.34', rooms: ['可露希尔工坊', '可露希尔商店'] },
  { id: 'command', title: '战术科技 / 干员档案', file: 'm3-bgm-command.mp3', source: 'm_sys_tech_loop.mp3', volume: '0.34', rooms: ['舰桥指挥甲板', '至高之术训练室'] },
  { id: 'sunlit', title: '晴空夏日轻松曲', file: 'm3-bgm-sunlit.mp3', source: 'm_sys_dontmaketrouble_loop.mp3', volume: '0.32', rooms: ['露天阳光甲板', '舰首晴空吊臂'] },
];

const heightBars = [
  { label: '短跳', sub: '轻点跳跃', value: 57.8, valueLabel: '57.8px' },
  { label: '单跳（满跳）', sub: '约 5.5 格', value: 88.2, valueLabel: '88.2px' },
  { label: '弹簧单弹', sub: '约 8.1 格', value: 130.2, valueLabel: '130.2px', tone: 'bar-fill--green' },
  { label: '二段跳', sub: '约 10.9 格', value: 174.6, valueLabel: '174.6px' },
  { label: '弹簧 + 二段跳', sub: '约 13.6 格', value: 218.4, valueLabel: '218.4px', tone: 'bar-fill--green' },
];

const distBars = [
  { label: '单跳水平位移', sub: '约 5.5 格 · 加身宽约 8.9 格', value: 122.5, valueLabel: '122.5px' },
  { label: '低净空冲刺门 · 11 格', sub: '4 格净空（64px）· dj 极限约 142.5px', value: 176, valueLabel: '176px', tone: 'bar-fill--amber' },
  { label: '逆风深渊 · 14 格', sub: '持续逆风二段跳+冲刺约 290~296.7px', value: 224, valueLabel: '224px', tone: 'bar-fill--red' },
  { label: '二段跳水平位移', sub: '约 10.9 格', value: 245, valueLabel: '245px' },
  { label: '逆风二段跳 + 冲刺', sub: '能力上限参考', value: 296.7, valueLabel: '296.7px', tone: 'bar-fill--green' },
];

const renderBarRow = (bar, max) => `
  <div class="bar-row">
    <span class="bar-label">${esc(bar.label)}${bar.sub ? `<small>${esc(bar.sub)}</small>` : ''}</span>
    <div class="bar-track" role="img" aria-label="${esc(bar.label)} ${esc(bar.valueLabel)}">
      <span class="bar-fill ${bar.tone || ''}" style="--pct:${Math.max(1, Math.min(100, (bar.value / max) * 100)).toFixed(2)}%"></span>
    </div>
    <span class="bar-value">${esc(bar.valueLabel)}</span>
  </div>`;

const renderStatusCard = (item) => `
  <article class="status-card" data-state="${item.state}">
    <span class="status-num">${item.id}</span>
    <div>
      <h4>${esc(item.name)} <span class="status-tag">${item.state === 'locked' ? 'LOCKED' : 'TO TEST'}</span></h4>
      <p>${esc(item.note)}</p>
    </div>
  </article>`;

const lockedCards = statusItems.filter((item) => item.state === 'locked').map(renderStatusCard).join('');
const pendingCards = statusItems.filter((item) => item.state === 'pending').map(renderStatusCard).join('');

const bayRows = gymBays.map((bay) => `
  <tr data-zone="${bay.zone}">
    <td><span class="bay-code bay-code--${bay.zone}">${bay.code}</span></td>
    <td><span class="bay-name">${esc(bay.name)}</span></td>
    <td>${esc(bay.desc)}</td>
    <td><span class="bay-metric">${esc(bay.metric)}</span></td>
  </tr>`).join('');

const bgmCards = bgmTracks.map((track, index) => `
  <article class="bgm-card panel">
    <div class="bgm-top">
      <span class="bgm-id">TRACK ${String(index + 1).padStart(2, '0')}</span>
      <code class="bgm-track">${esc(track.id)}</code>
    </div>
    <h3>${esc(track.title)}</h3>
    <div class="room-tags">${track.rooms.map((room) => `<span>${esc(room)}</span>`).join('')}</div>
    <audio controls preload="none" src="../assets/audio/m3/${esc(track.file)}" aria-label="${esc(track.title)}"></audio>
    <div class="bgm-meta">
      <span>源 <code>${esc(track.source)}</code></span>
      <span>VOL ${esc(track.volume)}</span>
    </div>
  </article>`).join('');

const heightRows = heightBars.map((bar) => renderBarRow(bar, 240)).join('');
const distRows = distBars.map((bar) => renderBarRow(bar, 320)).join('');

const html = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="dark">
<title>M3 Game Bible // PRTS Industrial Whiteboard</title>
<style>
:root {
  --bg: #070c12;
  --panel: #0c151f;
  --panel-2: #101d2a;
  --line: #1b3346;
  --line-strong: #2b4d65;
  --text: #e8f0f4;
  --muted: #8da3b3;
  --cyan: #38bdf8;
  --cyan-soft: rgba(56, 189, 248, .14);
  --green: #4ade80;
  --green-soft: rgba(74, 222, 128, .12);
  --amber: #fbbf24;
  --amber-soft: rgba(251, 191, 36, .12);
  --red: #fb7185;
  --red-soft: rgba(251, 113, 133, .12);
  --mono: "Cascadia Mono", "Consolas", "SFMono-Regular", monospace;
  --sans: "Bahnschrift", "DIN Alternate", "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
  --radius: 4px;
  color-scheme: dark;
}
* { box-sizing: border-box; }
html { scroll-behavior: smooth; scroll-padding-top: 78px; }
body {
  margin: 0;
  font-family: var(--sans);
  color: var(--text);
  background: var(--bg);
  line-height: 1.6;
  -webkit-font-smoothing: antialiased;
}
body::before {
  content: "";
  position: fixed;
  inset: 0;
  z-index: 0;
  pointer-events: none;
  background:
    radial-gradient(circle at 18% -8%, rgba(24, 78, 112, .5), transparent 42%),
    radial-gradient(circle at 88% 4%, rgba(96, 67, 18, .25), transparent 34%),
    linear-gradient(180deg, #08111a 0%, #070c12 42%, #060a0f 100%);
}
body::after {
  content: "";
  position: fixed;
  inset: 0;
  z-index: 0;
  pointer-events: none;
  background-image:
    linear-gradient(rgba(56, 189, 248, .035) 1px, transparent 1px),
    linear-gradient(90deg, rgba(56, 189, 248, .035) 1px, transparent 1px);
  background-size: 36px 36px;
  -webkit-mask-image: linear-gradient(to bottom, rgba(0, 0, 0, .85), transparent 88%);
  mask-image: linear-gradient(to bottom, rgba(0, 0, 0, .85), transparent 88%);
}
[hidden] { display: none !important; }
code { font-family: var(--mono); font-size: .92em; color: var(--cyan); }
button, audio { font-family: inherit; }
.topbar {
  position: sticky;
  top: 0;
  z-index: 20;
  background: rgba(7, 12, 18, .88);
  -webkit-backdrop-filter: blur(14px);
  backdrop-filter: blur(14px);
  border-bottom: 1px solid var(--line);
}
.topbar-inner {
  max-width: 1240px;
  margin: 0 auto;
  padding: 10px 24px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}
.brand { display: flex; align-items: center; gap: 10px; }
.brand-mark {
  width: 38px;
  height: 34px;
  display: grid;
  place-items: center;
  border: 1px solid var(--cyan);
  color: var(--cyan);
  font-family: var(--mono);
  font-weight: 700;
  font-size: 13px;
  background: var(--cyan-soft);
  clip-path: polygon(0 0, 100% 0, 100% 72%, 82% 100%, 0 100%);
}
.brand b { display: block; font-size: 12px; letter-spacing: .14em; }
.brand small { display: block; font-family: var(--mono); font-size: 9px; color: var(--muted); letter-spacing: .1em; }
.nav { display: flex; flex-wrap: wrap; gap: 4px; }
.nav a {
  color: var(--muted);
  text-decoration: none;
  font-size: 12px;
  padding: 6px 10px;
  border: 1px solid transparent;
  border-radius: 2px;
  transition: border-color .15s, color .15s, background .15s;
}
.nav a:hover, .nav a:focus-visible {
  color: var(--cyan);
  border-color: var(--line-strong);
  background: var(--cyan-soft);
  outline: none;
}
.page { position: relative; z-index: 1; max-width: 1240px; margin: 0 auto; padding: 26px 24px 56px; }
.panel {
  position: relative;
  background: linear-gradient(180deg, rgba(16, 29, 42, .94), rgba(8, 15, 23, .96));
  border: 1px solid var(--line);
  border-radius: var(--radius);
}
.panel::before {
  content: "";
  position: absolute;
  left: 0;
  top: 0;
  width: 56px;
  height: 2px;
  background: var(--cyan);
  opacity: .8;
}
.hero {
  display: grid;
  grid-template-columns: minmax(0, 1.55fr) minmax(260px, .75fr);
  gap: 28px;
  padding: 30px;
  overflow: hidden;
  background: linear-gradient(135deg, rgba(14, 35, 52, .96), rgba(8, 15, 23, .96) 62%);
}
.hero::after {
  content: "M3";
  position: absolute;
  right: 18px;
  bottom: -36px;
  font-family: var(--mono);
  font-size: 180px;
  line-height: 1;
  font-weight: 700;
  letter-spacing: -.08em;
  color: rgba(56, 189, 248, .045);
  pointer-events: none;
}
.eyebrow {
  margin: 0 0 6px;
  font-family: var(--mono);
  font-size: 10px;
  letter-spacing: .16em;
  color: var(--cyan);
  text-transform: uppercase;
}
.hero h1 {
  margin: 0;
  font-size: clamp(38px, 6vw, 68px);
  line-height: .95;
  letter-spacing: -.03em;
  font-weight: 700;
}
.hero h1 span { color: var(--cyan); text-shadow: 0 0 24px rgba(56, 189, 248, .28); }
.hero-lead { margin: 14px 0 4px; font-size: 16px; color: var(--text); }
.hero-pillars { margin: 0 0 20px; font-size: 13px; color: var(--muted); }
.hero-pillars strong { color: var(--text); font-weight: 600; }
.hero-pillars i { color: var(--cyan); font-style: normal; margin: 0 3px; }
.route-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; position: relative; z-index: 1; }
.route-card {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 12px;
  border: 1px solid var(--line);
  border-left: 3px solid var(--cyan);
  background: rgba(7, 12, 18, .55);
}
.route-card--amber { border-left-color: var(--amber); }
.route-code { font-family: var(--mono); font-size: 13px; color: var(--cyan); white-space: nowrap; }
.route-card--amber .route-code { color: var(--amber); }
.route-card b { display: block; font-size: 12px; }
.route-card small { display: block; color: var(--muted); font-size: 11px; line-height: 1.4; }
.hero-side { display: flex; flex-direction: column; justify-content: space-between; gap: 16px; position: relative; z-index: 1; }
.stamp {
  align-self: flex-start;
  border: 1px solid var(--amber);
  color: var(--amber);
  font-family: var(--mono);
  font-size: 9px;
  letter-spacing: .12em;
  padding: 6px 10px;
  line-height: 1.4;
  background: var(--amber-soft);
}
.stamp span { color: var(--text); font-size: 11px; }
.hero-metrics { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
.metric { border: 1px solid var(--line); padding: 10px; background: rgba(7, 12, 18, .55); text-align: center; }
.metric b { display: block; font-family: var(--mono); font-size: 24px; color: var(--cyan); line-height: 1.1; }
.metric span { font-size: 10px; color: var(--muted); letter-spacing: .06em; }
.loop-strip { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; margin-top: 12px; }
.loop-step {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 10px 12px;
  border: 1px solid var(--line);
  background: rgba(12, 21, 31, .85);
}
.loop-step:not(:last-child)::after {
  content: "→";
  position: absolute;
  right: -12px;
  top: 50%;
  transform: translateY(-50%);
  color: var(--cyan);
  font-family: var(--mono);
  z-index: 2;
}
.loop-step .loop-num { font-family: var(--mono); font-size: 10px; color: var(--cyan); }
.loop-step b { font-size: 12px; }
.loop-step code { font-family: var(--mono); font-size: 10px; color: var(--muted); }
.section { margin-top: 34px; }
.section-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
  margin-bottom: 12px;
}
.section-head h2 { margin: 0; font-size: clamp(20px, 2.6vw, 28px); letter-spacing: -.01em; line-height: 1.2; }
.section-meta { display: flex; gap: 6px; flex-wrap: wrap; }
.chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 8px;
  border: 1px solid var(--line-strong);
  border-radius: 2px;
  font-family: var(--mono);
  font-size: 10px;
  color: var(--muted);
  background: rgba(10, 19, 28, .7);
}
.chip--green { color: var(--green); border-color: rgba(74, 222, 128, .4); background: var(--green-soft); }
.chip--amber { color: var(--amber); border-color: rgba(251, 191, 36, .4); background: var(--amber-soft); }
.chip--cyan { color: var(--cyan); border-color: rgba(56, 189, 248, .4); background: var(--cyan-soft); }
.toolbar { display: flex; gap: 6px; flex-wrap: wrap; margin-bottom: 12px; }
.filter-btn {
  appearance: none;
  border: 1px solid var(--line);
  background: rgba(10, 19, 28, .8);
  color: var(--muted);
  font-family: var(--mono);
  font-size: 11px;
  padding: 6px 10px;
  border-radius: 2px;
  cursor: pointer;
  transition: border-color .15s, color .15s, background .15s;
}
.filter-btn:hover { color: var(--text); border-color: var(--line-strong); }
.filter-btn:focus-visible { outline: 2px solid var(--cyan); outline-offset: 2px; }
.filter-btn.is-active { color: var(--cyan); border-color: rgba(56, 189, 248, .55); background: var(--cyan-soft); }
.status-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; align-items: start; }
.status-col {
  border: 1px solid var(--line);
  background: rgba(9, 17, 25, .82);
  padding: 14px;
  border-radius: var(--radius);
}
.status-col--locked { border-top: 2px solid var(--green); }
.status-col--pending { border-top: 2px solid var(--amber); }
.col-head { display: flex; align-items: center; gap: 8px; margin-bottom: 2px; }
.col-head h3 { margin: 0; font-size: 13px; letter-spacing: .05em; }
.col-dot { width: 8px; height: 8px; border-radius: 50%; background: var(--muted); box-shadow: 0 0 12px currentColor; }
.status-col--locked .col-dot { background: var(--green); color: var(--green); }
.status-col--pending .col-dot { background: var(--amber); color: var(--amber); }
.col-count { margin-left: auto; font-family: var(--mono); font-size: 12px; color: var(--muted); }
.col-note { margin: 0 0 10px; font-size: 11px; color: var(--muted); }
.status-card {
  display: grid;
  grid-template-columns: 26px minmax(0, 1fr);
  gap: 8px;
  margin-top: 6px;
  padding: 8px 9px;
  border: 1px solid var(--line);
  border-left: 2px solid var(--line-strong);
  background: rgba(12, 22, 32, .72);
}
.status-col--locked .status-card { border-left-color: rgba(74, 222, 128, .55); }
.status-col--pending .status-card { border-left-color: rgba(251, 191, 36, .65); }
.status-num { font-family: var(--mono); font-size: 11px; color: var(--muted); padding-top: 2px; }
.status-card h4 {
  margin: 0 0 2px;
  font-size: 12.5px;
  font-weight: 600;
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}
.status-card p { margin: 0; color: var(--muted); font-size: 11px; line-height: 1.5; }
.status-tag {
  font-family: var(--mono);
  font-size: 8px;
  letter-spacing: .08em;
  padding: 1px 4px;
  border: 1px solid currentColor;
  border-radius: 2px;
}
.status-card[data-state="locked"] .status-tag { color: var(--green); }
.status-card[data-state="pending"] .status-tag { color: var(--amber); }
.two-col { display: grid; grid-template-columns: minmax(0, 1.1fr) minmax(0, .9fr); gap: 14px; align-items: stretch; }
.ruler-panel, .controls-panel { padding: 16px; }
.ruler-panel h3, .controls-panel h3 {
  margin: 0 0 4px;
  font-size: 14px;
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.muted { color: var(--muted); font-size: 11.5px; margin: 0 0 12px; }
.ruler-block { margin-top: 12px; }
.ruler-head {
  display: flex;
  justify-content: space-between;
  gap: 10px;
  font-family: var(--mono);
  font-size: 10px;
  color: var(--muted);
  border-bottom: 1px solid var(--line);
  padding-bottom: 5px;
  margin-bottom: 4px;
}
.ruler-head .axis { color: var(--cyan); opacity: .8; }
.bar-row {
  display: grid;
  grid-template-columns: 135px minmax(0, 1fr) 112px;
  align-items: center;
  gap: 8px;
  padding: 4px 0;
}
.bar-label { font-size: 11px; color: var(--text); line-height: 1.35; }
.bar-label small { display: block; color: var(--muted); font-size: 10px; }
.bar-track {
  position: relative;
  height: 14px;
  background: #08111a;
  border: 1px solid #173043;
  overflow: hidden;
}
.bar-track::after {
  content: "";
  position: absolute;
  inset: 0;
  background-image: linear-gradient(90deg, rgba(141, 163, 179, .14) 1px, transparent 1px);
  background-size: 25% 100%;
  pointer-events: none;
}
.bar-fill {
  display: block;
  height: 100%;
  width: var(--pct);
  min-width: 2px;
  background: linear-gradient(90deg, rgba(56, 189, 248, .35), var(--cyan));
  box-shadow: 0 0 10px rgba(56, 189, 248, .25);
}
.bar-fill--amber { background: linear-gradient(90deg, rgba(251, 191, 36, .3), var(--amber)); box-shadow: 0 0 10px rgba(251, 191, 36, .25); }
.bar-fill--red { background: linear-gradient(90deg, rgba(251, 113, 133, .3), var(--red)); box-shadow: 0 0 10px rgba(251, 113, 133, .25); }
.bar-fill--green { background: linear-gradient(90deg, rgba(74, 222, 128, .3), var(--green)); box-shadow: 0 0 10px rgba(74, 222, 128, .25); }
.bar-value { font-family: var(--mono); font-size: 10.5px; color: var(--cyan); text-align: right; white-space: nowrap; }
.note {
  margin-top: 12px;
  padding: 8px 10px;
  border: 1px solid var(--line);
  border-left: 2px solid var(--cyan);
  background: rgba(56, 189, 248, .06);
  color: var(--muted);
  font-size: 11px;
  line-height: 1.55;
}
.note b { color: var(--text); }
.note--amber { border-left-color: var(--amber); background: rgba(251, 191, 36, .07); }
.device {
  border: 1px solid var(--line-strong);
  border-radius: 14px;
  background: linear-gradient(160deg, #0a1520, #060b11);
  padding: 8px;
  box-shadow: inset 0 0 30px rgba(56, 189, 248, .04);
}
.device-top {
  display: flex;
  justify-content: space-between;
  font-family: var(--mono);
  font-size: 8px;
  color: var(--muted);
  padding: 2px 6px 8px;
  letter-spacing: .08em;
}
.device-body {
  position: relative;
  display: grid;
  grid-template-columns: 150px minmax(0, 1fr) 170px;
  gap: 10px;
  align-items: center;
  min-height: 180px;
  padding: 10px 8px 12px;
  border: 1px solid var(--line);
  border-radius: 8px;
  background:
    radial-gradient(circle at 50% 50%, rgba(56, 189, 248, .06), transparent 70%),
    repeating-linear-gradient(0deg, transparent 0 23px, rgba(255, 255, 255, .025) 23px 24px);
}
.pad-left, .pad-right { display: flex; flex-direction: column; align-items: center; gap: 6px; }
.pad-label { font-family: var(--mono); font-size: 9px; color: var(--cyan); letter-spacing: .06em; }
.pad-foot { font-size: 9px; color: var(--muted); text-align: center; }
.dpad-grid {
  display: grid;
  grid-template-areas: ". up ." "left down right";
  grid-template-columns: repeat(3, 42px);
  gap: 5px;
}
.key {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 1px;
  min-height: 36px;
  border: 1px solid var(--line-strong);
  border-radius: 4px;
  background: linear-gradient(180deg, #15283a, #0b1620);
  color: var(--text);
  font-family: var(--mono);
  font-size: 12px;
  line-height: 1.1;
  box-shadow: 0 2px 0 #050a0f;
}
.key small { font-size: 7.5px; color: var(--muted); font-family: var(--sans); line-height: 1.1; }
.key--dir { width: 42px; height: 38px; }
.key--left { grid-area: left; }
.key--down { grid-area: down; }
.key--right { grid-area: right; }
.key--up { grid-area: up; width: 46px; justify-self: center; }
.key--ghost { border-style: dashed; opacity: .65; background: transparent; box-shadow: none; font-size: 10px; height: 32px; }
.key--ghost small { font-size: 7px; }
.action-grid { display: grid; grid-template-columns: repeat(2, 66px); gap: 6px; justify-content: center; }
.key--action { min-height: 46px; padding: 4px; font-family: var(--sans); font-size: 11px; font-weight: 600; }
.key--jump {
  grid-column: 1 / -1;
  min-height: 40px;
  border-color: rgba(56, 189, 248, .65);
  color: var(--cyan);
  background: linear-gradient(180deg, #143146, #0a1824);
}
.key--attack { border-color: rgba(251, 191, 36, .65); color: var(--amber); }
.key--dash { border-color: rgba(74, 222, 128, .55); color: var(--green); }
.device-center { display: flex; justify-content: center; }
.pogo-callout {
  border: 1px dashed rgba(251, 191, 36, .5);
  background: rgba(251, 191, 36, .06);
  padding: 8px;
  text-align: center;
  max-width: 190px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.pogo-callout b { font-family: var(--mono); font-size: 10px; color: var(--amber); letter-spacing: .06em; }
.pogo-callout span { font-size: 10px; color: var(--text); }
.pogo-callout em { font-style: normal; font-size: 9px; color: var(--muted); line-height: 1.4; }
.key-legend { display: flex; flex-wrap: wrap; gap: 6px 14px; margin-top: 10px; font-size: 10.5px; color: var(--muted); }
.key-legend b { color: var(--text); }
.key-legend kbd, .pogo-callout kbd {
  font-family: var(--mono);
  font-size: 10px;
  padding: 0 4px;
  border: 1px solid var(--line-strong);
  background: #08111a;
  color: var(--cyan);
  border-radius: 2px;
}
.table-panel { padding: 14px; }
.table-scroll { overflow-x: auto; }
.bay-table { width: 100%; border-collapse: collapse; font-size: 12px; min-width: 760px; }
.bay-table th {
  text-align: left;
  font-family: var(--mono);
  font-size: 10px;
  color: var(--cyan);
  letter-spacing: .06em;
  font-weight: 500;
  padding: 8px 10px;
  border-bottom: 1px solid var(--line-strong);
  background: rgba(56, 189, 248, .04);
  white-space: nowrap;
}
.bay-table td { padding: 9px 10px; border-bottom: 1px solid var(--line); vertical-align: top; color: var(--muted); line-height: 1.5; }
.bay-table tr:last-child td { border-bottom: none; }
.bay-table tbody tr:hover td { background: rgba(56, 189, 248, .04); }
.bay-code {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 32px;
  padding: 2px 6px;
  border: 1px solid var(--line-strong);
  border-radius: 2px;
  font-family: var(--mono);
  font-size: 11px;
  color: var(--text);
}
.bay-code--A { color: var(--cyan); border-color: rgba(56, 189, 248, .5); background: var(--cyan-soft); }
.bay-code--B { color: var(--green); border-color: rgba(74, 222, 128, .5); background: var(--green-soft); }
.bay-code--C { color: var(--amber); border-color: rgba(251, 191, 36, .5); background: var(--amber-soft); }
.bay-name { color: var(--text); font-weight: 600; }
.bay-metric { font-family: var(--mono); font-size: 10.5px; color: var(--cyan); white-space: nowrap; }
.bgm-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.bgm-card { padding: 14px; display: flex; flex-direction: column; gap: 8px; }
.bgm-top { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
.bgm-id { font-family: var(--mono); font-size: 9px; color: var(--muted); letter-spacing: .1em; }
.bgm-track { font-family: var(--mono); font-size: 10px; color: var(--cyan); }
.bgm-card h3 { margin: 0; font-size: 14px; }
.room-tags { display: flex; flex-wrap: wrap; gap: 4px; min-height: 20px; }
.room-tags span {
  font-size: 10px;
  color: var(--muted);
  border: 1px solid var(--line);
  padding: 1px 6px;
  border-radius: 2px;
  background: rgba(7, 12, 18, .55);
}
.bgm-card audio { width: 100%; margin-top: 2px; color-scheme: dark; }
.bgm-meta { display: flex; justify-content: space-between; gap: 8px; flex-wrap: wrap; font-family: var(--mono); font-size: 9px; color: var(--muted); }
.bgm-meta code { color: var(--muted); }
.diag-panel { padding: 12px; }
.diag-toolbar { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; margin-bottom: 10px; }
.diag-info b { display: block; font-size: 12px; }
.diag-info small { display: block; color: var(--muted); font-size: 10px; }
.zoom-controls { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.zoom-label { font-family: var(--mono); font-size: 11px; color: var(--cyan); min-width: 42px; text-align: right; }
.diag-viewport {
  max-height: 76vh;
  overflow: auto;
  border: 1px solid var(--line);
  background: #0b1016;
  overscroll-behavior: contain;
}
.diag-canvas { width: calc(100% * var(--zoom, 1)); min-width: 100%; }
.diag-canvas svg { display: block; width: 100% !important; height: auto !important; max-width: none; }
.footer {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  margin-top: 38px;
  padding-top: 14px;
  border-top: 1px solid var(--line);
  color: var(--muted);
  font-family: var(--mono);
  font-size: 10px;
}
.footer code { color: var(--cyan); }
@media (max-width: 1040px) {
  .two-col { grid-template-columns: 1fr; }
}
@media (max-width: 900px) {
  .hero { grid-template-columns: 1fr; padding: 24px; }
  .hero::after { font-size: 130px; }
  .status-grid, .bgm-grid { grid-template-columns: 1fr; }
  .loop-strip { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .loop-step::after { display: none !important; }
}
@media (max-width: 700px) {
  .page { padding: 18px 14px 44px; }
  .topbar-inner { padding: 9px 14px; align-items: flex-start; flex-direction: column; gap: 6px; }
  .nav { width: 100%; }
  .nav a { padding: 4px 7px; font-size: 11px; }
  .route-grid { grid-template-columns: 1fr; }
  .hero h1 { font-size: 42px; }
  .loop-strip { grid-template-columns: 1fr; }
  .device-body { grid-template-columns: 1fr 1fr; gap: 14px; padding: 14px 8px; }
  .device-center { grid-column: 1 / -1; order: 1; }
  .pad-left { order: 2; }
  .pad-right { order: 3; }
  .bar-row { grid-template-columns: 105px minmax(0, 1fr); gap: 4px 8px; }
  .bar-value { grid-column: 2; text-align: left; }
  .section-head { align-items: flex-start; }
}
@media (prefers-reduced-motion: reduce) {
  html { scroll-behavior: auto; }
  *, *::before, *::after { transition-duration: .001ms !important; animation-duration: .001ms !important; }
}
</style>
</head>
<body>
<header class="topbar">
  <div class="topbar-inner">
    <div class="brand">
      <span class="brand-mark">M3</span>
      <div>
        <b>PRTS // GAME BIBLE</b>
        <small>RHODES ISLAND OPERATION WHITEBOARD</small>
      </div>
    </div>
    <nav class="nav" aria-label="页内导航">
      <a href="#status">状态板</a>
      <a href="#physics">物理 / 控制</a>
      <a href="#gym">Gym 速查</a>
      <a href="#bgm">BGM</a>
      <a href="#diagnostic">诊断图</a>
    </nav>
  </div>
</header>

<main class="page">
  <section id="overview" class="hero panel" aria-labelledby="hero-title">
    <div class="hero-main">
      <p class="eyebrow">RHODES ISLAND // M3 OPERATION FILE // DESIGN CONSTITUTION</p>
      <h1 id="hero-title">M3 <span>GAME BIBLE</span></h1>
      <p class="hero-lead">《明日方舟》同人「罗德岛猫里奥」整活坑向动作平台跳跃</p>
      <p class="hero-pillars"><strong>高密度反直觉笑点</strong><i>+</i><strong>轻动作战斗</strong><i>+</i><strong>爽快跑跳</strong><i>·</i>12~15 房精品短篇 / 5~10 分钟</p>
      <div class="route-grid">
        <div class="route-card">
          <span class="route-code">#/m3</span>
          <div><b>主游戏入口</b><small>正式 13 房世界（含隐藏房 prts_core）</small></div>
        </div>
        <div class="route-card route-card--amber">
          <span class="route-code">#/m3?gym=1</span>
          <div><b>实机大仓库 Gym_Warehouse</b><small>先试手感，回答 “Is it fun?” 再锁定</small></div>
        </div>
      </div>
    </div>
    <aside class="hero-side" aria-label="设计边界摘要">
      <div class="stamp">DESIGN CONSTITUTION<br><span>IN GYM FIRST</span></div>
      <div class="hero-metrics">
        <div class="metric"><b>10</b><span>LOCKED</span></div>
        <div class="metric"><b>8</b><span>TO TEST</span></div>
        <div class="metric"><b>13</b><span>ROOMS</span></div>
      </div>
    </aside>
  </section>

  <div class="loop-strip" aria-label="4 步开发循环">
    <div class="loop-step"><span class="loop-num">STEP 01</span><b>Gym_Warehouse 实验</b><code>#/m3?gym=1</code></div>
    <div class="loop-step"><span class="loop-num">STEP 02</span><b>实机试玩</b><code>Is it fun?</code></div>
    <div class="loop-step"><span class="loop-num">STEP 03</span><b>更新 Game Bible 锁定</b><code>docs/M3_GAME_BIBLE.md</code></div>
    <div class="loop-step"><span class="loop-num">STEP 04</span><b>LDtk 拼进正式房</b><code>validate:m3 验收</code></div>
  </div>

  <section id="status" class="section" aria-labelledby="status-title">
    <div class="section-head">
      <div><p class="eyebrow">SECTION 01 // STATUS BOARD</p><h2 id="status-title">已锁定 vs 待试验状态板</h2></div>
      <div class="section-meta">
        <span class="chip chip--green">10 LOCKED</span>
        <span class="chip chip--amber">8 TO TEST</span>
        <span class="chip">18 项敲定基底</span>
      </div>
    </div>
    <div class="toolbar" role="group" aria-label="状态筛选">
      <button class="filter-btn is-active" type="button" data-status-filter="all" aria-pressed="true">全部 18</button>
      <button class="filter-btn" type="button" data-status-filter="locked" aria-pressed="false">已锁定 10</button>
      <button class="filter-btn" type="button" data-status-filter="pending" aria-pressed="false">待试验 8</button>
    </div>
    <div class="status-grid">
      <div class="status-col status-col--locked" data-state="locked">
        <div class="col-head"><span class="col-dot"></span><h3>已锁定 / LOCKED</h3><span class="col-count">10</span></div>
        <p class="col-note">改动需先改 Game Bible，并完成全套验证。</p>
        ${lockedCards}
      </div>
      <div class="status-col status-col--pending" data-state="pending">
        <div class="col-head"><span class="col-dot"></span><h3>待试验 / TO TEST</h3><span class="col-count">8</span></div>
        <p class="col-note">先进 Gym_Warehouse 调手感，回答 “Is it fun?” 后锁定。</p>
        ${pendingCards}
      </div>
    </div>
  </section>

  <section id="physics" class="section" aria-labelledby="physics-title">
    <div class="section-head">
      <div><p class="eyebrow">SECTION 02 // PHYSICS ENVELOPE &amp; CONTROLS</p><h2 id="physics-title">物理包络刻度尺 &amp; 控制布局</h2></div>
      <div class="section-meta"><span class="chip">1 格 = 16px</span><span class="chip">768×432 · 16:9</span></div>
    </div>
    <div class="two-col">
      <div class="panel ruler-panel">
        <h3>运动包络刻度尺</h3>
        <p class="muted">数值来自 <code>src/m3/core/rules.ts</code> 与 <code>validateWorld.ts</code> 的固定步长模拟；安全裕量：教学跳 ≤60% · 常规跳 ≤80%。</p>
        <div class="ruler-block">
          <div class="ruler-head"><span>垂直抬升</span><span class="axis">0 · 80 · 160 · 240 px</span></div>
          ${heightRows}
        </div>
        <div class="ruler-block">
          <div class="ruler-head"><span>水平位移 / 缺口</span><span class="axis">0 · 80 · 160 · 240 · 320 px</span></div>
          ${distRows}
        </div>
        <div class="note note--amber"><b>门槛验证：</b>4 格净空下纯二段跳极限约 142.5px，无法越过 176px 冲刺门；获得冲刺后单跳 + 冲刺 190px 即可通过。</div>
      </div>
      <div class="panel controls-panel">
        <h3>横屏控制布局 <span class="chip chip--cyan">主动动作键 ≤ 3</span></h3>
        <p class="muted">手机横屏与 PC 并重；方向键不属于主动动作键。</p>
        <div class="device">
          <div class="device-top"><span>M3 // TOUCH CONTROLS</span><span>LANDSCAPE 16:9</span></div>
          <div class="device-body">
            <div class="pad-left">
              <span class="pad-label">移动 / 下蹲</span>
              <div class="dpad-grid">
                <kbd class="key key--dir key--up key--ghost">↑<small>攀藤蔓补显</small></kbd>
                <kbd class="key key--dir key--left">←</kbd>
                <kbd class="key key--dir key--down">↓</kbd>
                <kbd class="key key--dir key--right">→</kbd>
              </div>
              <small class="pad-foot">左下常驻 ← / → / ↓</small>
            </div>
            <div class="device-center">
              <div class="pogo-callout">
                <b>下劈弹跳 POGO</b>
                <span>空中按住 <kbd>↓</kbd> + <kbd>攻击</kbd></span>
                <em>仅敌方 / 能量弹 / 专用弹跳机关；不可踩普通尖刺</em>
              </div>
            </div>
            <div class="pad-right">
              <span class="pad-label">动作键</span>
              <div class="action-grid">
                <kbd class="key key--action key--jump">跳跃<small>Space / Z / ↑</small></kbd>
                <kbd class="key key--action key--attack">攻击<small>J / C</small></kbd>
                <kbd class="key key--action key--dash">冲刺<small>Shift / K / X</small></kbd>
              </div>
              <small class="pad-foot">右下常驻 攻击 / 冲刺 / 跳跃</small>
            </div>
          </div>
        </div>
        <div class="key-legend">
          <span><b>PC 攻击</b> <kbd>J</kbd> / <kbd>C</kbd></span>
          <span><b>平按攻击</b> 水平挥爪</span>
          <span><b>下劈</b> 空中 <kbd>↓</kbd> + 攻击</span>
        </div>
      </div>
    </div>
  </section>

  <section id="gym" class="section" aria-labelledby="gym-title">
    <div class="section-head">
      <div><p class="eyebrow">SECTION 03 // GYM_WAREHOUSE BAY INDEX</p><h2 id="gym-title">Gym_Warehouse 展区速查表</h2></div>
      <div class="section-meta"><span class="chip chip--cyan">#/m3?gym=1</span><span class="chip">src/m3/world/gym-warehouse.ldtk</span></div>
    </div>
    <div class="toolbar" role="group" aria-label="展区筛选">
      <button class="filter-btn is-active" type="button" data-zone-filter="all" aria-pressed="true">全部展区 11</button>
      <button class="filter-btn" type="button" data-zone-filter="A" aria-pressed="false">A 物理标尺 4</button>
      <button class="filter-btn" type="button" data-zone-filter="B" aria-pressed="false">B 机关标准件 4</button>
      <button class="filter-btn" type="button" data-zone-filter="C" aria-pressed="false">C 战斗 / 整活 3</button>
    </div>
    <div class="panel table-panel">
      <div class="table-scroll">
        <table class="bay-table">
          <thead><tr><th>编号</th><th>试验位</th><th>速查 / 验收口径</th><th>标尺 / 类型</th></tr></thead>
          <tbody>${bayRows}</tbody>
        </table>
      </div>
      <div class="note"><b>布点约定：</b>C 区统一在 <code>Combat_Reserved</code> 层布点，保持每房至少 10 格连续平地；<code>prts_core</code> 不参与战斗。所有待试验项先在此调手感，再合入正式 13 房。</div>
    </div>
  </section>

  <section id="bgm" class="section" aria-labelledby="bgm-title">
    <div class="section-head">
      <div><p class="eyebrow">SECTION 04 // PRTS AUDIO DECK</p><h2 id="bgm-title">PRTS 分区 BGM 试听台</h2></div>
      <div class="section-meta"><span class="chip">6 LOCAL MP3</span><span class="chip chip--amber">prts_core = SILENCE</span></div>
    </div>
    <div class="bgm-grid">
${bgmCards}
    </div>
    <div class="note note--amber"><b>静默说明：</b><code>prts_core</code> 隐藏房不播放 BGM（<code>silence</code> 轨道，音量 0），只保留弱光 / 红色信号与普瑞赛斯惊吓氛围；切回其他房间时 950ms 淡出 / 淡入。</div>
  </section>

  <section id="diagnostic" class="section" aria-labelledby="diagnostic-title">
    <div class="section-head">
      <div><p class="eyebrow">SECTION 05 // WORLD DIAGNOSTIC</p><h2 id="diagnostic-title">13 房诊断拓扑与截面图</h2></div>
      <div class="section-meta"><span class="chip chip--green">${diagErrors} ERR / ${diagWarnings} WARN</span><span class="chip">docs/m3-world-diagnostic.svg</span></div>
    </div>
    <div class="panel diag-panel">
      <div class="diag-toolbar">
        <div class="diag-info"><b>16×3 拓扑 · 13 房 · 截面与可达图</b><small>在画布内滚动查看；缩放仅改变白板内显示尺寸</small></div>
        <div class="zoom-controls" role="group" aria-label="诊断图缩放">
          <button class="filter-btn" type="button" data-zoom="out" aria-pressed="false">− 缩小</button>
          <button class="filter-btn is-active" type="button" data-zoom="fit" aria-pressed="true">适应宽度</button>
          <button class="filter-btn" type="button" data-zoom="in" aria-pressed="false">放大 +</button>
          <span class="zoom-label" data-zoom-label>100%</span>
        </div>
      </div>
      <div class="diag-viewport" tabindex="0" aria-label="可滚动的 M3 世界诊断图">
        <div class="diag-canvas" style="--zoom:1">
${inlineSvg}
        </div>
      </div>
    </div>
  </section>

  <footer class="footer">
    <span>M3 GAME BIBLE // generated by <code>scripts/build-m3-bible.mjs</code></span>
    <span>SOURCE: <code>docs/m3-world-diagnostic.svg</code> + <code>docs/M3_GAME_BIBLE.md</code> · 零外部 CDN</span>
  </footer>
</main>

<script>
(function () {
  var setPressed = function (buttons, active) {
    buttons.forEach(function (button) {
      var on = button === active;
      button.classList.toggle('is-active', on);
      button.setAttribute('aria-pressed', String(on));
    });
  };

  var statusButtons = Array.prototype.slice.call(document.querySelectorAll('[data-status-filter]'));
  var statusCards = Array.prototype.slice.call(document.querySelectorAll('.status-card'));
  var statusCols = Array.prototype.slice.call(document.querySelectorAll('.status-col'));
  statusButtons.forEach(function (button) {
    button.addEventListener('click', function () {
      var filter = button.getAttribute('data-status-filter');
      setPressed(statusButtons, button);
      statusCards.forEach(function (card) {
        card.hidden = filter !== 'all' && card.getAttribute('data-state') !== filter;
      });
      statusCols.forEach(function (col) {
        col.hidden = filter !== 'all' && col.getAttribute('data-state') !== filter;
      });
    });
  });

  var zoneButtons = Array.prototype.slice.call(document.querySelectorAll('[data-zone-filter]'));
  var zoneRows = Array.prototype.slice.call(document.querySelectorAll('.bay-table tbody tr'));
  zoneButtons.forEach(function (button) {
    button.addEventListener('click', function () {
      var zone = button.getAttribute('data-zone-filter');
      setPressed(zoneButtons, button);
      zoneRows.forEach(function (row) {
        row.hidden = zone !== 'all' && row.getAttribute('data-zone') !== zone;
      });
    });
  });

  var audios = Array.prototype.slice.call(document.querySelectorAll('audio'));
  audios.forEach(function (audio) {
    audio.addEventListener('play', function () {
      audios.forEach(function (other) {
        if (other !== audio && !other.paused) other.pause();
      });
    });
  });

  var zoom = 1;
  var canvas = document.querySelector('.diag-canvas');
  var zoomLabel = document.querySelector('[data-zoom-label]');
  var zoomButtons = Array.prototype.slice.call(document.querySelectorAll('[data-zoom]'));
  var applyZoom = function () {
    canvas.style.setProperty('--zoom', zoom.toFixed(2));
    zoomLabel.textContent = Math.round(zoom * 100) + '%';
    zoomButtons.forEach(function (button) {
      var action = button.getAttribute('data-zoom');
      var on = action === 'fit' && zoom === 1;
      button.classList.toggle('is-active', on);
      button.setAttribute('aria-pressed', String(on));
    });
  };
  zoomButtons.forEach(function (button) {
    button.addEventListener('click', function () {
      var action = button.getAttribute('data-zoom');
      if (action === 'in') zoom = Math.min(2.5, zoom + 0.25);
      else if (action === 'out') zoom = Math.max(1, zoom - 0.25);
      else zoom = 1;
      applyZoom();
    });
  });
  applyZoom();
})();
</script>
</body>
</html>
`;

writeFileSync(outPath, html, 'utf8');
console.log(
  `[build-m3-bible] wrote ${outPath} (${Buffer.byteLength(html, 'utf8')} bytes, ${html.split('\n').length} lines)`,
);
