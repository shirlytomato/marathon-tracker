import { afterEach, describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import Tracker from "./Tracker";
import type { Race } from "@/types/race";

const mocks = vi.hoisted(() => ({ search: "" }));
vi.mock("react", async importOriginal => {
  const actual = await importOriginal<typeof import("react")>();
  return { ...actual, useSyncExternalStore: () => mocks.search };
});
vi.mock("../../data/pending-reviews.json", () => ({ default: [] }));
vi.mock("../../data/update-health.json", () => ({
  default: {
    lastSuccessfulRun: "2026-12-13T02:00:00.000Z",
    lastRun: { completedAt: "2026-12-13T02:00:00.000Z", succeeded: 4, failed: 0, failedNames: [] },
  },
}));

const nowIso = "2026-12-14T12:00:00+08:00";
const base: Race = {
  id: "demo", name: "测试赛事", country: "中国", province: "浙江", city: "杭州",
  raceDate: "2027-03-14", events: ["全程马拉松"], category: "gold", regStatus: "open",
  updatedAt: "2026-12-14T08:00:00+08:00",
};
const races: Race[] = [
  { ...base, id: "today", name: "今日开跑赛事", raceDate: "2026-12-14", regStatus: "closed", regStart: "2026-11-01", regEnd: "2026-11-20" },
  { ...base, id: "open", name: "春季报名赛事", raceDate: "2027-03-14", regStatus: "open", regStart: "2026-12-01", regEnd: "2026-12-31" },
  { ...base, id: "drawing", name: "抽签中赛事", raceDate: "2027-01-17", city: "苏州", regStatus: "drawing", regStart: "2026-11-01", regEnd: "2026-11-20", needLottery: true, lotteryDate: "2026-12-20" },
  { ...base, id: "pending", name: "待报名赛事", raceDate: "2027-01-10", city: "南京", regStatus: "pending" },
  { ...base, id: "finished", name: "已完赛赛事", raceDate: "2026-11-01", regStatus: "closed", regStart: "2026-09-01", regEnd: "2026-09-30" },
  { ...base, id: "boston", name: "波士顿马拉松", country: "美国", province: undefined, city: "波士顿", raceDate: "2027-04-19", category: "major", regStatus: "pending" },
];

function render() {
  return renderToStaticMarkup(createElement(Tracker, { races, nowIso }));
}

afterEach(() => { mocks.search = ""; });

describe("Tracker 页头与分区", () => {
  it("tab 为国内赛事 / 海外赛事大字，下方标收录口径，去掉旗帜 emoji", () => {
    const html = render();
    expect(html).toContain("国内赛事");
    expect(html).toContain("海外赛事");
    expect(html).toContain("国内 = 田协 A 类全收 + 江浙沪 B 类；海外 = 世界马拉松大满贯 + 白金标");
    expect(html).not.toContain("九星");
    expect(html).toContain('aria-pressed="true"');
    expect(html).toContain("border-orange-500");
    expect(html).not.toContain("🇨🇳");
    expect(html).not.toContain("🌍");
    expect(html).not.toContain("全国赛事");
    expect(html).not.toContain("国际赛事");
  });

  it("页头图例一句话讲清认证方，随 tab 切换", () => {
    expect(render()).toContain("一场只按最高头衔显示一档");
    expect(render()).toContain("中国田径协会");
  });

  it("状态卡计数按当前 tab 全量，今日开跑置顶小节紧随筛选区", () => {
    const html = render();
    expect(html).toContain("场今日开跑");
    expect(html).toContain("场报名中");
    expect(html).toContain("场抽签中");
    expect(html).toContain('id="racing-today"');
    expect(html).toContain("今日开跑赛事");
    expect(html.indexOf('id="racing-today"')).toBeLessThan(html.indexOf('id="month-2027-01"'));
  });

  it("报名中赛事并入月份分组，不再单独渲染正在报名列表", () => {
    const html = render();
    expect(html).not.toContain("正在报名");
    expect(html).not.toContain('id="registration-results"');
    expect(html).not.toContain("🔥");
    expect(html).toContain('id="month-2027-01"');
    expect(html).toContain('id="month-2027-03"');
    expect(html.indexOf('id="month-2027-01"')).toBeLessThan(html.indexOf('id="month-2027-03"'));
    expect(html.slice(html.indexOf('id="month-2027-03"'))).toContain("春季报名赛事");
    expect(html).toContain("2027年1月");
    expect(html).toContain("2027年3月");
    expect(html).not.toContain("🗓️");
    expect(html).toContain("找到 4 场赛事 · 国内 · 未结束");
  });

  it("筛选到报名中时状态卡同步高亮，计数仍按 tab 全量", () => {
    mocks.search = "?status=open";
    const html = render();
    expect(html).toContain("春季报名赛事");
    expect(html).not.toContain("待报名赛事");
    expect(html).toContain(`aria-pressed="true"`);
    expect(html).toContain("border-emerald-400");
    expect(html).toContain("状态：报名中");
    expect(html).toContain("场今日开跑");
    expect(html).toContain("场抽签中");
    expect(html).not.toContain('id="racing-today"');
    expect(html).toContain("找到 1 场赛事 · 国内 · 未结束");
  });

  it("海外 tab 不显示今日开跑卡，大满贯卡片正常渲染", () => {
    mocks.search = "?tab=international";
    const html = render();
    expect(html).toContain("波士顿马拉松");
    expect(html).toContain("2027年4月");
    expect(html).not.toContain("今日开跑赛事");
    expect(html).not.toContain("场今日开跑");
    expect(html).not.toContain("春季报名赛事");
  });

  it("已完赛视图标题用新叫法，不出现旧「已结束」与奖牌 emoji", () => {
    mocks.search = "?quick=finished";
    const html = render();
    expect(html).toContain("已完赛赛事");
    expect(html).toContain("找到 1 场赛事 · 国内 · 已完赛");
    expect(html).not.toContain("已结束");
    expect(html).not.toContain("🏁");
    expect(html).not.toContain("今日开跑赛事");
  });

  it("无结果空态用搜索图标，页脚保留文案并改用奖牌图标", () => {
    mocks.search = "?q=不存在的关键字";
    const html = render();
    expect(html).toContain("没有符合条件的赛事");
    expect(html).toContain("h-8 w-8 text-orange-300");
    expect(html).toContain("Personal Best");
    expect(html).not.toContain("🔍");
    expect(html).not.toContain("🏅");
  });
});
