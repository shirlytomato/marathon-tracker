import { describe, it, expect } from "vitest";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve, join } from "node:path";
import { spawnSync } from "node:child_process";

const repo = resolve(".");
const race = { id: "a", name: "fixture", country: "中国", raceDate: "2099-11-01", regStatus: "open", events: ["全程马拉松"], category: "B", updatedAt: "2026-10-01T00:00:00Z" };
const health = { lastSuccessfulRun: "2026-10-01T00:00:00Z", lastRun: null };

describe("update-status 与只公布到月的名录赛事（契约 v7）", () => {
  const ymOf = (d: Date) => d.toISOString().slice(0, 7);
  const nowBeijing = new Date(Date.now() + 8 * 3600000);
  const ym = ymOf(nowBeijing);                                   // 当月：分级调度必定"每天盯"
  const nextYm = ymOf(new Date(Date.UTC(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)), 1)));

  // 库内只有 raceMonth 时，AI 把月份落成具体日属于"细化"，跨月才属于"改期"。
  // 若两者同等对待，名录那 245 场在人工审批之前会一直被丢弃报名字段，表永远填不满。
  function runMonthCase(aiDate: string) {
    const root = mkdtempSync(join(tmpdir(), "race-month-"));
    try {
      mkdirSync(join(root, "data"));
      const item = { id: "m", name: "月份赛事", country: "中国", raceMonth: ym, regStatus: "pending", events: ["全程马拉松"], category: "B", updatedAt: "2026-10-01T00:00:00Z" };
      writeFileSync(join(root, "data/races.json"), JSON.stringify([item]));
      writeFileSync(join(root, "data/update-health.json"), JSON.stringify(health));
      const payload = { raceDate: aiDate, regStart: `${ym}-25`, regEnd: `${ym}-26`, regStatus: "open", note: "fixture" };
      const mock = join(root, "mock.mjs");
      writeFileSync(mock, `globalThis.fetch=async()=>({ok:true,status:200,text:async()=>"",json:async()=>({usage:{prompt_tokens:1000},choices:[{message:{content:${JSON.stringify(JSON.stringify(payload))}}}]})});`);
      const run = spawnSync(join(repo, "node_modules/.bin/tsx"), ["--import", mock, join(repo, "scripts/update-status.ts")], {
        cwd: root, env: { ...process.env, DASHSCOPE_API_KEY: "fixture" }, encoding: "utf8", timeout: 10000,
      });
      return {
        out: run.stdout + run.stderr, status: run.status,
        race: JSON.parse(readFileSync(join(root, "data/races.json"), "utf8"))[0],
        pending: existsSync(join(root, "data/pending-reviews.json"))
          ? JSON.parse(readFileSync(join(root, "data/pending-reviews.json"), "utf8")) : [],
      };
    } finally { rmSync(root, { recursive: true, force: true }); }
  }

  it("同月细化：赛期仍等人工审批，但报名窗口照常入库", () => {
    const r = runMonthCase(`${ym}-28`);
    expect(r.status, r.out).toBe(0);
    expect(r.race.raceDate).toBeUndefined();          // 未经人工核验不改赛期
    expect(r.race.raceMonth).toBe(ym);
    expect(r.race.regStart).toBe(`${ym}-25`);
    expect(r.race.regEnd).toBe(`${ym}-26`);
    expect(r.pending).toEqual([expect.objectContaining({ raceId: "m", from: ym, to: `${ym}-28` })]);
  });

  it("跨月才是改期：基于新赛期的报名字段一律丢弃", () => {
    const r = runMonthCase(`${nextYm}-06`);
    expect(r.status, r.out).toBe(0);
    expect(r.race.raceDate).toBeUndefined();
    expect(r.race.regStart).toBeUndefined();
    expect(r.race.regEnd).toBeUndefined();
  });
});

describe("update-status 发布状态（隔离目录和网络）", () => {
  for (const [mode, args] of [["success", []], ["mixed", []], ["failure", []], ["success", ["--dry-run"]], ["success", ["--limit=1"]]] as const) {
    it(`${mode} ${args.join(" ")}`, () => {
      const root = mkdtempSync(join(tmpdir(), "race-health-"));
      try {
        mkdirSync(join(root, "data"));
        const races = [race, { ...race, id: "b" }];
        writeFileSync(join(root, "data/races.json"), JSON.stringify(races));
        writeFileSync(join(root, "data/update-health.json"), JSON.stringify(health));
        const mock = join(root, "mock.mjs");
        writeFileSync(mock, `let calls=0; globalThis.fetch=async()=>{
          calls++; const fail=process.env.FIXTURE_MODE==='failure'||(process.env.FIXTURE_MODE==='mixed'&&calls===2);
          return {ok:!fail,status:fail?401:200,text:async()=>"fixture rejected",json:async()=>({usage:{prompt_tokens:1000},choices:[{message:{content:JSON.stringify({regStatus:"open",note:"fixture"})}}]})};
        };`);
        const run = spawnSync(join(repo, "node_modules/.bin/tsx"), ["--import", mock, join(repo, "scripts/update-status.ts"), ...args], {
          cwd: root, env: { ...process.env, DASHSCOPE_API_KEY: "fixture", FIXTURE_MODE: mode }, encoding: "utf8", timeout: 10000,
        });
        expect(run.status, run.stdout + run.stderr).toBe(mode === "failure" ? 1 : 0);
        const after = JSON.parse(readFileSync(join(root, "data/update-health.json"), "utf8"));
        if (args.length) expect(after).toEqual(health);
        else {
          expect([after.lastRun.succeeded, after.lastRun.failed]).toEqual(mode === "success" ? [2, 0] : mode === "mixed" ? [1, 1] : [0, 2]);
          expect(after.lastSuccessfulRun !== health.lastSuccessfulRun).toBe(mode === "success");
        }
        if (args.some(arg => arg === "--dry-run")) expect(JSON.parse(readFileSync(join(root, "data/races.json"), "utf8"))).toEqual(races);
      } finally { rmSync(root, { recursive: true, force: true }); }
    });
  }
});
