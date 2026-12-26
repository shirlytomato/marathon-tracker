import { describe, it, expect } from "vitest";
import type { Race } from "@/types/race";
import { classifyEvent, DEFAULT_FILTERS, filterRaces, parseRaceView, serializeRaceView, type RaceView } from "./filters";
const now = new Date("2026-10-11T08:00:00+08:00");
const domestic: Race = { id: "chenzhou", name: "郴州马拉松", shortName: "郴马", country: "中国", province: "湖南", city: "郴州", raceDate: "2026-11-08", regStatus: "open", events: ["全程马拉松", "10公里"], category: "A", updatedAt: "2026-10-10T00:00:00Z" };
const overseas: Race = { ...domestic, id: "rome-2027", name: "Rome Marathon", shortName: "罗马", country: "意大利", city: "Rome", raceDate: "2027-03-14", province: undefined };
const view: RaceView = { tab: "domestic", filters: DEFAULT_FILTERS };

describe("race discovery filters", () => {
  it("无参数保持原来的全国、未结束视图", () => expect(parseRaceView("")).toEqual(view));
  it("地区、状态、项目和中文查询可通过 URL 往返恢复", () => {
    const next: RaceView = { tab: "international", filters: { ...DEFAULT_FILTERS, keyword: "Rome 意大利", region: "意大利", status: "open", event: "half", level: "platinum" } };
    const query = serializeRaceView(next, "campaign=friend");
    expect(parseRaceView(query)).toEqual(next);
    expect(new URLSearchParams(query).get("event")).toBe("half");
    expect(new URLSearchParams(query).get("level")).toBe("platinum");
    expect(new URLSearchParams(query).get("campaign")).toBe("friend");
    expect(serializeRaceView(view, query)).toBe("campaign=friend");
  });
  it("不可信枚举回到默认值，已结束参数不会互相矛盾", () => {
    expect(parseRaceView("?tab=wrong&status=bad&quick=bad")).toEqual(view);
    expect(parseRaceView("?status=finished").filters.quick).toBe("finished");
    expect(parseRaceView("?status=open&quick=finished").filters.status).toBe("finished");
  });
  it("搜索覆盖简称、省份、城市、国家及多词", () => {
    for (const keyword of ["郴马", "湖南 郴州", "中国", "  湖南  "]) expect(filterRaces([domestic], { ...view, filters: { ...DEFAULT_FILTERS, keyword } }, now)).toEqual([domestic]);
  });
  it("英文大小写与全角输入归一化，不添加未经证实的译名", () => {
    for (const keyword of ["ROME", "ｒｏｍｅ", "rome 意大利"]) expect(filterRaces([overseas], { tab: "international", filters: { ...DEFAULT_FILTERS, keyword } }, now)).toEqual([overseas]);
  });
  it("多个筛选条件取交集，隐藏其他地区与不匹配项目", () => {
    expect(filterRaces([domestic, overseas], { ...view, filters: { ...DEFAULT_FILTERS, region: "湖南", status: "open", event: "other" } }, now)).toEqual([domestic]);
    expect(filterRaces([domestic], { ...view, filters: { ...DEFAULT_FILTERS, event: "half" } }, now)).toEqual([]);
  });
  it("保留上游无完整报名窗口时的显式状态兜底", () => expect(filterRaces([domestic], { ...view, filters: { ...DEFAULT_FILTERS, status: "open" } }, now)).toEqual([domestic]));
  it("历史赛事默认隐藏，finished 和 all 可以找回", () => {
    const old = { ...domestic, raceDate: "2026-01-01" };
    expect(filterRaces([old], view, now)).toEqual([]);
    expect(filterRaces([old], parseRaceView("?status=finished"), now)).toEqual([old]);
    expect(filterRaces([old], parseRaceView("?quick=all"), now)).toEqual([old]);
  });
});

describe("月份筛选", () => {
  it("参数往返、非法月份忽略、重置移除月份", () => {
    const next = { ...view, filters: { ...DEFAULT_FILTERS, month: "2027-03" } };
    expect(parseRaceView(serializeRaceView(next))).toEqual(next);
    expect(parseRaceView("?month=2027-13").filters.month).toBe("");
    expect(serializeRaceView(view, "month=2027-03")).toBe("");
  });
  it("报名中也参与月份筛选，跨年不同月不混入", () => {
    const next = { ...domestic, id: "next", raceDate: "2027-11-08" };
    expect(filterRaces([domestic, next], parseRaceView("?status=open&month=2026-11"), now)).toEqual([domestic]);
    expect(filterRaces([domestic, next], parseRaceView("?month=2027-11"), now)).toEqual([next]);
    expect(filterRaces([domestic], parseRaceView("?month=2026-12"), now)).toEqual([]);
  });
  it("未知截止排在已知截止后，相同条件结果稳定", () => {
    const dated = { ...domestic, id: "dated", regStart: "2026-10-01", regEnd: "2026-10-20" };
    const unknown = { ...domestic, id: "unknown", raceDate: "2026-10-19" };
    expect(filterRaces([unknown, dated], view, now).map(r => r.id)).toEqual(["dated", "unknown"]);
  });
});

