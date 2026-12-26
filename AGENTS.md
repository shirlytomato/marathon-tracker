# marathon-tracker（pbrun.run）—— Agent 操作指南

马拉松赛事追踪网站：单页展示国内/海外马拉松的报名窗口与状态。
数据源是**纯 JSON 文件（无数据库）**，由**本机 Mac 每 3 天自动更新**（LaunchAgent `run.pbrun.update-3day` →
`bash scripts/daily-update-mac.sh --scheduled`；也可随时手动执行不带参数的同一条脚本）+ 阿里云百炼千问 API 维护，前端部署在 Vercel。
（GitHub Actions 那两个**调 AI** 的 workflow 已停用：套餐专属端点只有境内网络可达，境外 runner 连它一律超时；
只保留一个不调 AI 的数据新鲜度心跳。旧 07:30 LaunchAgent 曾在 2026-10-11 卸载——合盖休眠时系统只给约 40 秒
DarkWake，Wi-Fi/DNS 还没挂上就睡回去，连挂 4 天；新方案改成每天 10:00 检查 + 每次登录补跑 + 开跑前等网络就绪，
触发失败也能在下次登录自动补上，不再是一次错过多天全灭。）

## 数据流（改任何一环前先读这段）

```
data/races.json（唯一事实源，92 场：2027 赛季 84 场 + 2026-12-27 过渡 8 场）
  ├─ 自动触发（LaunchAgent run.pbrun.update-3day）：每天 10:00 + 每次登录补跑
  │    cd ~/pbrun/marathon-tracker && bash scripts/daily-update-mac.sh --scheduled
  │    （在运行副本里跑；脚本第一步自己 git pull，副本代码隔久了会在下一次触发时自动跟上）
  │    距 data/update-health.json 的 lastSuccessfulRun 不满 68 小时 → 秒退，不花 token
  │    开跑前先探测百炼端点与 github.com，最多等 5 分钟；失败交给下一次触发（登录时必补）
  │    →（可选）加 --with-discover 先跑 scripts/discover-races.ts 巡检新官宣赛事（约 10 次调用、6~10 万 token，
  │      Actions 那条每周一/三/六的巡检 workflow 已停用且没并回本机链路，最后入库是 2026-09-30，隔久了页面就没有新赛事）
  │    → scripts/update-status.ts 按 src/lib/schedule.ts 分级调度（每天盯/周检/月检/不再查）联网复查赛事进展
  │    写出：races.json、todaySites.json（本次 AI 新写入的官网）、dateChanges.json（赛期变更，运行时产物不入库）
  │    → scripts/verify-data.ts 发布前检测（不过则不提交）→ 提交并 push 到 main
  │    → 简报默认不跑，加 --with-digest 才接 scripts/draft-digest-mac.sh（当日简报→Mail 草稿→人工按发送）
  │    日志：~/Library/Logs/pbrun-daily-update.log；plist：scripts/run.pbrun.update-3day.plist
  ├─ 手动触发（随时，不受 3 天判断限制）：bash scripts/daily-update-mac.sh
  │    与定时触发共用一把目录锁（~/Library/Logs/pbrun-update.lock），同时只会有一轮在写数据
  ├─ 每日 08:30（北京时间）watch-freshness.yml → scripts/check-freshness.py（仍在启用，不调 AI、不要密钥）
  │    检查 main 上 data/update-health.json 的 lastSuccessfulRun 是否超 96 小时，超了就红 + 开/追加告警 Issue（本机没开机/没网也能报）
  ├─ 每周一/三/六 06:30 discover-races.yml → scripts/discover-races.ts（同样已停用，需要时在本机跑）
  └─ 前端 src/（Next.js）直接读 races.json 渲染
停用中的 workflow：update-races.yml、discover-races.yml（GitHub Settings → Actions → Workflows 可重新启用，
但重新启用前必须把 qwen.ts 的 ENDPOINT 换成通用端点 + 通用密钥，否则必红）。
它们失败时的告警走 scripts/alert-failure.py（GITHUB_TOKEN 开/追加 Issue）。
```

