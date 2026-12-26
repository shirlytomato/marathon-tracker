# 2027 国际赛事收集表 · 逐场核验候选数据

- 查询日期：**2026-12-13**（所有 HTTP 实测同日完成）
- 核验对象：`docs/2027赛事数据收集表.xlsx` 的「国际大满贯2027」（9 行）与「国际白金标2027」（8 行），共 **17 场**
- 口径：赛期只认官方公告/赛事官网，未见 2027 官宣写「未官宣」，不按往年推算；报名未公布写「未公布」；官网须为组委会官方站点，实测最终 200 才收录；历年官网只写确知的旧域名，不确定留空
- 实测方法：`curl -sL -A "<Chrome UA>" --max-time 25 -o /dev/null -w '%{http_code}'`（跟随后返回最终状态码）
- 本文件仅为人工审核用的候选数据，**未改动 `data/races.json` 与 xlsx**

---

## 一、国际大满贯2027（sheet 现有 9 行）

| 赛事名 | 2027 赛期 | 赛期来源 URL | 报名窗口 | 报名来源 URL | 官网 URL | 官网实测状态 | 历年官网 | 备注 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 东京马拉松 | 2027-03-07（周日） | https://www.marathon.tokyo/en/about/outline/ | 大众抽签 2026-08-14 → 2026-08-28（已截止；结果 2026-09-18，缴费至 2026-09-30 17:00）；慈善名额 2026-06-24 → 2026-07-09；半精英 / ONE TOKYO GLOBAL 2026-07-31 → 2026-08-13 | https://www.marathon.tokyo/en/about/outline/ | https://www.marathon.tokyo/ | 200 | 与官网同站（marathon.tokyo） | 大满贯。**xlsx 与库内 regStart=2026-08-05 与官方 2026-08-14 不符，须改**。规模 40,000，报名费 JPY 19,800 / USD 230 |
| 波士顿马拉松 | 2027-04-19（周一，第 131 届） | https://www.baa.org/races/boston-marathon/ | 达标选手（qualifier）注册 2026-09-14 → 2026-09-18（已截止；共 33,656 份申请，2026-09-29 起放榜/受理） | https://www.baa.org/races/boston-marathon/ | https://www.baa.org/ | 200 | 与官网同站（baa.org） | 大满贯。规模 30,000；qualifier 通道已关闭，后续仅慈善/邀请渠道（官网未列具体日期） |
| 伦敦马拉松 | 2027-04-24 与 04-25（首届「The Double」双日赛，共 100,000 人；男子/轮椅组 4-24，女子/轮椅组 4-25） | https://www.londonmarathonevents.co.uk/london-marathon | 抽签 2026-04-24 → 2026-05-01 16:00（已截止）；结果 2026-07-09 邮件发出，中签确认缴费至 2026-07-31 16:00 BST | https://www.londonmarathonevents.co.uk/london-marathon | https://www.londonmarathonevents.co.uk/london-marathon | 200 | tcslondonmarathon.com（301 至现官网，同站）；virginlondonmarathon.com（000 已失效，待核验是否为早年官方域） | 大满贯。**xlsx 官网 londonmarathon.com 实测 200，但仅返回 114 字节跳转脚本，落到 GoDaddy「域名出售」页，不是官方站，必须替换**。报名窗口与 xlsx 一致 |
| 悉尼马拉松 | 2027-08-29（周日，6:15 起跑；官网赛事页原文 "Sunday, 29 August 2027"） | https://www.tcssydneymarathon.com/marathon | 公众抽签 2026-09-29 → 2026-10-19（已截止；第三方报道口径，官网仅见「2027 BALLOT」入口，日期待核验） | https://www.tcssydneymarathon.com/marathon | https://www.tcssydneymarathon.com/ | 200 | sydneymarathon.com（301 跳转至 tcssydneymarathon.com；HEAD 实测 403） | 大满贯。**xlsx 填的是旧域名，应改为 tcssydneymarathon.com**。2026 年抽签收到 123,000 份申请（官网原文），抽签超额严重 |
| 柏林马拉松 | 2027-09-26 | https://www.generali-berlin-marathon.com/ | 抽签 2026-10-01 → 2026-11-12（已截止）；结果 2026-12-03 公布；goodwill 码可兑换至 2026-11-12 | https://www.generali-berlin-marathon.com/ | https://www.generali-berlin-marathon.com/ | 200 | bmw-berlin-marathon.com（200，仍可访问，为换冠名前官方域） | 大满贯。**2027 起冠名商改为 Generali，站点标题 GENERALI BERLIN-MARATHON**；xlsx 仍写 bmw 域，建议更新 |
| 芝加哥马拉松 | 2027-10-10（周日，第 49 届） | https://www.chicagomarathon.com/ | 保证 / 非保证名额申请 2026-10-08 → 2026-10-29 14:00 CT（已截止）；慈善名额开放至 2027-09-10；官方旅行社通道至 2027-08-10 | https://www.chicagomarathon.com/ | https://www.chicagomarathon.com/ | 200 | 与官网同站（chicagomarathon.com） | 大满贯。四项已核实，仅剩慈善/旅行社两个尾部窗口 |
| 纽约马拉松 | 2027-11-07 → **待核验（未取得官方来源）** | 无可引用官方页：nyrr.org 全部 302 进 Cloudflare 排队页（virtualcorral.nyrr.org），curl 读不到内容 | 未公布（官网不可读） | 同左 | https://www.nyrr.org/races/tcs-new-york-city-marathon | 302（跳排队页，非 200 内容页） | 与官网同站（nyrr.org） | 大满贯。**本场是唯一四项均卡住的一场**：赛期 11-07 目前只有第三方口径，官网被排队页拦截，须人工在浏览器里确认后再入库 |
| 开普敦马拉松 | 2027-05-23（周日，42.195km 正赛；5-22 为和平跑/越野跑） | https://capetownmarathon.com/faq/（原文 "The 42.2km Sanlam Cape Town Marathon (23 May 2027)"） | 大众抽签 2026-06-10 → 2026-06-24（已截止；结果 2026-06-26 邮件并扣款）；旅行商 / 慈善名额 2026-06-26 起先到先得（官网首页仍显示 ENTRIES OPEN、BALLOT CLOSED 24 JUNE） | https://capetownmarathon.com/faq/ | https://capetownmarathon.com/ | 200 | 与官网同站（capetownmarathon.com） | **非洲首个大满贯，2027 正式入列**；xlsx 级别写「大满贯·金标（待核）」应改为大满贯。官网首页写「22–23 May 2027」为整个赛事周末，正赛日以 FAQ 的 5-23 为准 |
| 上海马拉松 | 2027-12-05（周日）；健身跑 2027-12-04 | 赛后新闻发布会（2026-12-06，上海市体育局副局长许琦宣布）：https://www.sh.chinanews.com.cn/tiyu/2026-12-07/151798.shtml （官方发布会转述；官网 shang-ma.com 为纯 JS 单页，未读到 2027 专页，**官方原文链接待补**） | 未公布（发布会口径：报名工作不晚于 2027 年 4 月底启动） | 同左 | https://www.shang-ma.com/ | 200（跳转 static.shang-ma.com/web/index.html，JS 壳） | 与官网同站（shang-ma.com） | **仍为「大满贯候选」**：2026-12 已接受第二次关键评估，最早 2027 年入列。xlsx 标题「九大满贯（含上海）」与项目既定 **8 站口径** 冲突，须按候选处理，不提前改标 |

