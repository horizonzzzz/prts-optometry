export type StorySpeaker = 'elysium' | 'thorns' | 'kaltsit' | 'doctor' | 'prts' | 'closure' | 'priestess' | 'mon3tr';

export type StoryLine = Readonly<{
  id: string;
  speaker: StorySpeaker;
  speakerName: string;
  speakerCode: string;
  text: string;
  durationMs: number;
}>;

export type StoryTriggerKey =
  | 'start' | 'elysium_near' | 'elysium_rescue' | 'thorns_cameo' | 'decoy_trap' | 'goal_doctor'
  | 'invisible_trap' | 'checkpoint' | 'closure_near' | 'closure_gift' | 'closure_shop_buy' | 'radar_signal' | 'falling_trap'
  | 'sunlit_deck' | 'fake_doctor' | 'originite_pickup' | 'sanity_pickup'
  | 'greenhouse_enter' | 'training_enter' | 'pipeway_enter' | 'command_enter'
  | 'prts_core_enter' | 'prts_core_scare'
  | 'prts_boss_start' | 'prts_boss_phase2' | 'prts_boss_phase3' | 'prts_boss_defeat'
  | 'drop_floor_prank' | 'killer_prop_prank' | 'popup_spike_prank' | 'flying_spike_prank'
  | 'bomb_slug_prank' | 'drone_deflect_prank'
  | 'mimic_crate_wake' | 'runaway_sanity_flee' | 'runaway_sanity_catch'
  | 'fake_cp_trapped' | 'fake_cp_exposed'
  | 'chase_start' | 'chase_caught';

const SPEAKERS: Readonly<Record<StorySpeaker, Readonly<{ name: string; code: string }>>> = {
  elysium: { name: '极境', code: 'ELYSIUM' },
  thorns: { name: '棘刺', code: 'THORNS' },
  kaltsit: { name: '凯尔希', code: "KAL'TSIT" },
  doctor: { name: '博士', code: 'DOCTOR' },
  prts: { name: 'PRTS', code: 'PRTS' },
  closure: { name: '可露希尔', code: 'CLOSURE' },
  priestess: { name: '普瑞赛斯', code: 'PRIESTESS' },
  mon3tr: { name: 'Mon3tr', code: 'MON3TR' },
};

const line = (id: string, speaker: StorySpeaker, text: string, durationMs: number): StoryLine => ({
  id,
  speaker,
  speakerName: SPEAKERS[speaker].name,
  speakerCode: SPEAKERS[speaker].code,
  text,
  durationMs,
});

export type AbilityUnlockId = 'double_jump' | 'dash' | 'destreza';

export type AbilityUnlockDef = Readonly<{
  id: AbilityUnlockId;
  code: string;
  badge: string;
  title: string;
  effect: string;
  keys: readonly string[];
  accent: 'cyan' | 'rose' | 'gold';
  speaker: Extract<StorySpeaker, 'elysium' | 'closure' | 'thorns'>;
}>;

export const ABILITY_UNLOCKS: Readonly<Record<AbilityUnlockId, AbilityUnlockDef>> = {
  double_jump: {
    id: 'double_jump',
    code: 'MODULE ONLINE // 01',
    badge: '新能力解锁',
    title: '二段跳',
    effect: '极境信号推进模块已接入 · 空中可再次跃起',
    keys: ['空中按 空格 / Z / ↑', '触屏右下角「跳跃」'],
    accent: 'cyan',
    speaker: 'elysium',
  },
  dash: {
    id: 'dash',
    code: 'MODULE ONLINE // 02',
    badge: '新能力解锁',
    title: '工程冲刺',
    effect: '可露希尔推进器已装载 · 高速突进跨越宽阔断崖',
    keys: ['按 Shift / K / X', '触屏右下角「冲刺」'],
    accent: 'rose',
    speaker: 'closure',
  },
  destreza: {
    id: 'destreza',
    code: 'MODULE ONLINE // 03',
    badge: '秘技领悟',
    title: '至高之术',
    effect: '生命上限 +1 · 护盾 +1 · 冲刺冷却缩短且冲刺期间无敌',
    keys: ['冲刺冷却提速', '冲刺期间无敌'],
    accent: 'gold',
    speaker: 'thorns',
  },
};

