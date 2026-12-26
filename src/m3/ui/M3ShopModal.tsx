import { useState } from 'react';
import type { Run } from '../core/progress';
import {
  canBuyShopItem,
  SHOP_CATALOG,
  type ShopItemDef,
  type ShopItemIcon,
  type ShopItemId,
  type ShopPurchaseResult,
} from '../core/shop';
import itemLmdIcon from '../../../assets/m3/item-lmd.png?inline';
import shopArmorPlateIcon from '../../../assets/m3/shop-armor-plate.png?inline';
import shopClawAmpIcon from '../../../assets/m3/shop-claw-amp.png?inline';
import shopClawHasteIcon from '../../../assets/m3/shop-claw-haste.png?inline';
import shopClawReachIcon from '../../../assets/m3/shop-claw-reach.png?inline';
import shopPrtsRadarIcon from '../../../assets/m3/shop-prts-radar.png?inline';
import shopSanityIcon from '../../../assets/m3/shop-sanity.png?inline';
import shopShieldCapIcon from '../../../assets/m3/shop-shield-cap.png?inline';
import shopWindBootsIcon from '../../../assets/m3/shop-wind-boots.png?inline';
import portraitClosure from '../../../assets/m3/portrait-closure.png?inline';
import portraitMon3tr from '../../../assets/m3/portrait-mon3tr.png?inline';

const ITEM_ICONS: Readonly<Record<ShopItemIcon, string>> = {
  sanity: shopSanityIcon,
  shield_cap: shopShieldCapIcon,
  prts_radar: shopPrtsRadarIcon,
  wind_boots: shopWindBootsIcon,
  claw_amp: shopClawAmpIcon,
  claw_reach: shopClawReachIcon,
  claw_haste: shopClawHasteIcon,
  armor_plate: shopArmorPlateIcon,
};

export type M3ShopModalProps = Readonly<{
  run: Run;
  onBuy: (itemId: ShopItemId) => ShopPurchaseResult;
  onClose: () => void;
}>;

export function M3ShopModal({ run, onBuy, onClose }: M3ShopModalProps) {
  const [quip, setQuip] = useState('欢迎光临采购部！全是友情价龙门币，绝不坑猫~');
  const [mon3trReply, setMon3trReply] = useState('先把标价牌翻过来给我看清楚再说。');

  function handleBuy(item: ShopItemDef) {
    const res = onBuy(item.id);
    if (res.bought) {
      setQuip(`【${item.name}】装好啦！发票已经自动抄送博士~`);
      setMon3trReply('……你敢抄送凯尔希试试看？');
      return;
    }
    if (res.reason === 'insufficient_lmd') {
      setQuip('龙门币不够哦！去岔路和管道间翻翻补给箱再来~');
      setMon3trReply('啧，等我攒够了再来扫货，不许涨价。');
    } else if (res.reason === 'full_vitals') {
      setQuip('血量和护盾都满着呢，留着龙门币买装备吧！');
      setMon3trReply('状态好得很，根本用不着多喝。');
    } else {
      setQuip('这件你已经装上啦，等我进新货再通知你！');
      setMon3trReply('行吧，有厉害的新零件记得留给我。');
    }
  }

  return (
    <div className="m3-overlay m3-shop-modal" role="dialog" aria-modal="true" aria-label="可露希尔采购部商店">
      <div className="m3-overlay__panel m3-shop-modal__panel">
        <div className="m3-shop-modal__head">
          <div className="m3-shop-modal__keeper">
            <img src={portraitClosure} alt="" aria-hidden="true" className="m3-shop-modal__portrait" />
            <div>
              <span className="m3-eyebrow">CLOSURE // PROCUREMENT TERMINAL</span>
              <h2>可露希尔采购部</h2>
              <p className="m3-shop-modal__quip">{quip}</p>
            </div>
          </div>
          <div className="m3-shop-modal__right">
            <span className="m3-chip m3-chip--lmd m3-shop-modal__balance">
              <img src={itemLmdIcon} alt="" className="m3-vitals__icon" />
              {run.lmd} LMD
            </span>
            <button type="button" className="m3-action m3-action--ghost m3-map-modal__close" onClick={onClose}>
              离开 (E)
            </button>
          </div>
        </div>

        <div className="m3-shop-modal__mon3tr" aria-live="polite">
          <img src={portraitMon3tr} alt="" aria-hidden="true" className="m3-shop-modal__mon3tr-portrait" />
          <div className="m3-shop-modal__mon3tr-body">
            <span className="m3-shop-modal__mon3tr-tag">MON3TR // 回应</span>
            <p>{mon3trReply}</p>
          </div>
        </div>

        <div className="m3-shop-grid">
          {SHOP_CATALOG.map((item) => {
            const check = canBuyShopItem(run, item.id);
            const owned = !item.repeatable && run.purchasedShopItems.includes(item.id);
            let btnLabel = `${item.price} LMD 购买`;
            if (owned) btnLabel = '已装配';
            else if (check.reason === 'full_vitals') btnLabel = '状态已满';
            else if (check.reason === 'insufficient_lmd') btnLabel = `${item.price} LMD（不足）`;

            return (
              <article key={item.id} className={`m3-shop-card ${owned ? 'm3-shop-card--owned' : ''}`}>
                <div className="m3-shop-card__top">
                  <img src={ITEM_ICONS[item.icon]} alt="" aria-hidden="true" className="m3-shop-card__icon" />
                  <div className="m3-shop-card__title">
                    <span className="m3-shop-card__code">{item.code}</span>
                    <strong>{item.name}</strong>
                  </div>
                </div>
                <p className="m3-shop-card__desc">{item.desc}</p>
                <button
                  type="button"
                  className={`m3-shop-card__btn ${check.ok ? 'm3-shop-card__btn--ready' : ''}`}
                  disabled={!check.ok}
                  onClick={() => handleBuy(item)}
                >
                  {btnLabel}
                </button>
              </article>
            );
          })}
        </div>
      </div>
    </div>
  );
}