> 大满贯口径核对：按既定 8 站（东京、波士顿、伦敦、开普敦、悉尼、柏林、芝加哥、纽约）+ 上海候选。xlsx 的「九大满贯」表述、以及把上海列入大满贯组，均与既定口径不符。

---

## 二、国际白金标2027（sheet 现有 8 行）

| 赛事名 | 2027 赛期 | 赛期来源 URL | 报名窗口 | 报名来源 URL | 官网 URL | 官网实测状态 | 历年官网 | 备注 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 迪拜马拉松 | 2027-01-17（周日，官网原文 "Sunday, January 17, 2027"） | https://dubaimarathon.org/ | **报名中**，官网标 REGISTRATION OPEN；**截止日未公布**（报名页无日期）→ xlsx 写的 2027-01-16 无官网依据，待核验 | https://www.dubaimarathon.org/race-info/how-to-register/ | https://dubaimarathon.org/ | 200 | dubaimarathon.ae（000 不可达，待核验是否为旧官方域） | 赛期与 xlsx 一致。参赛费：全马 USD 150 / 10km USD 85 / 4km USD 50。级别为白金标（与下方名单差异一节对照） |
| 大阪国际女子马拉松 | 2027-01-31（周日 12:15，第 46 回，洋马体育场长居） | https://www.osaka-marathon.jp/（首页即标 DATE JAN 31 2027） | **未公布**（官网 /entry/、/runner/entry/ 均 404，仅剩导航「エントリー」项） | 同左 | https://www.osaka-marathon.jp/ | 200 | 与官网同站（osaka-marathon.jp） | 官网自标 "WORLD ATHLETICS PLATINUM LABEL"，级别可直接落库。xlsx 官网待补 → osaka-marathon.jp |
| 瓜达拉哈拉半程马拉松 | 2027-02-21 → **未官宣 / 待核验** | 赛期来源 URL 一栏：未找到官方站点，实测 mediomaraton.com.mx、maratonguadalajara.com、mediomaratonguadalajara.com、mediomaratoninternacionalguadalajara.com 四个候选域全部 000 | 未公布 | — | **未找到官方站点** | 无（未取得 200 官方站） | 不确定，留空 | **四项全部缺项**：赛期只有第三方（西语/中文汇总）口径，官网未定位。xlsx 已标「口径待定」，维持待核验，不入库 |
| 塞维利亚马拉松 | 2027-02-21 | https://www.zurichmaratonsevilla.es/ | 2026-04-16 开放 → 2026-04-24 售罄（已截止；20,000 名额，报名人数创新高） | https://www.zurichmaratonsevilla.es/ | https://www.zurichmaratonsevilla.es/ | 200 | 与官网同站（zurichmaratonsevilla.es） | 赛期与 xlsx 一致；报名已关闭，只能标注「已售罄」。级别白金标待与官方名单对齐（见名单差异） |
| 名古屋女子马拉松 | 2027-03-14 | https://womens-marathon.nagoya/ | 海外早期 2026-08-11 → 2026-08-24（已截止）；**海外常规 2026-08-25 → 2026-12-25（进行中）**；日本国内一般 2026-09-17 → 2026-09-24 | https://womens-marathon.nagoya/ | https://womens-marathon.nagoya/ | 200 | 与官网同站（womens-marathon.nagoya） | xlsx 只填了海外「早期」批次日程，会把仍在开放中的报名显示成已截止；建议改用常规批次 2026-08-25 → 2026-12-25 |
| 首尔马拉松（第 97 届） | 2027-03-21 → **待核验（官方站未读到 2027 日期）** | 官方站 https://seoul-marathon.com/ 与 https://en.seoul-marathon.com/ 均为 JS 壳，页面文本无 2027 日期；2027-03-21 全部来自第三方（zuicool / 搜狐 / chinamarathon 等，仅线索） | 未公布（xlsx 的 2026-09-01 → 2026-11-30 在官方站找不到支撑，待核验） | — | https://seoul-marathon.com/ （英文 https://en.seoul-marathon.com/） | 200（英文站同为 200） | seoulmarathon.org（000 已失效） | **xlsx 官网 seoulmarathon.org 已不可达，必须替换**；赛期须拿到官方公告或官网页面才能入库 |
| 鹿特丹马拉松 | 2027-04-11（周日为正赛；4-10 周六为其他距离，第 46 届） | https://nnmarathonrotterdam.nl/en/ | 官网马拉松项目显示 **Sold out（售罄）**；开放日期未在页面读到 → 待核验 | https://nnmarathonrotterdam.nl/en/ | https://nnmarathonrotterdam.nl/en/ | 200 | nnmarathonrotterdam.org（301 至 .nl 现官网，同站） | **xlsx 域名 nnmarathonrotterdam.org 应改为 .nl**；赛期与 xlsx 一致 |
| 瓦伦西亚马拉松 | 2027-12-05（官网原文 "se celebrará el 5 de diciembre"） | https://www.valenciaciudaddelrunning.com/maraton/ | 分阶段（官网「Inscripciones 2027 · Fechas y plazos previstos」）：老跑者优先 12-10 11:00 → 12-14 10:59；大众抽签登记 12-15 11:00 → 12-21 10:59；2027-01 抽签与结果通知、中签者 2 月缴费、剩余名额转候补。**官网未标年份，按 2027 届口径应为 2026 年 12 月，年份待核验** | https://www.valenciaciudaddelrunning.com/maraton/informacion-inscripciones/ | https://www.valenciaciudaddelrunning.com/maraton/ | 200 | 与官网同站（valenciaciudaddelrunning.com；2026 报名走 tickets. 子域） | 规模 37,000。**xlsx 官网填的是票务子站，应改为主站 /maraton/**；报名链接有效期需人工在浏览器复核 |

