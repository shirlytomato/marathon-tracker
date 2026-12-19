# 2027 改版 · 代码架构设计（v1 草案 · 2026-12-14）

- 依据：`docs/wireframes/2027-season-lowfi-v18.html`（页面口径）＋ `docs/2027-update-schedule-rules.md`（调度改造，**待她过目，未点头不动代码**）
- 状态：设计骨架定稿；标注「待拍板」的 5 项不阻塞骨架与数据契约，实现时按默认值先做、她拍板后改配置即可。
- 发布纪律：本分支只在本机，**12-30/12-31 发版日前不推 GitHub、不开 PR、不合 main**。

## 1. 改版范围（做什么 / 不做什么）

做：
1. 2027 赛季页按 v18 草图重构：国内 / 海外两个 tab；状态卡（报名中 / 抽签中常驻，今日开跑条件显示）；五筛（地区 / 状态六档 / 项目三类 / 级别按 tab 分档 / 月份）+ 保留关键词搜索；月份分组卡片；卡片三行时间表、事实行（规模 / 费用）、详情折叠。
2. 展示层口径统一：状态六档改名（待开放→待报名、已截止→待开跑、已结束→已完赛）；国内级别六档互斥（白金标 > 金标 > 精英标 > 普通标牌 > A 级 > B 级）；海外两档互斥（大满贯 / 白金标·非大满贯）。
3. 数据契约 v3 → v4 → v5 → v6：v4 `category` 枚举补 `elite`、`label`；新增可选字段 `historicSites`（历年官网，按年份标注）；12-16 v5 报名费拆分：`fee` 换为 `feeFull`（全程报名费）、`feeHalf`（半程报名费）、`feeNote`（其他项目/公益名额备注）；12-18 v6 赛事规模拆分：`scale` 换为 `scaleFull`（全程规模）、`scaleHalf`（半程规模）、`scaleNote`（只公布总规模/其他项目规模）。
4. 2027 数据入库（国际 17 场 + 国内已公布场次，12/28–12/31 窗口；田协《2027年全国马拉松赛事名录》已于 12-18 发布、12-19 完成 484 场解析与 235 场底表对账，余下 34 条待核与名录新增场次补录在 1 月内收口）。
5. 调度器三层改造（**前置条件：她点头通过规则表**；不通过则不随 1/1 上线，退回春季小版本）。

不做：
- 不改数据库（仍然纯 JSON + 静态构建）；不改数据管道主链路形态；不引入 UI 组件库 / CSS 框架。
- 不把旧年份官方徽章改数字当 2027 用：2027 正式徽章/logo 未发布前用中性占位（文字徽章 + 统一样式），`badges/` 资产位留好，官方版到位后整张替换（春季小版本）。
- 不动现有站点线上行为（发版前一切改动留本机分支）。

## 2. 数据契约（schema v3 → v4 → v5 → v6）

改 `data/schema.json` 并 bump `schemaVersion: 4`（12-16 再 bump 到 `5`，12-18 bump 到 `6`），同步 `scripts/lib/schema.ts`、`scripts/verify-data.ts` 及测试：

| 字段 | 变化 | 约束 |
| --- | --- | --- |
| `category` | 枚举加 `elite`、`label` | `enum:A,B,platinum,gold,elite,label,major,unknown`；单值即「最高头衔」，互斥靠单值天然成立 |
| `historicSites` | 新增可选 | `{ year: number; url: string; alive?: boolean }[]`；url 必须 `https?://`（与 officialSite 同一道站规）；年份四位；仅人工/采集表核验后写入，AI 不得自行编造；`alive=false` 时卡片灰显划掉标「已失效」 |
| `feeFull` | 新增可选（v5，替代 `fee`） | 全程马拉松报名费，官方公告原值文本；费用仍人工填写，AI 复查不自动写 |
| `feeHalf` | 新增可选（v5） | 半程马拉松报名费，同上 |
| `feeNote` | 新增可选（v5，原 `fee` 承接） | 其他项目（10km 等）/公益名额/缴费备注；无全/半费用时卡片回落显示这一项 |
| `scaleFull` | 新增可选（v6，替代 `scale`） | 全程马拉松参赛规模，官方规程原值文本（如「30000人」）；不做全/半推算，官方只给总数就留空 |
| `scaleHalf` | 新增可选（v6） | 半程马拉松参赛规模，同上 |
| `scaleNote` | 新增可选（v6，原 `scale` 承接） | 只公布总规模、或其他项目（10km 等）规模说明；无全/半分项时卡片回落显示这一项 |

