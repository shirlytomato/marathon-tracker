import { describe, expect, it } from "vitest";
import { collectSiteTargets } from "./verify-sites";
import type { Race } from "../../src/types/race";

const today = "2026-12-14";
const base: Race = {
  id: "demo", name: "测试赛事", country: "中国", raceDate: "2027-03-14",
  regStatus: "open", events: ["全程马拉松"], category: "gold",
  updatedAt: "2026-12-14T08:00:00+08:00",
};

describe("collectSiteTargets 官网实测清单", () => {
  it("只测赛期不早于东八区今天的赛事", () => {
    const races: Race[] = [
      { ...base, id: "future", name: "未来赛事", officialSite: "https://future.example.org" },
      { ...base, id: "today", name: "今日赛事", raceDate: today, officialSite: "https://today.example.org" },
      { ...base, id: "past", name: "已完赛赛事", raceDate: "2026-12-13", officialSite: "https://past.example.org", historicSites: [{ year: 2025, url: "https://past-old.example.org" }] },
    ];
    const targets = collectSiteTargets(races, today, new Set(), []);
    expect(targets.map(t => t.url)).toEqual(["https://future.example.org", "https://today.example.org"]);
  });

  it("AI 新写入的官网严格拦截，历史官网仅警告", () => {
    const races: Race[] = [
      { ...base, id: "new", name: "AI 赛事", officialSite: "https://new.example.org" },
      { ...base, id: "old", name: "历史赛事", officialSite: "https://old.example.org" },
    ];
    const targets = collectSiteTargets(races, today, new Set(["https://new.example.org"]), []);
    expect(targets.find(t => t.url === "https://new.example.org")).toMatchObject({ kind: "official", strict: true });
    expect(targets.find(t => t.url === "https://old.example.org")).toMatchObject({ kind: "official", strict: false });
  });

  it("历年官网逐条实测：已标 alive=false 的跳过，其余只警告不拦截", () => {
    const race: Race = {
      ...base, officialSite: "https://current.example.org",
      historicSites: [
        { year: 2026, url: "https://live.example.org/2026" },
        { year: 2025, url: "https://dead.example.org/2025", alive: false },
        { year: 2024, url: "https://alive.example.org/2024", alive: true },
      ],
    };
    const targets = collectSiteTargets([race], today, new Set(["https://live.example.org/2026"]), []);
    expect(targets.filter(t => t.kind === "historic").map(t => t.url)).toEqual(["https://live.example.org/2026", "https://alive.example.org/2024"]);
    for (const t of targets) expect(t.strict).toBe(false);
    expect(targets.find(t => t.url === "https://live.example.org/2026")?.label).toBe("测试赛事 · 2026 历年官网");
  });

  it("豁免域名跳过（含历年官网）", () => {
    const race: Race = {
      ...base, officialSite: "https://www.nyrr.org/",
      historicSites: [{ year: 2025, url: "https://www.nyrr.org/2025" }],
    };
    expect(collectSiteTargets([race], today, new Set(), ["nyrr.org"])).toEqual([]);
  });

  // v7：名录里 245 场只公布到月。赛期当月还没过完就不能停测，整月过完才停。
  it("只公布到月的赛事：当月仍实测官网，整月过完才跳过", () => {
    const races: Race[] = [
      { ...base, id: "this-month", raceDate: undefined, raceMonth: "2026-12", officialSite: "https://dec.example.org" },
      { ...base, id: "last-month", raceDate: undefined, raceMonth: "2026-11", officialSite: "https://nov.example.org" },
      { ...base, id: "next-year", raceDate: undefined, raceMonth: "2027-03", officialSite: "https://mar.example.org" },
    ];
    expect(collectSiteTargets(races, today, new Set(), []).map(t => t.url))
      .toEqual(["https://dec.example.org", "https://mar.example.org"]);
  });
});