---

## 三、需人工拍板的差异与风险（按优先级）

1. **官网域名要换的 4 场**：伦敦（londonmarathon.com 是 GoDaddy 出售页 → londonmarathonevents.co.uk）、悉尼（sydneymarathon.com → tcssydneymarathon.com）、首尔（seoulmarathon.org 已 000 → seoul-marathon.com）、鹿特丹（.org → .nl）；柏林建议 bmw → generali 新域，瓦伦西亚改主站而非票务子域。
2. **报名窗口要改的 2 场**：东京 regStart 应为 2026-08-14（非 08-05）；名古屋应使用海外常规批次 2026-08-25 → 2026-12-25（现填早期批次会让页面误显示已截止）。
3. **不能入库、只能留在候选**：纽约（官网被 Cloudflare 排队页挡住，赛期 11-07 无官方来源）、瓜达拉哈拉半马（官网未定位、赛期无官方来源）、首尔（2027 赛期仅第三方）、迪拜/瓦伦西亚/鹿特丹的报名截止或开放细节。
4. **级别与口径**：开普敦 2027 已是正式大满贯（xlsx「金标·待核」应升级）；上海仍是候选，xlsx「九大满贯」标题与既定 8 站口径冲突。
5. **白金标 15 场名单差异**：2026-12-13 检索到一份 2027 世界田联白金标 15 场汇总（第三方，仅线索），其中含大阪女子、名古屋、首尔、瓜达拉哈拉、瓦伦西亚与各大赛，但**未列迪拜、塞维利亚、鹿特丹、开普敦、上海**。因此这 4 场的「白金标」级别建议以世界田联官方名单（或田协公示）复核后再定，暂标「待核验」。

---

## 四、四项核实情况小结

- **四项（赛期 / 报名 / 官网 200 / 历年官网）均有官方支撑**：东京、波士顿、伦敦、柏林、芝加哥、开普敦、塞维利亚、名古屋、大阪女子（报名未公布，其余三项齐）
- **仅缺报名细节**：迪拜（截止日未公布）、鹿特丹（开放日未读到、已售罄）、瓦伦西亚（年份待人核）、悉尼（抽签日期仅第三方）
- **赛期缺官方来源**：纽约（官网不可读）、瓜达拉哈拉（无官网）、首尔（官方站无日期）
- **与「大满贯八站」口径不符**：xlsx 把上海算进「九大满贯」并列为大满贯组成员（实为候选，最早 2027 入列）；开普敦级别标为金标（实为 2027 正式大满贯）
