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
  it("tab 为道次板大字，收录口径并进头图布面，去掉旗帜 emoji", () => {
    const html = render();
    expect(html).toContain("国内赛事");
    expect(html).toContain("海外赛事");
    expect(html).toContain("<b>国内</b> = 田协 A 类全收 + 江浙沪 B 类；<b>海外</b> = 世界马拉松大满贯 + 白金标");
    expect(html).not.toContain("九星");
    expect(html).toContain('aria-pressed="true"');
    expect(html).toContain('class="lane on"');
    expect(html).toContain('class="lane"');
    expect(html).toContain("LANE 1");
    expect(html).not.toContain("🇨🇳");
    expect(html).not.toContain("🌍");
    expect(html).not.toContain("全国赛事");
    expect(html).not.toContain("国际赛事");
  });

  it("头图用小圆圈标牌排出世界田联四档（由高到低），中国田协 A/B 类纯文字跟随", () => {
    const html = render();
    const start = html.indexOf('<div class="lvl-legend"');
    expect(start).toBeGreaterThan(-1);
    const block = html.slice(start, html.indexOf("</div>", start));
    const icons = ["platinum", "gold", "elite", "label"].map(k => block.indexOf(`src="/badges/${k}.png"`));
    for (const i of icons) expect(i).toBeGreaterThan(-1);
    expect([...icons].sort((a, b) => a - b)).toEqual(icons);
    expect(block).toContain('alt="世界田联白金标"');
    for (const label of ["白金标", "金标", "精英标", "普通标牌"]) expect(block).toContain(`<b>${label}</b>`);
    expect(block).toContain("世界田联标牌");
    expect(block).toContain("由高到低");
    expect(block).toContain("<b>A 类</b>");
    expect(block).toContain("<b>B 类</b>");
    expect((block.match(/<img/g) ?? []).length).toBe(4);
    expect(html).not.toContain("由世界田联认证");
    expect(html).not.toContain("一场只按最高头衔显示一档");
    expect(html).not.toContain("中国田径协会");
  });

  it("标牌图例不随 tab 切换：海外页同样展示世界田联四档关系", () => {
    mocks.search = "?tab=international";
    expect(render()).toContain('<div class="lvl-legend"');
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
    expect(html).toContain("<b>4</b>场符合 · 未结束");
  });

  it("筛选到报名中时状态卡同步高亮，计数仍按 tab 全量", () => {
    mocks.search = "?status=open";
    const html = render();
    expect(html).toContain("春季报名赛事");
    expect(html).not.toContain("待报名赛事");
    expect(html).toContain(`aria-pressed="true"`);
    expect(html).toContain('class="stat open sel"');
    expect(html).toContain('<i>状态</i><span class="vv">报名中</span>');
    expect(html).toContain("场今日开跑");
    expect(html).toContain("场抽签中");
    expect(html).not.toContain('id="racing-today"');
    expect(html).toContain("<b>1</b>场符合 · 未结束");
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
    expect(html).toContain("<b>1</b>场符合 · 已完赛");
    expect(html).not.toContain("已结束");
    expect(html).not.toContain("🏁");
    expect(html).not.toContain("今日开跑赛事");
  });

  it("无结果空态用搜索图标，页脚保留文案并改用奖牌图标", () => {
    mocks.search = "?q=不存在的关键字";
    const html = render();
    expect(html).toContain("没有符合条件的赛事");
    expect(html).toContain('<div class="empty">');
    expect(html).toContain('<p class="big">0</p>');
    expect(html).toContain('<div class="ft"><button type="button" class="rst">');
    expect(html).toContain("Personal Best");
    expect(html).not.toContain("🔍");
    expect(html).not.toContain("🏅");
  });

  it("头图是真 DOM 号码布，不再引用 hero.jpg", () => {
    const html = render();
    expect(html).not.toContain("hero.jpg");
    expect(html).toContain('<article class="bib hero">');
    expect(html).toContain('<span class="perf"></span>');
    expect(html).toContain('<span class="brand">PBRUN.RUN</span>');
    expect(html).toContain("号码布 No.2027 赛季");
    expect(html).toContain('<p class="title">');
    expect(html).toContain('<p class="pv">6</p>');
    expect(html).toContain("<b>5</b> · 海外 <b>1</b>");
  });

  it("头图今日开跑角标常驻，0 场时灰显而不是消失", () => {
    expect(render()).toContain('<span class="live">今日开跑 1 场</span>');
    mocks.search = "?tab=international";
    expect(render()).toContain('<span class="live idle">今日开跑 0 场</span>');
  });
});