## 运行脚本（本地）

```bash
cp .env.example .env   # 填入 DASHSCOPE_API_KEY（必需）；RESEND_API_KEY/EMAIL_TO 仅简报需要
set -a && source .env && set +a
npm ci
npx tsx scripts/update-status.ts --dry-run   # 每日复查（dry-run 不写文件）
bash scripts/daily-update-mac.sh             # 本机更新全流程：拉 main→（可选巡检）→复查→检测→提交并 push
                                             # 加 --with-digest 顺带生成 Mail 草稿简报
                                             # 加 --with-discover 顺带跑一段新赛事巡检（想补新赛事就带上，两个开关可同用）
                                             # 手动触发永远立刻跑；定时那条由 LaunchAgent 带 --scheduled（见下方装法）
npx tsx scripts/discover-races.ts --dry-run  # 新赛事巡检
npx tsx scripts/verify-data.ts               # 发布前检测（字段契约+日期+官网 HTTP 实测）
npx tsx scripts/email-digest.ts --dry-run    # 简报预览写入 digest-preview.html，不发送
bash scripts/draft-digest-mac.sh             # 本机推送：当日简报→Mail 草稿→系统通知（零密钥，发送由人按）
npx tsx scripts/dedupe-races.ts              # 存量清洗+重复合并（默认预览，加 --apply 才写回）
npx tsx scripts/seed-2027-catalog.ts         # 田协《2027 名录》按收录口径补录（默认预览，加 --apply 才写回；
                                             # 名单是脚本里抄好的 38 行常量，赛期精度照名录、报名信息一律留空）
npx tsx scripts/collect-fee-scale.ts         # 报名费/规模线索采集：data/fee-scale-input.json → 候选 data/fee-scale-candidates.json
                                             # （公开页面 GET、串行条间 3 秒、不调 AI、不碰 races.json；人工把候选标
                                             # decision: "accept" 后加 --apply 才写入 races.json；--delay-ms= 可调间隔）
npm run dev                                   # 本地预览前端
```

定时任务（**当前启用**：`run.pbrun.update-3day`，每天 10:00 + 每次登录补跑。
脚本内部按 `lastSuccessfulRun` 判断满不满 68 小时，不满就秒退，所以真正花钱的复查平均 3 天一轮；
判断之前会先补推上一轮没推上去的数据（推送失败不当作成功）；
开跑前最多等 5 分钟网络就绪，失败会在下一次登录时自动补上。旧 `run.pbrun.daily-update`
已于 2026-10-11 停用，plist 备份仍在 `scripts/run.pbrun.daily-update.plist`，不要重新启用）：

**为什么副本在 `~/pbrun/marathon-tracker`：** macOS 隐私保护不让 launchd 起的 `/bin/bash` 读
"文稿"目录（实测静默拒绝、连授权弹窗都没有：`ls`/`head`/`git` 全部 Operation not permitted）。
所以当时定时任务用一份位于 `~/pbrun/` 的运行副本，你编辑的那份仍在 `~/Documents/marathon-tracker`。
两份都还在用：副本是自动与手动触发的地方（`~/Documents` 那份在终端里也能跑，但两份并行改数据容易撞车，
统一在副本跑）。两份都指向同一个远端 main：副本在每次触发更新时先 `git pull` 取最新代码与数据，
你这边推送后、下次触发时跟上（**不再有"次日自动跟上"**，隔久了副本代码就是旧的）。
**手改 `data/races.json` 只在你编辑的那份做并推送，别在副本里改**（副本会在下次触发的 pull 时被覆盖）。

```bash
cp scripts/run.pbrun.update-3day.plist ~/Library/LaunchAgents/
launchctl bootstrap gui/$(id -u) ~/Library/LaunchAgents/run.pbrun.update-3day.plist
launchctl print gui/$(id -u)/run.pbrun.update-3day | head    # 确认已挂上（10:00 + RunAtLoad）
launchctl kickstart -k gui/$(id -u)/run.pbrun.update-3day    # 立刻试跑一次（不满 68 小时只会秒退）
launchctl bootout gui/$(id -u)/run.pbrun.update-3day         # 停用
```