describe("项目三分类", () => {
  it("classifyEvent 把存量项目名收拢为 full/half/other", () => {
    expect(classifyEvent("全程马拉松")).toBe("full");
    expect(classifyEvent("半程马拉松")).toBe("half");
    expect(classifyEvent("10公里")).toBe("other");
    expect(classifyEvent("欢乐跑")).toBe("other");
    expect(classifyEvent("健康跑")).toBe("other");
  });

  it("按类筛选：全程/半马/其他各归各，有长尾项目的马拉松也落 other", () => {
    const half = { ...domestic, id: "half", events: ["半程马拉松"] };
    const fun = { ...domestic, id: "fun", events: ["欢乐跑"] };
    const pick = (event: string) => filterRaces([domestic, half, fun], { ...view, filters: { ...DEFAULT_FILTERS, event } }, now).map(r => r.id).sort();
    expect(pick("full")).toEqual(["chenzhou"]);
    expect(pick("half")).toEqual(["half"]);
    expect(pick("other")).toEqual(["chenzhou", "fun"]);
    expect(pick("")).toEqual(["chenzhou", "fun", "half"]);
  });

  it("旧链接里的中文项目名归一到规范类值，未知值回到默认", () => {
    expect(parseRaceView("?event=全程马拉松").filters.event).toBe("full");
    expect(parseRaceView("?event=半程马拉松").filters.event).toBe("half");
    expect(parseRaceView("?event=bogus").filters.event).toBe("");
  });
});

describe("级别筛选", () => {
  const gold: Race = { ...domestic, id: "gold", category: "gold" };
  const platinum: Race = { ...domestic, id: "plat", category: "platinum" };
  const unknown: Race = { ...domestic, id: "unk", category: "unknown" };
  const major: Race = { ...overseas, id: "major", category: "major" };
  const intlPlatinum: Race = { ...overseas, id: "iplat", category: "platinum" };
  const intlGold: Race = { ...overseas, id: "igold", category: "gold" };

  it("国内按 category 相等匹配，unknown 只在全部级别出现", () => {
    const pick = (level: string) => filterRaces([gold, platinum, unknown], { ...view, filters: { ...DEFAULT_FILTERS, level } }, now).map(r => r.id).sort();
    expect(pick("gold")).toEqual(["gold"]);
    expect(pick("platinum")).toEqual(["plat"]);
    expect(pick("A")).toEqual([]);
    expect(pick("")).toEqual(["gold", "plat", "unk"]);
  });

  it("海外两档互斥：major 只命中大满贯，platinum 不命中大满贯，gold 落空", () => {
    const intlView: RaceView = { tab: "international", filters: DEFAULT_FILTERS };
    const pick = (level: string) => filterRaces([major, intlPlatinum, intlGold], { ...intlView, filters: { ...DEFAULT_FILTERS, level } }, now).map(r => r.id).sort();
    expect(pick("major")).toEqual(["major"]);
    expect(pick("platinum")).toEqual(["iplat"]);
    expect(pick("gold")).toEqual([]);
  });

  it("level 通过 URL 往返，非法或跨 tab 的级别回到默认", () => {
    const next: RaceView = { ...view, filters: { ...DEFAULT_FILTERS, level: "gold" } };
    expect(parseRaceView(serializeRaceView(next))).toEqual(next);
    expect(new URLSearchParams(serializeRaceView(next)).get("level")).toBe("gold");
    expect(new URLSearchParams(serializeRaceView(view)).get("level")).toBeNull();
    expect(parseRaceView("?level=bogus").filters.level).toBe("");
    expect(parseRaceView("?tab=domestic&level=major").filters.level).toBe("");
    expect(parseRaceView("?tab=international&level=A").filters.level).toBe("");
    expect(parseRaceView("?tab=international&level=platinum").filters.level).toBe("platinum");
  });
});

describe("月份筛选兼容只公布到月的场次", () => {
  const monthOnly: Race = { ...domestic, id: "only-month", raceDate: undefined, raceMonth: "2026-11" };
  const byMonth = (month: string) => filterRaces([monthOnly], { ...view, filters: { ...DEFAULT_FILTERS, month } }, now);
  it("按 raceMonth 命中，其他月份不命中", () => {
    expect(byMonth("2026-11")).toEqual([monthOnly]);
    expect(byMonth("2026-10")).toEqual([]);
  });
});
