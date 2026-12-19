import { describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import RaceCard from "./RaceCard";
import type { Race } from "@/types/race";
vi.mock("../../data/pending-reviews.json", () => ({ default: [] }));
const now = new Date("2026-12-14T12:00:00+08:00");
const base: Race = {
  id: "demo", name: "测试马拉松", country: "中国", province: "浙江", city: "杭州",
  raceDate: "2027-03-14", events: ["全程马拉松", "半程马拉松"], category: "gold",
  regStatus: "open", regStart: "2026-12-08", regEnd: "2026-12-31",
  updatedAt: "2026-12-13T16:30:00+08:00",
};
const render = (race: Race, tab?: "domestic" | "international") =>
  renderToStaticMarkup(createElement(RaceCard, tab ? { race, now, tab } : { race, now }));

describe("RaceCard 头部", () => {
  it("状态徽章 + 最高级别徽章、赛事名与地点行", () => {
    const html = render({ ...base, officialSite: "https://example.org/site" });
    expect(html).toContain("报名中");
    expect(html).toContain("金标");
    expect(html).toContain("世界田联");
    expect(html).toContain("<h3");
    expect(html).toContain("测试马拉松");
    expect(html).toContain("浙江 · 杭州");
    expect(html).not.toContain("认证待核验");
  });

  it("窄屏级别徽章独占一行，桌面回到同一行（C-1）", () => {
    expect(render(base)).toContain("basis-full");
    expect(render(base)).toContain("lg:basis-auto");
  });

  it("海外 tab 认世界马拉松大满贯与白金标，unknown 不硬凑级别", () => {
    const intl: Race = { ...base, name: "波士顿马拉松", country: "美国", province: undefined, city: "波士顿", category: "major" };
    const html = render(intl, "international");
    expect(html).toContain("大满贯");
    expect(html).toContain("世界马拉松");
    expect(html).not.toContain("九星");
    expect(html).toContain("美国 · 波士顿");
    const unknown = render({ ...base, category: "unknown" });
    expect(unknown).not.toContain("认证待核验");
    expect(unknown).not.toContain("B 级");
    expect(unknown).not.toContain("金标");
  });

  it("报名中且 7 天内截止显示加急倒计时，配计时图标", () => {
    const html = render({ ...base, regEnd: "2026-12-16" });
    expect(html).toContain("2 天后截止");
    expect(html).toContain("text-red");
    expect(html).toContain("<svg");
    const today = render({ ...base, regEnd: "2026-12-14" });
    expect(today).toContain("今天截止");
    const relaxed = render({ ...base, regEnd: "2026-12-31" });
    expect(relaxed).not.toContain("天后截止");
  });
});

describe("RaceCard 三行时间表", () => {
  it("报名 / 抽签 / 比赛三行，报名中报名行用强调色", () => {
    const html = render(base);
    expect(html).toContain("报名");
    expect(html).toContain("抽签");
    expect(html).toContain("比赛");
    expect(html).toContain("12-08 – 12-31 · 剩 17 天");
    expect(html).toContain("text-orange-700");
    expect(html).toContain("2027-03-14");
  });

  it("抽签行三种口径：有日期 / 无需抽签 / 待官方公告", () => {
    expect(render({ ...base, lotteryDate: "2027-01-05" })).toContain("01-05");
    expect(render({ ...base, needLottery: false })).toContain("无需抽签");
    expect(render(base)).toContain("待官方公告");
  });

  it("比赛日当天高亮，报名未开放显示待官方公告", () => {
    const html = render({ ...base, raceDate: "2026-12-14", regStart: undefined, regEnd: undefined, regStatus: "pending" });
    expect(html).toContain("今日开跑");
    expect(html).toContain("text-orange-600");
  });
});

describe("RaceCard 事实行与详情", () => {
  it("规模与报名费（全程/半程分项）固定卡面展示", () => {
    const html = render({ ...base, scaleNote: "3.5 万人", feeFull: "200 元", feeHalf: "150 元" });
    expect(html).toContain("赛事规模");
    expect(html).toContain("3.5 万人");
    expect(html).toContain("报名费");
    expect(html).toContain("全马 200 元");
    expect(html).toContain("半马 150 元");
  });

  it("规模按全马/半马分项一行显示", () => {
    const html = render({ ...base, scaleFull: "3万人", scaleHalf: "1万人" });
    expect(html).toContain("赛事规模");
    expect(html).toContain("全马 3万人");
    expect(html).toContain("半马 1万人");
    expect(html).not.toContain("undefined");
  });

  it("只填了一项费用时该项照常、另一项待补", () => {
    const html = render({ ...base, scaleNote: "3.5 万人", feeFull: "200 元" });
    expect(html).toContain("全马 200 元");
    expect(html).toContain("半马 待补");
    expect(html).toContain("font-semibold");
  });

  it("缺一项时该项灰显示待补，另一项照常", () => {
    const html = render({ ...base, scaleNote: "3.5 万人" });
    expect(html).toContain("3.5 万人");
    expect(html).toContain("待补");
  });

  it("两项都缺时给一行合并提示，不撑高卡片", () => {
    const html = render(base);
    expect(html).toContain("规模 / 费用待补");
    expect(html).toContain("待补");
    expect(html).not.toContain("undefined");
  });

  it("详情折叠内嵌来源与报名通道，当前官网只出现一次", () => {
    const html = render({ ...base, officialSite: "https://example.org/site" });
    expect(html).toContain("<details");
    expect(html).toContain("详情");
    expect(html).toContain("来源与报名通道");
    expect(html).toContain("记录更新 2026-12-13 16:30");
    expect(html.split("https://example.org/site").length - 1).toBe(1);
  });
});
