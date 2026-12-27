# AI 素材记录

每张进入仓库的 AI 生成与二次加工素材在此登记。草稿与官方原始参考放在 `assets/ai/_drafts/`，已被 `.gitignore` 忽略，不提交。

## 生成与 3D 渲染素材

| 文件 | 工具 / 模型 | 来源说明 | 生成日期 | 备注 |
|---|---|---|---|---|
| `assets/m3/m3-cat-sheet.png` | Blender 5.3.1 (EEVEE 3D-to-Pixel) | 参照官方四格漫画黑猫 Mon3tr 形象及《明日方舟》Mon3tr 三技能 `Skill_3_Loop` 重制四爪前刺（Row 8，6 帧）与空中四爪下刺 Pogo（Row 9，6 帧）动作帧，背后浮空 4 枚黑曜石+酸绿晶爪展开前扎后回撤；源工程存档于 `assets/blender/m3-cat-skill3-attack.blend` | 2026-12-27 | 48×48×39 帧（10 行 × 6 列 = 288×480），10 组动作，1px `#080C10` 描边 |
| `assets/m3/combat-vfx-sheet.png` | Pillow 半像素硬边绘制 | 参照解包资源 `monstr.ed0d3a`（`M3_02`/`M3_04`/`M3_05`）重绘 6 帧基础四爪前刺/下刺穿刺晶矛（Rows 0–1）与 6 帧「策略：熔毁」金白真伤强化四爪前刺/下刺（Rows 4–5）；无损保留高能源石虫爆炸冲击波与双态能量弹（Rows 2–3） | 2026-12-27 | 64×48×36 格（6 列 × 6 行 = 384×288），1px `#080C10` 描边 |
| `assets/blender/m3-cat-skill3-attack.blend` | Blender 5.3.1 | M3 黑猫三技能背后四爪前刺/下刺可复用 3D 源工程（含黑猫骨架、4 枚独立浮空黑曜石/酸绿晶爪 `BackClaw_UF/UN/LF/LN`、材质与 3/4 正交相机灯光） | 2026-12-27 | 纳入 Git 追踪供后续动作迭代复用 |
| `assets/m3/kaltsit-chase-sheet.png` | Antigravity Nano Banana（参考 PRTS 官方 `Char_003_kalts_echoesofterra.png` 与 `Avg_char_003_kalts_1.png`）+ OpenCV/Pillow 半像素化 | 终章「凯尔希大追捕」手持病历夹板疾驰追捕 4 帧 Q 版精灵表 | 2026-12-26 | 80×80×4 帧（320×80），44 色锁色，1px 深渊钢黑描边 |
| `assets/m3/doctor-chase-sheet.png` | Antigravity Nano Banana（参考 PRTS 官方 `Avg_avg_npc_048.png` 与 `kaltsit-chase-sheet.png` 比例）+ OpenCV/Pillow 半像素化 | 终章「凯尔希大追捕」随行博士慌张按帽狂奔 4 帧 Q 版精灵表 | 2026-12-26 | 80×80×4 帧（320×80），40 色锁色，1px 深渊钢黑描边 |
| `assets/m3/npcs-sheet.png` | Blender 5.3.1 (EEVEE 3D-to-Pixel) | 参照 PRTS 官方立绘校准的极境/棘刺/博士半像素角色帧 | 2026-12-26 | 64×64×12 帧，3 组角色 |
| `assets/m3/npcs-extra-sheet.png` | Blender 5.3.1 (EEVEE 3D-to-Pixel) | 参照 PRTS 可露希尔立绘（含蝠翼无人机）及纸板假博士立牌渲染 | 2026-12-26 | 64×64×8 帧，2 组角色 |
| `assets/m3/bg-rhodes-interior.png` | Antigravity Nano Banana + Pillow 像素化 | 参考 PRTS 罗德岛走廊与下层甲板立绘生成的舰体舱廊内景视差层 | 2026-12-26 | 768×432，64 色锁色 |
| `assets/m3/bg-rhodes-far.png` | Antigravity Nano Banana + Pillow 像素化 | 罗德岛远景舰桥与龙门吊半像素无缝视差层 | 2026-12-26 | 768×432，64 色锁色 |
| `assets/m3/bg-rhodes-mid.png` | Antigravity Nano Banana + Pillow 像素化 | 罗德岛中景货舱立柱与体积光半像素无缝视差层 | 2026-12-26 | 768×272 RGBA，顶部渐隐 |
| `assets/m3/bg-rhodes-sun-far.png` | Antigravity Nano Banana + Pillow 像素化 | 参考 PRTS 罗德岛上层甲板与停机坪立绘生成的露天阳光甲板远景 | 2026-12-26 | 768×432，72 色锁色 |
| `assets/m3/bg-rhodes-greenhouse.png` | Antigravity Nano Banana + Pillow 像素化 | 参考 PRTS 官方 `Avg_bg_bg_rhodesgreenhouse.png` 生成的罗德岛生态植物温室半像素背景 | 2026-12-26 | 768×432，64 色锁色 |
| `assets/m3/bg-rhodes-training.png` | Antigravity Nano Banana + Pillow 像素化 | 参考 PRTS 官方 `Avg_bg_bg_trainingcom.png` 生成的罗德岛战术训练中枢半像素背景 | 2026-12-26 | 768×432，64 色锁色 |
| `assets/m3/recall-kaltsit.png` | Antigravity Nano Banana + Pillow 像素化 | 参考 PRTS 凯尔希立绘与官方四格漫画哭唧唧黑猫 Mon3tr 重绘的纯半像素拎猫回收画面 | 2026-12-26 | 384×288（192×144 整数 2×），96 色锁色 |
| `assets/m3/portrait-*.png` | Antigravity Nano Banana（参考 PRTS 官方立绘） | 5 张 PRTS 通讯条半像素干员头像（极境/棘刺/凯尔希/博士/可露希尔） | 2026-12-26 | 96×96 × 5 张，96 色锁色 |
| `assets/m3/bg-prts-core.png` | Pillow 程序化半像素绘制 | PRTS 底层核心隐藏房间的暗黑棱晶服务器阵列与线缆背景 | 2026-12-26 | 768×432，像素 2× 缩放 |
| `assets/m3/portrait-priestess.png` | Pillow 半像素化 | 基于本仓库 `assets/prts-close.jpg` 制作的普瑞赛斯通讯头像 | 2026-12-26 | 96×96，32 色锁色 |
| `assets/m3/portrait-mon3tr.png` | Pillow 半像素化（源图 PRTS Wiki `立绘_Mon3tr_1.png`） | 基于 PRTS 官方 Mon3tr 精英零立绘胸像裁剪并配深色底与 96 色量化制作的通讯头像 | 2026-12-26 | 96×96，96 色锁色，非商用二创 |
| `assets/m3/priestess-stare.png` | Pillow 半像素化 + 色差扫描线 | 基于本仓库 `assets/prts-close.jpg` 制作的 PRTS 核心隐藏房微恐凝视彩蛋图 | 2026-12-26 | 480×270，40 色锁色 |
| `assets/m3/prts-boss-sheet.png` | Blender 5.3.1 (EEVEE 3D-to-Pixel) + Pillow 半像素化 | 参考 PRTS Wiki `头像_敌人_PRTS，“源代码”.png`、`EP15_meta_observe.png` 与 `Sptheme_ep15_ak.png` 建模的 3D 黑曜石菱形核心 Boss（待机旋转 / 施法展开 / 乱序过载 / 受击与碎裂 4 组动作）；源工程存档于 `assets/blender/prts-boss.blend` | 2026-12-26 | 96×96×24 帧（6 列 × 4 行 = 576×384），48 色锁色，1px 描边 |
| `assets/blender/prts-boss.blend` | Blender 5.3.1 | 底层 PRTS Boss 可复用 3D 源工程（用户留存原档归档） | 2026-12-27 | 纳入 Git 追踪供后续 Boss 动作与特效迭代复用 |