说明：
- 城市 `city`/`province`、项目 `events`、`sources`、`registrationChannels` 全部复用 v3 现有字段。
- 旧 `fee` 字段已删除，残留即被 `verify-data` 拦截（契约外字段）；存量 12 条已迁移，波士顿「需达到 BQ 资格成绩」不是费用、直接去掉。
- 旧 `scale` 字段已删除，残留同样被 `verify-data` 拦截；存量 50 条（只公布总人数）**原值迁到 `scaleNote`**，全/半分项一律不猜，等 2027 官方规程出台后人工回填。
- 卡片按 `events` 动态显示「全马 X · 半马 Y」（缺失项显示「待补」；全/半都无值回落 `feeNote`/`scaleNote`）；详情折叠「项目 / 费用」行只列已填分项 + 备注。
- 采集表 `docs/2027赛事数据收集表.xlsx` 4 个数据 sheet 的「报名费」「赛事规模」列均已拆为「（全程）/（半程）/备注」三列，存量总人数落在备注列。
- 报名门槛从 `registrationChannels[].requirements` 汇总展示；无则显示「待补」，不新增字段。
- 存量 331 条：`A/B/platinum/gold/major/unknown` 全部合法，无需批量迁移。`elite`/`label` 存量回填按世界田联赛季末名单人工核验后入库（不按往年经验猜）；2027 名单分批次公布，未公布前保持 `A`（国内）/ `unknown`（国际，按收录范围实际不会入）。
- 校验口径不变：`findDuplicate` 同场判定、官网 HTTP 实测（`scripts/lib/site-reach.ts` 唯一实现）、`verify-data` 硬拦截。

## 3. 分层与模块地图

```
data/races.json + data/schema.json (v6)
  │  scripts/verify-data.ts、scripts/lib/{schema,validation,site-reach}.ts
  ▼ 静态构建（src/app/page.tsx → loadRaces()）
src/lib/（纯函数，全量单测）
  ├─ status.ts        deriveStatus / withGeneralRegistration / computeStats（保留）
  │                   ＋ 展示文案映射 STATUS_LABEL（待报名/报名中/抽签中/待开跑/今日开跑/已完赛）
  ├─ categories.ts    【新】级别六档/两档：顺序、文案、筛选匹配、徽章元数据（含占位/官方资产位）
  ├─ presentation.ts  【新】卡片文案：地点行、报名/抽签/比赛三行、规模与费用均按全马/半马分项（缺值「待补」，无分项回落备注）、历年官网「与官网同站/已失效」
  ├─ filters.ts       加 level 维度；六档状态值；URL 序列化保持兼容
  ├─ schedule.ts      调度（改版唯一非展示改动，待规则表点头后动）
  └─ freshness.ts / evidence.ts / races.ts / intl-scope.ts（复用）
  ▼
src/components/
  ├─ Tracker.tsx       总编排：tab、URL 状态、筛选、分组（月份 / 今日开跑 / 已完赛）
  ├─ StatsBar.tsx      状态卡（报名中/抽签中/今日开跑，可点击=筛选切换）＋ 新鲜度说明/陈旧告警（保留）
  ├─ FilterBar.tsx     五筛 + 关键词 + 已选 chips + 移动端折叠
  ├─ RaceCard.tsx      卡片：状态徽章 + 级别徽章（最高一枚）/ 名称 + 地点 / 三行时间表 / 事实行 / 详情折叠
  ├─ Badge.tsx         【新】StatusBadge、LevelBadge（官方小图标 + 文字；A/B 纯文字灰显；图标未到位用中性占位）
  ├─ RaceDetails.tsx   【新】详情折叠：链接区（官网 + 历年官网）→ 项目/费用 → 门槛 → 来源与通道
  ├─ RaceEvidence.tsx  作为 RaceDetails 内「来源与报名通道」段复用（不大改）
  ├─ icons.tsx         【新】站内小图标：内联 SVG（Lucide 路径，ISC，文件头注明），不引运行时依赖
  └─ RegistrationList.tsx  移除：v18 无顶部横滑报名雷达，报名紧迫度由状态卡 + 筛选 + 卡片时间表承担
```

