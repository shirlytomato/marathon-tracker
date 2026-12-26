// scripts/verify-data.ts —— 发布前检测关卡（本地 + GitHub Actions 提交前调用）
// 硬错误（拦截发布）：
//  0. 字段契约：races.json 每条记录必须符合 data/schema.json（缺失/脏字段/类型不符均拦截，
//     schema 文件本身缺失或损坏同样拦截——没有契约就不允许放行）
//  1. 日期格式与逻辑：YYYY-MM-DD、报名窗口在赛事日期之前、字段年份与赛事一致
//  2. 状态合法性：regStatus 必须属于枚举值
//  3. 本次 AI 新写入的官网必须 HTTP 可达（防编造域名入库，重试 2 次）
// 软警告（不拦截）：历史已核实的官网与历年官网临时不可达——站点维护/反爬抖动不应阻断全量数据更新，仅打印警告待人工跟进
import { readFileSync } from "fs";
import type { Race, RegStatus } from "../src/types/race";
import { siteReachable } from "./lib/site-reach";
import { collectSiteTargets } from "./lib/verify-sites";
import { loadSchema, schemaIssues } from "./lib/schema";
import { dateConflict } from "./lib/validation";
import { raceYear } from "../src/lib/race-date";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const VALID_STATUS: RegStatus[] = ["pending", "open", "drawing", "closed", "finished"];
// 大满贯等头部赛事官网带反爬/排队系统（302 到 waiting room），实测易误判，豁免 HTTP 检测
// szns-marathon.com：深圳南山半马官网对脚本返回 403，本地宝确认其为官方报名地址
const SITE_EXEMPT = ["nyrr.org", "szns-marathon.com"];

function checkDates(r: Race): string[] {
  const errs: string[] = [];
  // 契约 v7：赛期可能只到月，年份取精度不敏感的赛期年份（格式与「至少有一个赛期」由 schema 校验把关）
  const year = Number(raceYear(r));
  // 大型赛事常提前一年开放报名（如 2027 东京 2026 年报名），允许同年或赛事年前一年；再往前视为往年数据污染
  const yearOk = (v: string) => [year, year - 1].includes(Number(v.slice(0, 4)));
  if (r.raceDate && !DATE_RE.test(r.raceDate)) errs.push(`raceDate 格式非法: ${r.raceDate}`);
  for (const k of ["regStart", "regEnd", "lotteryDate"] as const) {
    const v = r[k];
    if (!v) continue;
    if (!DATE_RE.test(v)) errs.push(`${k} 格式非法: ${v}`);
    else if (year && !yearOk(v)) errs.push(`${k} 年份(${v})与赛事年份(${year})不符`);
  }
  const conflict = dateConflict(r);
  if (conflict) errs.push(conflict);
  if (!VALID_STATUS.includes(r.regStatus)) errs.push(`regStatus 非法: ${r.regStatus}`);
  return errs;
}

async function main() {
  const races = JSON.parse(readFileSync("data/races.json", "utf8")) as Race[];
  const errors: string[] = [];

  // 0) 字段契约校验（离线检查，必过）：schema 缺失/损坏直接报错退出，不允许无契约放行
  let schema;
  try {
    schema = loadSchema();
  } catch (e) {
    console.error(`❌ data/schema.json 不可用（${(e as Error).message}），禁止发布`);
    process.exit(1);
  }
  const contractErrs = schemaIssues(races as unknown as Record<string, unknown>[], schema);
  if (contractErrs.length) {
    console.error(`\n❌ 字段契约校验未通过（schema v${schema.schemaVersion}，${contractErrs.length} 项）：`);
    for (const e of contractErrs.slice(0, 30)) console.error(`  - ${e}`);
    if (contractErrs.length > 30) console.error(`  …其余 ${contractErrs.length - 30} 项略`);
    process.exit(1);
  }
  console.log(`字段契约：schema v${schema.schemaVersion}，${races.length} 条记录全部通过`);

  // 1) 字段一致性（离线检查，必过）
  for (const r of races) {
    for (const e of checkDates(r)) errors.push(`[字段] ${r.name}: ${e}`);
    if (r.officialSite && !/^https?:\/\//.test(r.officialSite))
      errors.push(`[字段] ${r.name}: officialSite 不是合法 URL: ${r.officialSite}`);
  }

  // 2) 官网 HTTP 实测（并发 5，避免被目标站限流；反爬豁免名单除外）
  // 本次 AI 新写入的官网 → 不可达即拦截；历史官网与历年官网 → 仅警告不阻断（防临时故障/自然失效卡死整条流水线）
  const aiSites = (() => {
    try { return new Set(JSON.parse(readFileSync("data/todaySites.json", "utf8")) as string[]); }
    catch { return new Set<string>(); }
  })();
  // 已开赛的赛事数据已冻结（分级调度不再复查它们），官网与历年官网死链只影响历史展示，
  // 不必每轮都发 HTTP 请求 —— 与 update-status 的“赛期已过不再消耗资源”保持同一口径
  const today = new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10); // 东八区今天
  const targets = collectSiteTargets(races, today, aiSites, SITE_EXEMPT);
  const officialTargets = targets.filter(t => t.kind === "official");
  const historicTargets = targets.filter(t => t.kind === "historic");
  const strictCount = targets.filter(t => t.strict).length;
  console.log(`官网实测：${officialTargets.length} 个（其中本次 AI 新写入 ${strictCount} 个，严格把关；已开赛跳过 ${races.filter(r => r.officialSite).length - officialTargets.length} 个）+ 历年官网 ${historicTargets.length} 个`);
  const queue = [...targets];
  const warnings: string[] = [];
  const workers = Array.from({ length: 5 }, async () => {
    for (let t = queue.shift(); t; t = queue.shift()) {
      // 发布前检测是最后一道关卡，给更宽的重试预算（3 次 × 20s），减少网络抖动误拦
      const ok = await siteReachable(t.url, { attempts: 3, timeoutMs: 20000 });
      console.log(`${ok ? "✓" : "✗"} ${t.label} ${t.url}`);
      if (ok) continue;
      if (t.strict) errors.push(`[官网] ${t.race.name}: AI 新写入官网不可达 ${t.url}`);
      else if (t.kind === "historic") warnings.push(`[历年官网] ${t.label}: 不可达，请核实后标 alive:false 或修正 ${t.url}`);
      else warnings.push(`[官网] ${t.race.name}: 历史官网暂不可达（不阻断发布） ${t.url}`);
    }
  });
  await Promise.all(workers);

  if (errors.length) {
    console.error(`\n❌ 检测未通过，禁止发布（${errors.length} 项）：`);
    for (const e of errors) console.error(`  - ${e}`);
    if (warnings.length) for (const w of warnings) console.error(`  ⚠ ${w}`);
    process.exit(1);
  }
  for (const w of warnings) console.warn(`⚠ ${w}`);
  console.log(`\n✅ 全部通过：${races.length} 场赛事，${officialTargets.length} 个官网实测、${historicTargets.length} 个历年官网实测${warnings.length ? `，${warnings.length} 个历史链接暂不可达（见警告）` : ""}`);
}

main();