## 校验与门禁

- `npm run lint` / `npm run typecheck` / `npm test` / `npm run build`（vitest：schedule、status、validation、schema 契约）。
  PR 合入由 `.github/workflows/ci.yml` 跑上述四项（typecheck 先生成 Next.js 路由类型）。
- 数据字段契约在 `data/schema.json`：**给 Race 增删字段必须同步改 schema.json 并 bump schemaVersion**，
  否则 verify-data.ts 会拦截发布（脏字段/缺必填/类型不符均硬错误）。
- **契约 v7：赛期可以只到月**。`raceDate`(YYYY-MM-DD) 与 `raceMonth`(YYYY-MM) 至少有一个、同时存在必须同月，
  为的是收田协《2027 年全国马拉松赛事名录》里 245 场只公布到月的赛事而不编造比赛日。
  **所有按赛期推导的地方一律走 `src/lib/race-date.ts`**（展示、排序、筛选、调度、去重、门禁、人工复核、简报），
  不要再写 `r.raceDate.slice(...)` 或假设 `raceDate` 存在——缺 raceDate 的记录会直接抛错，把整轮更新带走。
  只到月时：可按月排序/筛选/到点复查，不可显示具体比赛日、不可判「今日开跑」，赛期要整月过完才算已过去。
- 共享实现收敛在 `scripts/lib/`：`site-reach.ts`（官网可达判定，三脚本共用，勿再各写一份）、
  `validation.ts`（screenRace/validYear/norm）、`schema.ts`（契约校验）、`qwen.ts`（千问客户端）。

## 硬性纪律（都有事故背景，不要"优化"掉）

1. **假绿灯防治**：API 全部调用失败必须 `process.exit(1)` 让任务变红，禁止 catch 后照常退出 0
   （2026-09-10~15 连续失败 6 天无人知晓就是这么来的）。
   另一面是「静默陈旧」：email-digest.ts 会统计分级调度里**每天必查（间隔=1 天）却超 36 小时未复查**的场次，
   超阈值就在邮件顶部挂停更横幅 —— 否则收件人会把数据停摆导致的「暂无」当成今天真的没有赛事截止。
   判据只用间隔=1 那一级：周检/月检按 id 相位每 7/30 天才轮一次，`updatedAt` 天然几十天不动，计进去会天天误报。
   交付侧是同一种病：`lastSuccessfulRun` 只代表复查跑完，**不代表数据真的推上了 GitHub**。
   定时模式因此在判断 68 小时之前先补推上一轮的欠账，推不成就不许跳过本轮
   （2026-12-13 推送失败，12-14/15/16 三天却连续被判「距上次成功不足 68 小时」跳过，
   线上停更 3 天、本机日志一片绿灯）。
2. **AI 返回的官网域名必须 HTTP 实测可达才入库**；可达口径以 `scripts/lib/site-reach.ts` 为唯一实现。
3. discover-races.ts 第一段粗筛提示词里的三条实测结论（注释中标 ✗/✓）不要改动。
4. `data/dateChanges.json`、`digest-preview.html` 是运行时产物，故意不入库；
   `data/knownIds.json`（简报"新入库"对比）与 `data/digestBaseline.json`（简报"今日新动态"对比，存上一日的
   regStart/regEnd/lotteryDate 快照）**必须随 workflow 提交**，否则次日比不出变化。
   简报不能用 `updatedAt` 判新动态：update-status.ts 只要单场复查成功就无条件刷 updatedAt。
   基线只能由"真正送达的那一次"推进：`--dry-run`、`--html-file`、`--out-html` 三种未送达情形一律不得写基线
   （2026-10-04 加 `--out-html` 时漏了这一条，本地试跑把 knownIds 改写、凭空生成 digestBaseline，靠 `git show HEAD:` 复原）。