export const STORY_TRIGGERS: Readonly<Record<StoryTriggerKey, readonly StoryLine[]>> = {
  start: [
    line('start-1', 'kaltsit', 'Mon3tr，马上返回医务室。', 2400),
  ],
  elysium_near: [
    line('elysium-near-1', 'elysium', '喂！别乱看了，先救帅哥！', 2400),
  ],
  elysium_rescue: [
    line('elysium-rescue-1', 'elysium', '谢了！推进模块借你，空中能再蹬一脚！', 2600),
  ],
  thorns_cameo: [
    line('thorns-cameo-1', 'thorns', '至高之术借你，冲刺时能穿过一切。', 2800),
  ],
  closure_near: [
    line('closure-near-1', 'closure', '哟，凯尔希家的小猫来进货啦？', 2300),
    line('closure-near-2', 'mon3tr', '我才不是小猫！零件给我打个折。', 2400),
  ],
  closure_gift: [
    line('closure-gift-1', 'closure', '冲刺推进器送你啦！', 2500),
    line('closure-gift-2', 'mon3tr', '总算有件靠谱装备……', 2500),
  ],
  closure_shop_buy: [
    line('closure-shop-buy-1', 'mon3tr', '装备收下了。要是劣质货，我立刻回来拆店。', 2300),
    line('closure-shop-buy-2', 'closure', '放心！本店出品童叟无欺，出门概不退换~', 2400),
  ],
  radar_signal: [
    line('radar-signal-1', 'prts', '警告：下层货舱左侧检测到未登记异常信号源。', 2500),
    line('radar-signal-2', 'mon3tr', '左下的房间好像有什么动静。', 2300),
  ],
  decoy_trap: [
    line('decoy-trap-1', 'prts', '警告：该地板涉嫌偷工减料。', 2000),
  ],
  invisible_trap: [
    line('invisible-trap-1', 'closure', '噗，中了本店防猫空气砖！', 2200),
    line('invisible-trap-2', 'mon3tr', '可露希尔！！下回我要把你柜台拆了！', 2300),
  ],
  falling_trap: [
    line('falling-trap-1', 'prts', '头顶违章吊梁脱落！', 2000),
  ],
  checkpoint: [
    line('checkpoint-1', 'prts', 'PRTS 信标已同步：状态补满，已接入舰内折跃。', 2200),
  ],
  greenhouse_enter: [
    line('greenhouse-enter-1', 'kaltsit', '不许啃温室里的源石草。', 2400),
  ],
  training_enter: [
    line('training-enter-1', 'thorns', '想学至高之术？先跳过这排板。', 2500),
  ],
  pipeway_enter: [
    line('pipeway-enter-1', 'prts', '蒸汽管廊：请勿在此晾干员制服。', 2400),
  ],
  command_enter: [
    line('command-enter-1', 'kaltsit', '舰桥重地，禁止追逐舰猫拍照。', 2400),
  ],
  prts_core_enter: [
    line('prts-core-enter-1', 'prts', '……未授权访问底层核心。建议立刻折返。', 2500),
  ],
  prts_core_scare: [
    line('prts-core-scare-1', 'priestess', '……小东西，别乱碰我的终端。', 2600),
    line('prts-core-scare-2', 'kaltsit', 'Mon3tr！立刻撤离底层核心区！', 2400),
  ],
  prts_boss_start: [
    line('prts-boss-start-1', 'prts', '底层防卫协议启动。清除未授权接入单元。', 2500),
    line('prts-boss-start-2', 'mon3tr', '那个黑菱形活过来了？！来吧，别以为我怕你！', 2500),
  ],
  prts_boss_phase2: [
    line('prts-boss-p2-1', 'prts', '逻辑重构完成。展开高密度源石弹幕阵列。', 2400),
    line('prts-boss-p2-2', 'mon3tr', '好密……挑青白色的光球劈回去砸它！', 2400),
  ],
  prts_boss_phase3: [
    line('prts-boss-p3-1', 'priestess', '……乱序覆写。你逃不出这片深渊。', 2500),
    line('prts-boss-p3-2', 'mon3tr', '少吓唬猫了！看我一爪子把你拍静音！', 2400),
  ],
  prts_boss_defeat: [
    line('prts-boss-defeat-1', 'prts', '……连接中断。核心阵列进入休眠。', 2400),
    line('prts-boss-defeat-2', 'mon3tr', '呼……赢了！等等，宝箱和龙门币呢？！', 2500),
  ],
  sunlit_deck: [
    line('sunlit-deck-1', 'prts', '已出舱，阳光良好，高空逆风预警。', 2400),
  ],
  fake_doctor: [
    line('fake-doctor-1', 'closure', '哈哈，博士等身立牌附赠弹簧拳套！惊喜吗？', 2400),
    line('fake-doctor-2', 'mon3tr', '唔……痛死了！可露希尔你绝对是公报私仇！', 2400),
    line('fake-doctor-3', 'doctor', '……别跟立牌较劲了，我在前面！', 2200),
  ],
  originite_pickup: [
    line('originite-pickup-1', 'closure', '喂！那是我的私房源石！', 2200),
    line('originite-pickup-2', 'mon3tr', '放甲板上就是无主之物，我替博士保管了。', 2300),
  ],
  sanity_pickup: [
    line('sanity-pickup-1', 'prts', '应急理智顶液，一口回神。', 2000),
  ],
  goal_doctor: [
    line('goal-doctor-1', 'doctor', '成功冲进逃生舱！……不过先把我放下来。', 2400),
    line('goal-doctor-2', 'kaltsit', '……下回体检时间加倍。', 2400),
  ],
  drop_floor_prank: [
    line('drop-floor-1', 'closure', '哎呀，那块甲板的螺丝我忘拧紧了！', 2200),
  ],
  killer_prop_prank: [
    line('killer-prop-1', 'prts', '提示：标着 SAFE 的牌子通常最不安全。', 2300),
  ],
  popup_spike_prank: [
    line('popup-spike-1', 'closure', '天上掉的龙门币哪有白捡的道理~', 2200),
  ],
  flying_spike_prank: [
    line('flying-spike-1', 'prts', '侦测到高速违章飞刺，请注意低头。', 2200),
  ],
  bomb_slug_prank: [
    line('bomb-slug-1', 'kaltsit', '那是高能源石虫。趁它红温把它拍远点。', 2400),
  ],
  drone_deflect_prank: [
    line('drone-deflect-1', 'closure', '喂！别把能量弹拍回来砸坏我的试用机啊！', 2400),
  ],
  mimic_crate_wake: [
    line('mimic-crate-1', 'closure', '哈哈！长腿源石箱咬猫啦！砍碎有赏！', 2300),
    line('mimic-crate-2', 'mon3tr', '补给箱怎么长脚了？！给我站住别咬尾巴！', 2300),
  ],
  runaway_sanity_flee: [
    line('runaway-sanity-1', 'prts', '警报：应急理智顶液自行逃逸，请立即拦截！', 2400),
  ],
  runaway_sanity_catch: [
    line('runaway-sanity-2', 'doctor', '……连理智液都要抓着喝吗？', 2200),
  ],
  fake_cp_trapped: [
    line('fake-cp-1', 'closure', '哈哈那是 THRM-EX 伪装的信标！热情升空！', 2400),
  ],
  fake_cp_exposed: [
    line('fake-cp-2', 'closure', '哇，THRM-EX 伪装信标被你一爪识破了！', 2400),
  ],
  chase_start: [
    line('chase-start-1', 'doctor', '快跑！凯尔希提着体检表追上来了！', 2400),
    line('chase-start-2', 'kaltsit', 'Mon3tr，博士，你们俩今天谁也别想溜。', 2500),
  ],
  chase_caught: [
    line('chase-caught-1', 'kaltsit', '抓到了。给我老实站好，别再乱跑。', 2200),
  ],
};