## 4. 页面行为口径（实现即按此写测试）

### 4.1 状态六档（展示层，数据层不动）
| 数据层 `deriveStatus` | 展示 | 说明 |
| --- | --- | --- |
| `pending` | 待报名 | 原「待开放」 |
| `open` | 报名中 | 主题色 |
| `drawing` | 抽签中 | 琥珀 |
| `closed` | 待开跑 | 原「已截止」；无 general 通道时沿用现有「普通报名待核验」规则？→ **否**：v18 固定六档，核验提示挪进详情折叠 |
| `today` | 今日开跑 | 比赛日当天派生，数据层仍记 closed |
| `finished` | 已完赛 | 原「已结束」 |

- 「今日开跑」当且仅当 tab 内存在 today 场次时出现，置顶小节，点状态卡滚到该小节。
- 报名中 / 抽签中两张卡常驻（0 场也占位置灰显）；点击=把下方列表筛到该状态，再点取消。
- 状态卡计数按当前 tab 全量算，不受其它筛选影响（与现有 StatsBar 口径一致）；已完赛不计入「报名中/抽签中」。

### 4.2 级别（`categories.ts` 单一实现）
- 国内六档从高到低：`platinum 白金标` > `gold 金标` > `elite 精英标` > `label 普通标牌` > `A A 级` > `B B 级`；一张卡只打一枚（按 `category` 单值）。
- 海外两档互斥：`major 九星大满贯` / `platinum 白金标`（`gold` 等不在海外两档展示范围，返回 null，不硬凑）；上海在 AWMM 正式公告前保持 `platinum`，公告后改 `major`（Q4 已拍板）。
- 「九星大满贯」文案与「已定 8 站 + 候选上海」的呈现集中在 `categories.ts` 常量 + 一处徽章位配置；她拍板（待拍板 #5）后只改这一处。
- 筛选：级别选项随 tab 切换；`unknown` 不单独成档，只在「全部级别」出现；`level` 匹配是 category 相等判断（互斥后无重叠）。
- 徽章元数据：`{ key, label, tone, icon?: string }`；`icon` 指向 `/badges/xxx.png`。**首发用中性占位（`icon` 留空=纯文字样式），2027 官方徽章到位后只补图标资产与映射**。`docs/wireframes/badges/` 的 2023 图仅作草图示意，不进生产。

### 4.3 筛选与 URL 状态
- 参数：`tab`（domestic 默认 / international）、`region`、`status`（六档之一）、`event`、`level`、`month`、`q`（关键词，保留）、`quick`（unfinished 默认 / finished / all，沿用）。
- 兼容：旧链接 `status=closed/finished/...` 继续可解析；`status=finished` 仍等价于 `quick=finished`；无 `quick` 默认隐藏已完赛（与现状一致，避免 2026 存量淹没有效场次）。
- 项目三类映射（展示层）：`全程马拉松`→全马；`半程马拉松`→半马；其余值→「其他」（URL 传规范类值，`filters.ts` 做 `classifyEvent()`；存量长尾值 10公里/欢乐跑等自动落「其他」）。
- 筛选状态写回 URL（pushState/replaceState），刷新/分享可还原；切换 tab 重置筛选（现状行为）。