## 网上素材（官方 PRTS Wiki 同人非商用引用）

从 PRTS Wiki 取得并经半像素降采样/色板量化处理后入库的官方道具图标与场景背景，仅用于非商用明日方舟同人体验：

| 文件 | 来源 | 许可 / 性质 | 下载日期 |
|---|---|---|---|
| `assets/m3/bg-rhodes-infirmary.png` | PRTS Wiki `Avg_bg_bg_rhodesinfirmary.png` | 鹰角网络官方游戏背景（半像素化，非商用二创） | 2026-12-26 |
| `assets/m3/bg-rhodes-pipeway.png` | PRTS Wiki `Avg_bg_bg_rhodesengineeringroom.png` / 工程轮机廊 | 鹰角网络官方游戏背景（半像素化，非商用二创） | 2026-12-26 |
| `assets/m3/bg-rhodes-command.png` | PRTS Wiki `Avg_bg_bg_rhodescom.png` | 鹰角网络官方游戏背景（半像素化，非商用二创） | 2026-12-26 |
| `assets/m3/bg-rhodes-workshop.png` | PRTS Wiki `Avg_bg_bg_rhodesengineeringroom.png` | 鹰角网络官方游戏背景（半像素化，非商用二创） | 2026-12-26 |
| `assets/m3/bg-rhodes-cargo.png` | PRTS Wiki `Avg_bg_bg_warehouse_2.png` | 鹰角网络官方游戏背景（半像素化，非商用二创） | 2026-12-26 |
| `assets/m3/item-sanity.png` | PRTS Wiki `道具_应急理智顶液.png` (`https://media.prts.wiki/4/47/...`) | 鹰角网络官方游戏素材（非商用二创） | 2026-12-26 |
| `assets/m3/item-device.png` | PRTS Wiki `道具_全新装置.png` (`https://media.prts.wiki/3/31/...`) | 鹰角网络官方游戏素材（非商用二创） | 2026-12-26 |
| `assets/m3/item-originite.png` | PRTS Wiki `道具_至纯源石.png` (`https://media.prts.wiki/8/8a/...`) | 鹰角网络官方游戏素材（非商用二创） | 2026-12-26 |
| `assets/m3/item-lmd.png` | PRTS Wiki `道具_龙门币.png` | 鹰角网络官方游戏素材（半像素化，非商用二创） | 2026-12-26 |
| `assets/m3/item-orundum.png` | PRTS Wiki `道具_合成玉.png` | 鹰角网络官方游戏素材（半像素化，非商用二创） | 2026-12-26 |
| `assets/m3/shop-sanity.png` | PRTS Wiki `道具_应急理智顶液.png` (`https://media.prts.wiki/4/47/...`) | 鹰角网络官方游戏素材（48×48 64色半像素化，商店「绝不长腿的真理智液」，非商用二创） | 2026-12-26 |
| `assets/m3/shop-shield-cap.png` | PRTS Wiki `收藏品_176.png`（虚空发生器，`https://media.prts.wiki/...`） | 鹰角网络官方集成战略收藏品素材（48×48 64色半像素化，商店「护盾扩容电容」，非商用二创） | 2026-12-26 |
| `assets/m3/shop-prts-radar.png` | PRTS Wiki `收藏品_9.png`（全息粉粉沙盒） | 鹰角网络官方集成战略收藏品素材（48×48 64色半像素化，商店「PRTS 舰内探矿芯片」，非商用二创） | 2026-12-26 |
| `assets/m3/shop-wind-boots.png` | PRTS Wiki `收藏品_173.png`（立体投影仪） | 鹰角网络官方集成战略收藏品素材（48×48 64色半像素化，商店「磁力防滑猫爪靴」，非商用二创） | 2026-12-26 |
| `assets/m3/shop-claw-amp.png` | PRTS Wiki `道具_双极纳米片.png` | 鹰角网络官方游戏材料素材（48×48 64色半像素化，商店「源石晶爪增幅器」，非商用二创） | 2026-12-26 |
| `assets/m3/shop-claw-reach.png` | PRTS Wiki `道具_D32钢.png` | 鹰角网络官方游戏材料素材（48×48 64色半像素化，商店「晶簇延伸刃」，非商用二创） | 2026-12-26 |
| `assets/m3/shop-claw-haste.png` | PRTS Wiki `收藏品_167.png`（倒转的怀表） | 鹰角网络官方集成战略收藏品素材（48×48 64色半像素化，商店「高频神经伺服」，非商用二创） | 2026-12-26 |
| `assets/m3/shop-armor-plate.png` | PRTS Wiki `收藏品_69.png`（防割断纤维背心） | 鹰角网络官方集成战略收藏品素材（48×48 64色半像素化，预留「罗德岛防弹甲板」，非商用二创） | 2026-12-26 |
| `assets/m3/enemies-sheet.png` | PRTS Wiki `头像_敌人_源石虫.png` / `源石虫·β.png` / `高能源石虫.png` / `高能源石虫·α.png` / `立绘_可露希尔_1.png`（原版机械蝙蝠无人机） | 鹰角网络官方游戏素材（GrabCut 抠图 + 半像素量化 + 1px 描边，48×32×16 帧，非商用二创） | 2026-12-26 |
| `assets/m3/mimics-sheet.png` | PRTS Wiki `道具_带框_罗德岛补给箱.png` + `道具_至纯源石.png` / `道具_应急理智顶液.png` / `Char_376_therex_echoesofterra.png`（THRM-EX Q 版） + Blender 5.3.1 (3D 工业机械蜘蛛足与机械小跑靴) | 鹰角网络官方游戏素材（去框半像素化 + 补给箱掀盖箱缝红眼/Blender 3D 机械节肢/理智液机械小跑靴/THRM-EX 推进尾焰，48×48×12 帧，非商用二创） | 2026-12-26 |
| `assets/m3/title-doctor.png` | PRTS Wiki `Avg_avg_npc_048.png` | 鹰角网络官方游戏立绘（半像素降采样 + 量化 + 1px `#0D131A` 描边，65×228，标题画面用，非商用二创） | 2026-12-27 |
| `assets/m3/title-elysium.png` | PRTS Wiki `Avg_char_401_elysm_1.png` | 鹰角网络官方游戏立绘（半像素降采样 + 量化 + 1px `#0D131A` 描边，162×236，标题画面用，非商用二创） | 2026-12-27 |
| `assets/m3/title-m3-cat.png` | 《123罗德岛！？》「凯尔希·思衡托」官方四格漫画黑猫 Mon3tr | 鹰角网络官方四格漫画抠图半像素化（66×76，标题画面底边探头用，非商用二创） | 2026-12-27 |