export const MON3TR_HURT_LINES: readonly StoryLine[] = [
  line('mon3tr-hurt-1', 'mon3tr', '嗷！好痛……我的爪子差点磕掉一块！', 2200),
  line('mon3tr-hurt-2', 'mon3tr', '嘶——谁设计的罗德岛甲板！', 2300),
  line('mon3tr-hurt-3', 'mon3tr', '痛痛痛！', 2300),
  line('mon3tr-hurt-4', 'mon3tr', '可恶……爪子滑了一下。', 2200),
];

export const MON3TR_SHIELD_BREAK_LINES: readonly StoryLine[] = [
  line('mon3tr-shield-1', 'mon3tr', '还好有护盾顶着……爪子都震麻了！', 2200),
  line('mon3tr-shield-2', 'mon3tr', '护盾碎了！到底是谁把机关装在这种地方！', 2300),
];

export const MON3TR_LOW_HP_LINE: StoryLine = line(
  'mon3tr-lowhp-1',
  'mon3tr',
  '嘶……再挨一下真要被凯尔希拎回去了！',
  2300,
);

export const MON3TR_HURT_COOLDOWN_MS = 5500;

export type StoryEntry = Readonly<{ line: StoryLine; startsAt: number; endsAt: number }>;

export type StoryFeed = Readonly<{
  triggered: readonly StoryTriggerKey[];
  entries: readonly StoryEntry[];
  lastHurtAtMs?: number;
  hurtCount?: number;
}>;