### 4.4 卡片（RaceCard）
自上而下：
1. 状态徽章 + 级别徽章（最高一枚）；加急「⏰ N 天后截止」保留（报名中且 ≤7 天）。
2. 赛事名 + 地点行：国内「省 · 市」；海外「国家 · 市」；city 缺失回落到省/国家，不挂「待补」。
3. 三行时间表（边框框住）：
   - 报名（强调色）：开报–截止区间；报名中显示「剩 N 天」；未公布显示「待官方公告」；已截止显示区间 + 已截止；
   - 抽签（灰）：有 `lotteryDate` 显示日期；`needLottery === false` 显示「无需抽签」；否则「待官方公告」；
   - 比赛（加粗）：`YYYY-MM-DD`；今日开跑当天高亮。
   - 所有日期口径沿用东八区自然日（`daysLeftUntil`），倒计时按访客本机时间每分钟对齐。
4. 事实行：赛事规模 · 报名费，固定卡面不折叠；缺值显示灰「待补」（待拍板 #3，推荐默认；若拍板隐藏只需改 `presentation.ts` 一个开关）。
5. 详情 ▾（原生 `<details>`，无 JS 状态）：
   - 链接区：当前官网 ↗（已核验时间）+ 历年官网（按年份；同域写「历年与官网同站」；失效灰显划掉标「已失效」）；
   - 项目 / 费用分项（全马/半马分项 + 备注；`SHOW_DETAIL_FACTS` 开关，原待拍板 #2 已由费用拆分落地覆盖）；
   - 报名门槛（汇总 channels requirements）；
   - 来源与报名通道（复用 RaceEvidence）+ 记录更新时间。

### 4.5 移动端（390px）
- 筛选项收进「筛选 (N)」折叠（沿用现有模式）；事实行可换行；两项都缺时一行灰字「规模 / 费用待补」，不撑高卡片。

## 5. 数据入库与校验（12/28–12/31 窗口）
- 国际 17 场按 `docs/2027-intl-todos.md` D 节：已稳 6 场补录（波士顿、柏林、芝加哥、悉尼、开普敦、瓦伦西亚）；核验后 3 场（纽约、首尔、瓜达拉哈拉）；上海按最终身份；逐条过 `findDuplicate` + schema v6 + `verify-data`；xlsx 与 races.json 双向一致。
- 国内：田协《2027年全国马拉松赛事名录》12-18 已发布（TZ2026107001，484 场），12-19 已全量解析进收集表并完成 235 场底表对账（匹配 201 / 待核 34，未认到的一律标「待核」不按往年推算）。剩下的入库动作：34 条待核逐条比对官方公告 + 按收录口径（A 类全收、江浙沪 B 类）补录名录新增场次，1 月内定稿；上线当天用已公布场次顶着。名录仅公布到月的 245 场按「YYYY-MM」呈现，前端要能吃月份精度的赛期。
- 采集表新增「历年官网（按年份标注）」列 → 入库为 `historicSites`；逐条实测可达。
- **月份精度缺口（12-19 新发现，入库前要定）**：名录 484 场里 245 场只公布到月（另 #484 连月份都空缺、给到日的 238 场），而 `src/types/race.ts:19` 的 `raceDate` 是 `YYYY-MM-DD`、327 条存量记录无一例外，倒计时与状态六档都按整天算。三条路：① 契约加可选 `raceMonth`（`YYYY-MM`），`raceDate` 缺省时卡片只显示「X 月」、不进倒计时（改动最小，语义最诚实）；② 只入库已给到日的场次，剩下的等规程；③ 用月初填 `raceDate`——**违背「不按经验推测赛期」纪律，不选**。倾向 ①，需要你点头。
- `verify-data.ts` 增加：`category` 新枚举、`historicSites` 形状与 URL 实测（`raceDate` ≥ 东八区今天才测，沿用现口径）；`scripts/lib/schema.test.ts` 补 v4（v5 已含费用拆分、v6 已含规模拆分）契约用例。