5. **端点必须与"任务跑在哪台机器"匹配**（这是两次停摆的真正病根，别只记"密钥要配对"）：
   - 本机 Mac（境内网络）→ Token Plan 专属端点 `token-plan.cn-beijing.maas.aliyuncs.com` + `sk-sp-` 套餐密钥。**当前就是这一档。**
   - GitHub Actions（境外 runner）→ 通用端点 `dashscope.aliyuncs.com` + `sk-` 通用密钥（百炼后付费/免费额度）。
   交叉使用一定失败，且两种失败长得不一样：密钥配错是 `401 invalid_api_key`（换密钥能治），
   端点不可达是 `fetch failed / ETIMEDOUT`（35 场全灭、成功 0，换密钥治不了）。
   套餐密钥拿去调通用端点、或调 `token-plan.us-east-1/ap-southeast-1` 这些海外同名主机，都是 401
   ——它们属阿里云国际站账号体系，与国内站这把 key 不通。
6. AI 新赛事只给 category "unknown"，认证级别需人工核验，不能将未知认证默认为 B 类。赛期以官方公告为准，禁止按往年经验推测。
   模型 URL 仅为待核验线索，当前兼容 API 不返回供应商检索证据；赛期变更先进入 data/pending-reviews.json，人工读取公告后用 scripts/review-date.ts 审批。
   --apply 才写文件，旧值改变即拒绝覆盖；审批同步提交 races.json、pending-reviews.json、review-history.json。新增 sources/registrationChannels 遵循 schema v3；报名通道只接受人工核验记录。
7. **入库前必须过 `findDuplicate` 同场判定**（`scripts/lib/validation.ts`）。种子数据用干净短名
   （"济南马拉松"），巡检用官方冠名全称（"2026恒丰银行济南(泉城)马拉松"），
   原先按 `norm(name)` 精确比对拦不住改名变体，2026-09-28 页面上已出现 9 组重复卡片。
   三条规则（同名/同赛期互为包含/同赛期同城且一方是城市主赛事）均**要求同年**，
   否则伦敦马拉松这类每年一届的同名赛事会被误拦、真赛事永久漏收。
8. **国际赛事收录范围（2026-11-14 定）**：只收大满贯、白金标、金标和日本赛事，其余不收录。
   判据唯一实现在 `src/lib/intl-scope.ts`（带单元测试），discover-races.ts 在花钱核实前拦掉范围外候选；
   巡检拿不到认证级别（一律 unknown），实际效果是非中国、非日本赛事不再自动入库，
   大满贯/金标/白金标需人工核验后手动添加。删除赛事时同步清 `data/knownIds.json`。
9. **报名费/规模采集（collect-fee-scale.ts）红线**：只公开 HTTP GET 公开页面，不登录、不带用户 cookie、
   不调微信私有接口、不绕验证码/登录墙；串行抓取条间留秒级间隔，已删除/需验证的页面直接跳过不硬闯；
   只存「事实 + ≤80 字引用 + 链接」不做全文镜像；脚本不调 AI、不直接改 races.json
   （人工逐条核对后标 `decision: "accept"`，再 `--apply` 才写入并过 schema 校验）。
   `data/fee-scale-input.json`（线索清单）入库，`data/fee-scale-candidates.json`（候选，运行时产物）不入库。

## GitHub Secrets（仓库 Settings → Secrets and variables → Actions）

| Secret | 用途 | 缺失后果 |
| --- | --- | --- |
| `DASHSCOPE_API_KEY` | 只剩那两个停用 workflow 用（本机从 `.env` 读，不走 Actions） | 重新启用它们时脚本变红 + 告警 Issue |
| `RESEND_API_KEY` + `EMAIL_TO` | 每日简报邮件 | 简报打印跳过，数据链路不受影响 |
| `GITHUB_TOKEN`（内置） | 失败告警 Issue | 无需配置 |

仓库需要 `Issues: Write` 权限（三个 workflow 已在 `permissions:` 声明）。
心跳 watch-freshness.yml 不调 AI、不需要任何自定义密钥。

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
