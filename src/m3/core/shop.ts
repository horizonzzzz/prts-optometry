import type { Run } from './progress';

export type ShopItemId =
  | 'emergency_potion'
  | 'armor_plate'
  | 'shield_capacitor'
  | 'prts_radar'
  | 'wind_boots'
  | 'claw_amp'
  | 'claw_reach'
  | 'claw_haste';

export type ShopItemIcon =
  | 'sanity'
  | 'shield_cap'
  | 'prts_radar'
  | 'wind_boots'
  | 'claw_amp'
  | 'claw_reach'
  | 'claw_haste'
  | 'armor_plate';

export type ShopItemDef = Readonly<{
  id: ShopItemId;
  name: string;
  code: string;
  desc: string;
  price: number;
  repeatable: boolean;
  icon: ShopItemIcon;
}>;

export const SHOP_CATALOG: readonly ShopItemDef[] = [
  {
    id: 'emergency_potion', name: '绝不长腿的真理智液', code: 'SANITY-MAX',
    desc: '可露希尔打包票不会逃跑：立即回满生命，满血补 1 层护盾', price: 120, repeatable: true, icon: 'sanity',
  },
  {
    id: 'shield_capacitor', name: '护盾扩容电容', code: 'SHIELD-CAP',
    desc: '护盾上限升至 3 并立刻补齐 2 层护盾，抵御突发撞击与意外伤害', price: 260, repeatable: false, icon: 'shield_cap',
  },
  {
    id: 'prts_radar', name: 'PRTS 舰内探矿芯片', code: 'PRTS-SCAN',
    desc: '战术地图永久标出全舰已登记区域，并捕捉隐藏房间的异常信号', price: 200, repeatable: false, icon: 'prts_radar',
  },
  {
    id: 'wind_boots', name: '磁力防滑猫爪靴', code: 'MAG-PAWS',
    desc: '跑速 +15%，高空逆风与输送带阻力减半，甲板疾驰更稳', price: 260, repeatable: false, icon: 'wind_boots',
  },
  {
    id: 'claw_amp', name: '源石晶爪增幅器', code: 'CLAW-AMP',
    desc: '猫爪挥击与下劈伤害 +1，普通敌人一击放倒，压制核心更快', price: 280, repeatable: false, icon: 'claw_amp',
  },
  {
    id: 'claw_reach', name: '晶簇延伸刃', code: 'CLAW-EXT',
    desc: '猫爪挥击与下劈范围与爪光同步扩大 45%，近身拼刀更安全', price: 260, repeatable: false, icon: 'claw_reach',
  },
  {
    id: 'claw_haste', name: '高频神经伺服', code: 'CLAW-SPD',
    desc: '挥爪冷却间隔减半，高频连劈与弹反能量弹更跟手', price: 240, repeatable: false, icon: 'claw_haste',
  },
];

const EXTRA_LEGACY_ITEMS: Readonly<Partial<Record<ShopItemId, ShopItemDef>>> = {
  armor_plate: {
    id: 'armor_plate', name: '罗德岛防弹甲板', code: 'ARMOR-MK2',
    desc: '最大生命永久 +1，并立刻回复 1 点生命', price: 250, repeatable: false, icon: 'armor_plate',
  },
};

export function getShopItem(id: ShopItemId): ShopItemDef {
  const item = SHOP_CATALOG.find((entry) => entry.id === id) ?? EXTRA_LEGACY_ITEMS[id];
  if (!item) throw new Error(`未知商店商品：${id}`);
  return item;
}

export type ShopCheck = Readonly<{ ok: boolean; reason?: 'already_owned' | 'insufficient_lmd' | 'full_vitals' }>;

export function canBuyShopItem(run: Run, itemId: ShopItemId): ShopCheck {
  const item = getShopItem(itemId);
  if (!item.repeatable && run.purchasedShopItems.includes(itemId)) {
    return { ok: false, reason: 'already_owned' };
  }
  if (itemId === 'emergency_potion' && run.hp >= run.maxHp && run.shield >= run.maxShield) {
    return { ok: false, reason: 'full_vitals' };
  }
  if (run.lmd < item.price) return { ok: false, reason: 'insufficient_lmd' };
  return { ok: true };
}

export type ShopPurchaseResult = Readonly<{
  run: Run;
  bought: boolean;
  reason?: 'already_owned' | 'insufficient_lmd' | 'full_vitals';
}>;

export function buyShopItem(run: Run, itemId: ShopItemId): ShopPurchaseResult {
  const check = canBuyShopItem(run, itemId);
  if (!check.ok) return { run, bought: false, reason: check.reason };
  const item = getShopItem(itemId);
  const purchasedShopItems = item.repeatable
    ? run.purchasedShopItems
    : [...run.purchasedShopItems, itemId];
  const base: Run = { ...run, lmd: run.lmd - item.price, purchasedShopItems };
  switch (itemId) {
    case 'emergency_potion':
      return {
        run: run.hp < run.maxHp
          ? { ...base, hp: run.maxHp }
          : { ...base, shield: Math.min(run.maxShield, run.shield + 1) },
        bought: true,
      };
    case 'armor_plate':
      return {
        run: { ...base, maxHp: run.maxHp + 1, hp: Math.min(run.maxHp + 1, run.hp + 1) },
        bought: true,
      };
    case 'shield_capacitor': {
      const maxShield = Math.max(run.maxShield, 3);
      return {
        run: { ...base, maxShield, shield: Math.min(maxShield, run.shield + 2) },
        bought: true,
      };
    }
    case 'prts_radar':
      return { run: { ...base, hasRadar: true }, bought: true };
    case 'wind_boots':
      return { run: { ...base, hasWindBoots: true }, bought: true };
    case 'claw_amp':
      return { run: { ...base, hasClawAmp: true }, bought: true };
    case 'claw_reach':
      return { run: { ...base, hasClawReach: true }, bought: true };
    case 'claw_haste':
      return { run: { ...base, hasClawHaste: true }, bought: true };
  }
}