## 6. 调度器改造（单独成线，前置：规则表点头）
按 `docs/2027-update-schedule-rules.md`：
1. `src/lib/schedule.ts`：31–60 天提频到每轮；无报名信息周检区间 90→120 天；四个生命周期日期（regStart/regEnd/lotteryDate/raceDate）到点必查、赛后停查。
2. `scripts/update-status.ts`：调用新判定，`--dry-run` 打印新调度清单核对。
3. `scripts/daily-update-mac.sh`：每月 1 号自动带 `--with-discover`。
4. `scripts/email-digest.ts`：加「赛前 120 天内仍无报名信息」清单与停更横幅（只统计间隔=1 的日查场次，纪律不变）。
- 数据结构零改动（schema 不改，schemaVersion 不因此 bump）；异常就退回春季小版本，不阻塞 1/1 上线。

## 7. 测试与验收
- 单测：`categories.test.ts`（六档顺序/互斥/海外映射/unknown）、`presentation.test.ts`（三行文案、待补、同站/失效）、`filters.test.ts`（level、项目归类、URL 编解码兼容）、`status.test.ts`（六档文案、today）、`schedule.test.ts`（新规则加用例，若上线）、`scripts/lib/schema.test.ts`（v4/v5/v6）。
- 组件测试：RaceCard（徽章/事实行/折叠）、Badge、FilterBar（级别随 tab 切换、移动折叠）。
- 门禁：`npm run lint` / `typecheck` / `test` / `build` + `verify-data`；本地 `npm run dev` 走通桌面 1440 与 390 移动端：筛选联动、状态卡点击、今日开跑置顶、零点后日期、空态。
- 发版前：17 场逐条对官网终检、xlsx ↔ races.json 双向一致、CI 四项全绿、预发布冒烟。

## 8. 分支与节奏
- 本地改版分支：`release/2027`（从 `fix/intl-official-sites` HEAD 切出，含已完成的国际 6 条域名修正与核验文档/截图；**发版日前不合 main、不推远端**）。
- 12-14~12-20：设计定稿、开分支、截图参考（已完成）、采集/资料补齐。
- 12-21~12-27：编码周：先 `categories/presentation/filters` 纯函数 + 测试 → Badge/RaceCard/RaceDetails/FilterBar/Tracker → 调度器（若点头）→ 本地跑通、UI 高保真给她过目。
- 12-28~12-29：定稿验收、终检、预发布。
- 12-30/12-31：按发版清单统一推送（先暂停本机定时更新 → 推送 → 合 main → 部署 → 恢复更新补跑）。
- 2027-01-01 00:00：跨年检查。

## 9. 待拍板 / 外部依赖（不阻塞骨架）
1. 调度规则表（`docs/2027-update-schedule-rules.md`）——点头才动第 6 节代码。
2. 折叠里「项目 / 费用」分项差异行：去还是留（12-16 起按「全马/半马分项 + 备注」展示，开关 `SHOW_DETAIL_FACTS`）。
3. 规模 / 费用缺值：显示「待补」（默认）还是整项隐藏（开关 `SHOW_MISSING_FACTS`）。
4. 草图 Q1/Q2/Q3 + 点击筛选态（状态卡点击=筛选已按 v18 设计；Q1 tab 形制、Q2 今日开跑条件显示默认沿用 v18）。
5. 上海候选期间页面呈现（徽章位/文案）；世界田联 2027 标牌名单（1 月前后）；AWMM 上海公告；官方徽章/logo 2027 正式版；田协 2027 目录。
