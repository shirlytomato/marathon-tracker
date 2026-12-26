// scripts/collect-fee-scale.ts —— 报名费/规模线索采集（公开页面 → 候选清单，人工勾 accept 后 --apply 才入库）
// 合规红线（改代码前先看 scripts/lib/collect-fee-scale.ts 顶部口径，勿放宽）：
//   - 只公开 HTTP GET 公开页面，不登录、不带用户 cookie、不调微信私有接口、不绕验证码/登录墙
//   - 串行抓取、条与条之间留秒级间隔（默认 3 秒）；已删除/需验证的页面直接跳过，不重试硬闯
//   - 只抽「事实 + 不超过 80 字的短引用 + 链接」，不做全文转载或镜像
//   - 不调用任何 AI 接口；不直接改 data/races.json，除非显式 --apply 且候选已被人工标 decision: "accept"
// 用法：
//   npx tsx scripts/collect-fee-scale.ts                   # 抓取 → 写 data/fee-scale-candidates.json（不碰 races.json）
//   npx tsx scripts/collect-fee-scale.ts --delay-ms=5000   # 调大条间间隔
//   npx tsx scripts/collect-fee-scale.ts --apply           # 只把人工标了 accept 且尚未 appliedAt 的候选写进 races.json
//   --input=... --out=... 可换清单/候选文件路径
import { existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import type { Race } from "../src/types/race";
import {
  allUnreachable,
  applyDecisions,
  collectCandidates,
  type CollectInput,
  type FeeScaleCandidate,
  type FetchResult,
} from "./lib/collect-fee-scale";
import { loadSchema, schemaIssues } from "./lib/schema";

const arg = (name: string) => process.argv.find(value => value.startsWith(`--${name}=`))?.slice(name.length + 3);
const read = (path: string) => JSON.parse(readFileSync(path, "utf8"));
const write = (path: string, value: unknown) => {
  const temp = `${path}.${process.pid}.tmp`;
  writeFileSync(temp, JSON.stringify(value, null, 2) + "\n");
  renameSync(temp, path);
};

const INPUT_PATH = arg("input") ?? "data/fee-scale-input.json";
const OUT_PATH = arg("out") ?? "data/fee-scale-candidates.json";
const DELAY_MS = Number(arg("delay-ms") ?? 3000);
const APPLY = process.argv.includes("--apply");
const RACES_PATH = "data/races.json";
const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)";
const FETCH_TIMEOUT_MS = 15000;

async function fetchHtml(url: string): Promise<FetchResult> {
  const res = await fetch(url, {
    redirect: "follow",
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    headers: { "user-agent": UA, accept: "text/html,application/xhtml+xml" },
  });
  return { ok: res.ok, status: res.status, html: res.ok ? await res.text() : "" };
}

async function main() {
  const races = read(RACES_PATH) as Race[];
  const now = new Date().toISOString();

  if (APPLY) {
    if (!existsSync(OUT_PATH)) throw new Error(`找不到候选文件 ${OUT_PATH}；先跑一遍采集`);
    const candidates = read(OUT_PATH) as FeeScaleCandidate[];
    const accepted = candidates.filter(c => c.decision === "accept" && !c.appliedAt);
    if (!accepted.length) {
      console.log('没有待写入的候选：把候选里的 decision 改成 "accept" 后再跑 --apply（已写入的不会重复动）。');
      return;
    }
    const { races: next, applied } = applyDecisions(races, accepted, now);
    const issues = schemaIssues(next as unknown as Record<string, unknown>[], loadSchema());
    if (issues.length) throw new Error(`写入后不合契约，整批拒绝：\n${issues.join("\n")}`);
    const done = new Set(applied.map(a => `${a.raceId}|${a.field}|${a.value}`));
    const marked = candidates.map(c =>
      done.has(`${c.raceId}|${c.field}|${c.value}`) && c.decision === "accept" && !c.appliedAt
        ? { ...c, appliedAt: now }
        : c);
    write(RACES_PATH, next);
    write(OUT_PATH, marked);
    for (const a of applied) console.log(`✓ ${a.raceId} ${a.field} = ${a.value}`);
    console.log(`完成：写入 ${applied.length} 项 → ${RACES_PATH}；请检查 diff 并运行 npx tsx scripts/verify-data.ts。`);
    return;
  }

  if (!Number.isFinite(DELAY_MS) || DELAY_MS < 0) throw new Error(`--delay-ms 非法：${arg("delay-ms")}`);
  if (!existsSync(INPUT_PATH)) throw new Error(`找不到输入清单 ${INPUT_PATH}`);
  const rawInputs = read(INPUT_PATH) as CollectInput[];
  if (!Array.isArray(rawInputs) || !rawInputs.length) throw new Error("输入清单为空");
  const raceById = new Map(races.map(r => [r.id, r]));
  const unknown = [...new Set(rawInputs.map(i => i.raceId).filter(id => !raceById.has(id)))];
  if (unknown.length) throw new Error(`输入清单里有库里不存在的 raceId：${unknown.join("、")}`);
  const inputs = rawInputs.map(item => ({ ...item, raceName: item.raceName ?? raceById.get(item.raceId)?.name }));

  const existing: FeeScaleCandidate[] = existsSync(OUT_PATH) ? (read(OUT_PATH) as FeeScaleCandidate[]) : [];
  console.log(`采集 ${inputs.length} 条线索（串行，条间间隔 ${DELAY_MS}ms）…`);
  const { candidates, skipped } = await collectCandidates(
    inputs,
    {
      fetchHtml,
      now: () => new Date().toISOString(),
      sleep: ms => new Promise(resolve => setTimeout(resolve, ms)),
      delayMs: DELAY_MS,
    },
    existing,
  );

  for (const c of candidates) {
    console.log(`${c.raceId} | ${c.field} = ${c.value} | 「${c.quote}」 | ${c.url}${c.decision ? ` | 人工:${c.decision}` : ""}`);
  }
  for (const s of skipped) console.log(`- 跳过 [${s.kind}] ${s.raceId} ${s.url}：${s.reason}`);

  // 假绿灯防治：全部线索都抓取失败（网络不通/整站挂掉）必须变红，不能当成「没有线索」照常退出 0；
  // 此时不覆盖已有候选文件，免得把此前的人工 decision 冲掉。
  if (allUnreachable(inputs, skipped)) {
    console.error("✗ 全部线索都抓取失败（抓取/HTTP 错误），标记本轮失败以免形成假绿灯；候选文件未改动");
    process.exit(1);
  }
  write(OUT_PATH, candidates);
  console.log(`完成：${inputs.length} 条线索 → ${candidates.length} 条候选，跳过 ${skipped.length} 条；已写 ${OUT_PATH}（未改 races.json）。`);
  if (candidates.length) {
    console.log('下一步：人工逐条核对 quote 与链接，确认无误后把该条的 decision 改为 "accept"，再跑 npx tsx scripts/collect-fee-scale.ts --apply');
  }
}

main().catch(err => {
  console.error(`✗ ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
});