export function createStoryFeed(): StoryFeed {
  return { triggered: [], entries: [] };
}

/** 同一 triggerKey 本轮只触发一次；多段台词按队列顺延，避免互相覆盖。 */
export function triggerStory(feed: StoryFeed, triggerKey: StoryTriggerKey, nowMs: number): StoryFeed {
  if (feed.triggered.includes(triggerKey)) return feed;
  let cursor = feed.entries.reduce((latest, entry) => Math.max(latest, entry.endsAt), nowMs);
  const added = STORY_TRIGGERS[triggerKey].map((storyLine) => {
    const startsAt = cursor;
    cursor += storyLine.durationMs;
    return { line: storyLine, startsAt, endsAt: cursor };
  });
  return {
    ...feed,
    triggered: [...feed.triggered, triggerKey],
    entries: [...feed.entries, ...added],
  };
}

/**
 * M3 受伤/破盾时的 Mon3tr 吐槽台词：
 * - 不打断正在播放的主线/整活剧情台词
 * - 带 5.5s 冷却避免连续受击刷屏
 */
export function triggerMon3trHurtLine(
  feed: StoryFeed,
  opts: Readonly<{ absorbedByShield: boolean; hpAfter: number }>,
  nowMs: number,
): StoryFeed {
  if (getActiveStoryLine(feed, nowMs)) return feed;
  if (feed.lastHurtAtMs !== undefined && nowMs - feed.lastHurtAtMs < MON3TR_HURT_COOLDOWN_MS) {
    return feed;
  }
  const seq = feed.hurtCount ?? 0;
  const base = opts.absorbedByShield
    ? MON3TR_SHIELD_BREAK_LINES[seq % MON3TR_SHIELD_BREAK_LINES.length]
    : opts.hpAfter <= 1
      ? MON3TR_LOW_HP_LINE
      : MON3TR_HURT_LINES[seq % MON3TR_HURT_LINES.length];
  const dynamicLine: StoryLine = { ...base, id: `${base.id}-${Math.round(nowMs)}` };
  return {
    ...feed,
    entries: [...feed.entries, { line: dynamicLine, startsAt: nowMs, endsAt: nowMs + dynamicLine.durationMs }],
    lastHurtAtMs: nowMs,
    hurtCount: seq + 1,
  };
}

export function getActiveStoryLine(feed: StoryFeed, nowMs: number): StoryLine | undefined {
  for (let index = feed.entries.length - 1; index >= 0; index -= 1) {
    const entry = feed.entries[index];
    if (nowMs >= entry.startsAt && nowMs < entry.endsAt) return entry.line;
  }
  return undefined;
}
