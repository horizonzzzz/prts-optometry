export type StorySpeaker = 'elysium' | 'thorns' | 'kaltsit' | 'doctor' | 'prts' | 'closure' | 'priestess';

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
  | 'invisible_trap' | 'checkpoint' | 'closure_near' | 'closure_gift' | 'falling_trap'
  | 'sunlit_deck' | 'fake_doctor' | 'originite_pickup' | 'sanity_pickup'
  | 'greenhouse_enter' | 'training_enter' | 'pipeway_enter' | 'command_enter'
  | 'prts_core_enter' | 'prts_core_scare'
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
};

const line = (id: string, speaker: StorySpeaker, text: string, durationMs: number): StoryLine => ({
  id,
  speaker,
  speakerName: SPEAKERS[speaker].name,
  speakerCode: SPEAKERS[speaker].code,
  text,
  durationMs,
});

export const STORY_TRIGGERS: Readonly<Record<StoryTriggerKey, readonly StoryLine[]>> = {
  start: [
    line('start-1', 'kaltsit', 'M3，三秒内回医务室。', 2400),
  ],
  elysium_near: [
    line('elysium-near-1', 'elysium', '喂！别看天线了，先救帅哥！', 2400),
  ],
  elysium_rescue: [
    line('elysium-rescue-1', 'elysium', '谢了！二段跳借你，别踩天线！', 2600),
  ],
  thorns_cameo: [
    line('thorns-cameo-1', 'thorns', '极境挂那像断网的塔。至高之术借你，血厚冲快点。', 2800),
  ],
  closure_near: [
    line('closure-near-1', 'closure', '哟，凯尔希家的小猫来进货啦？', 2300),
  ],
  closure_gift: [
    line('closure-gift-1', 'closure', '冲刺器送你！Shift/K/X 冲，按 E 逛店~', 2800),
  ],
  decoy_trap: [
    line('decoy-trap-1', 'prts', '警告：该地板涉嫌偷工减料。', 2000),
  ],
  invisible_trap: [
    line('invisible-trap-1', 'closure', '噗，中了本店防猫空气砖！', 2200),
  ],
  falling_trap: [
    line('falling-trap-1', 'prts', '头顶违章吊梁脱落！', 2000),
  ],
  checkpoint: [
    line('checkpoint-1', 'prts', '定位已存，凯尔希只拎回这里。', 2200),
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
    line('prts-core-scare-2', 'kaltsit', 'M3！立刻撤离底层核心区！', 2400),
  ],
  sunlit_deck: [
    line('sunlit-deck-1', 'prts', '已出舱，阳光良好，高空逆风预警。', 2400),
  ],
  fake_doctor: [
    line('fake-doctor-1', 'closure', '哈哈，那是博士等身立牌！', 2200),
    line('fake-doctor-2', 'doctor', '……真人在前面挂着！', 2200),
  ],
  originite_pickup: [
    line('originite-pickup-1', 'closure', '喂！那是我的私房源石！', 2200),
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
    line('drone-deflect-1', 'closure', '喂！别把我的试用版无人机弹反报废啊！', 2400),
  ],
  mimic_crate_wake: [
    line('mimic-crate-1', 'closure', '哈哈！长腿源石箱咬猫啦！砍碎有赏！', 2300),
  ],
  runaway_sanity_flee: [
    line('runaway-sanity-1', 'prts', '应急理智顶液长腿跑了！快冲刺或挥爪抓它！', 2400),
  ],
  runaway_sanity_catch: [
    line('runaway-sanity-2', 'doctor', '……连理智液都要抓着喝吗？', 2200),
  ],
  fake_cp_trapped: [
    line('fake-cp-1', 'closure', '哈哈那是 THRM-EX 假扮的检查点！热情升空！', 2400),
  ],
  fake_cp_exposed: [
    line('fake-cp-2', 'closure', '哇，THRM-EX 伪装检查点居然被你先手砍穿了！', 2400),
  ],
  chase_start: [
    line('chase-start-1', 'doctor', '快跑！凯尔希提着体检表追上来了！', 2400),
    line('chase-start-2', 'kaltsit', 'M3，博士，你们俩今天谁也别想溜。', 2500),
  ],
  chase_caught: [
    line('chase-caught-1', 'kaltsit', '抓到了。回到逃脱通道起点重跑。', 2200),
  ],
};

export type StoryEntry = Readonly<{ line: StoryLine; startsAt: number; endsAt: number }>;

export type StoryFeed = Readonly<{
  triggered: readonly StoryTriggerKey[];
  entries: readonly StoryEntry[];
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
    triggered: [...feed.triggered, triggerKey],
    entries: [...feed.entries, ...added],
  };
}

export function getActiveStoryLine(feed: StoryFeed, nowMs: number): StoryLine | undefined {
  for (let index = feed.entries.length - 1; index >= 0; index -= 1) {
    const entry = feed.entries[index];
    if (nowMs >= entry.startsAt && nowMs < entry.endsAt) return entry.line;
  }
  return undefined;
}
