# 2027 国际赛事待办清单（17 场）

- 建单日期：**2026-12-14**
- 背景：国际 17 场（大满贯 8 + 候选 1 + 白金标 8）的赛期/报名/官网/历年官网已基本收口，xlsx 已对账。
  剩下的事分四类：**人工浏览器核验（4 项，2026-12-14 全部完成）→ 等官方发布（3 项）→ 库内数据修正（6 条）→ 12 月底入库（4 项）**。

---

## ★ 重点待办：上海第 9 席身份

- [ ] **确认上海马拉松是否为第 9 个大满贯**
  - 现状：官方口径仍是「大满贯候选」。2026-12 已接受第二次关键评估，最早 2027 年入列，但至今没有 AWMM 正式公告。
  - 盯的源头：Abbott World Marathon Majors 官网公告 / 上马官方新闻（shang-ma.com）。
  - 确认前：xlsx 标题保持「已定 8 站 + 候选：上海」，races.json 不打大满贯徽章，不提前改口径。
  - 确认后：① 改 xlsx 标题为九站口径；② 上海按正式大满贯入库；③ 页面徽章与筛选同步。

---

## A. 人工浏览器核验（4 项：✅ 全部完成 2026-12-14）

> 共同原因：官网是 JS 壳或反爬排队页，curl/抓取读不到，必须真实浏览器打开看。
> 2026-12-14：首尔 ✅ / 瓦伦西亚 ✅ / 悉尼 ✅ / 纽约 ✅（内置浏览器穿透 Cloudflare 排队页实读）。

- [x] **纽约马拉松：赛期 2027-11-07** —— ✅ 2026-12-14 完成（内置浏览器实读）
  - 证据：NYRR 马拉松主页倒计时时钟原文 **"November 7, 2027"**（剩 328 天）；run-in-2027 页原文：非保证名额抽签申请期 **February 3-24, 2027**、抽签 **2027-03-03**（含 NYRR 会员二轮抽签）；9+1 保证名额 claim 同为 02-03→02-24，非 NYRR 成绩达标申请 02-03→02-10；慈善伙伴 2027 春公布、国际旅行商 2027 初公布。https://www.nyrr.org/tcsnycmarathon/home
  - 处理：xlsx 撤「待核」，报名开始/截止/抽签三列填实；入库留 D 窗口。

- [x] **首尔马拉松：赛期 2027-03-21** —— ✅ 2026-12-14 完成（官方 IG 直读）
  - 证据：官方 IG @seoul_marathon 2026-08-28 帖原文 `📅 Race Date 2027. 3. 21. (SUN)`、`⏰ Registration Opens 2026. 9. 1. (TUE) 10:00 AM (KST)`；全马 USD 150（净成绩 4:59:59 以内）、10K USD 100。https://www.instagram.com/seoul_marathon/p/DcnDRUeEzmN/
  - 处理：races.json `首尔马拉松-2027` 已有 regStart 2026-09-01，口径一致，无需改；xlsx 撤「待核」（2027-03-21、USD 150/100、无抽签额满即止）。

- [x] **瓦伦西亚马拉松：报名年份** —— ✅ 2026-12-14 完成（官方报名页直读）
  - 证据：官网报名页（2026-12-08 发布）原文：2027 届赛期 **2027-12-05**；老跑者优先 2026-12-10 11:00→12-14 10:59、大众抽签登记 2026-12-15 11:00→12-21 10:59（Peninsular Spanish time）；2027-01 抽签/结果/中签缴费，02 候补。37,000 名额；€80（前 10,000 老跑者）/ €180 抽签 / €200 候补 + €5 押金。https://www.valenciaciudaddelrunning.com/en/marathon/registration-info/
  - 处理：年份确认为 2026-12（按 2027 届，非 2027-12）；xlsx 已填实。

- [x] **悉尼马拉松：抽签窗口** —— ✅ 2026-12-14 完成（官网 BALLOT 页直读）
  - 证据：官网 2027 BALLOT 页原文：赛期 `Sunday, 29 August 2027`；`The 2027 ballot ran from 10:00 AM AEST on 29 September to 10:00 AM AEDT on 19 October`（已关闭）；结果 `3 November 2026` 已公布；中签扣款 AUD 280（国内）/ 330（国际）。https://www.tcssydneymarathon.com/sign-up
  - 处理：xlsx 撤「待核」，窗口/结果/费用/规模全部填实。

## B. 等官方发布（3 项，触发点明确）

- [ ] **世界田联 2027 标牌名单发布 → 复核 5 场级别**
  - 复核对象：迪拜、塞维利亚、鹿特丹（第三方 15 场名单未列，现标「待核」）、开普敦（大满贯身份已定，标牌徽章按名单）、上海（候选期间的标牌级别）。
  - 触发点：World Athletics 官网 Calendar / Label 名单（通常 1 月前后发布）。

- [ ] **柏林官网 2027 页面上线 → 复核**
  - 现状：generali-berlin-marathon.com 已确认是 2027 起正站（冠名改 Generali），但当前仍显示旧赛季内容。
  - 完成后：复核 2027 页面与报名链接，xlsx 备注撤「待更新」。

- [ ] **AWMM 上海公告** —— 见上方「重点待办」，同一条。

## C. 库内数据修正（6 条，✅ 2026-12-14 全部完成，本地分支 fix/intl-official-sites）

> 已于 2026-12-14 核对 races.json 发现，全部是官网字段指向旧域/死链/空值；
> 同日已全部修正并过 verify-data + npm test（327 条契约全过、官网实测全 ✓）。
> PR 按发布纪律留到发版日，不提前推 GitHub。

- [x] `london-marathon-2027`：officialSite 原为 `https://londonmarathon.com`（GoDaddy 停放页）→ 已改 `https://www.londonmarathonevents.co.uk/london-marathon`（与 xlsx 一致）
- [x] `rotterdam-marathon`（2027-04-11）：`nnmarathonrotterdam.org` → 已改 `https://www.nnmarathonrotterdam.nl`（旧域 301 同站，异名 .org 留作历年）
- [x] `seoul-marathon`（2026 条目）：`seoulmarathon.org`（死链 000/502）→ 已改 `https://seoul-marathon.com`
- [x] `首尔马拉松-2027`：officialSite 为空 → 已补 `https://seoul-marathon.com`
- [x] `osaka-womens-marathon`：officialSite 为空 → 已补 `https://www.osaka-marathon.jp`（依据 JAAF 公式 HP）
- [x] `2027名古屋女子马拉松-2027`：officialSite 为空 → 已补 `https://womens-marathon.nagoya`（2027 概要页已确认赛期）

## D. 12/28–12/31 定稿窗口：入库动作

- [ ] **已稳 6 场补录 2027 条目**：波士顿、柏林、芝加哥、悉尼、开普敦、瓦伦西亚
  - 赛期均有官方来源；入库前过 `findDuplicate` 同场判定 + schema 契约 + `verify-data.ts`。
- [ ] **核验后补录 3 场**：纽约、首尔（A 部分完成后）、瓜达拉哈拉（官网只到 AIMS 登记域，境内不可读，浏览器复核后）
- [ ] **上海**：★ 事项确认后按最终身份（正式/候选）入库
- [ ] **定稿终检**：17 场逐条对官网终检一遍，xlsx 与 races.json 双向一致，来源列全部有出处或「未公布」

---

### 附：长期跟踪提醒

- 悉尼 2026 年抽签收到 123,000 份申请，抽签超额严重——报名季页面提示语可提一句（非待办，记给 UI）。
- 纽约排队页现象说明：官网字段能过 site-reach 口径（302 算在线），但「在线」≠「可读」，来源列已按实标注。
