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
const render = (race: Race, tab?: "domestic" | "international", no?: number) =>
  renderToStaticMarkup(createElement(RaceCard, { race, now, ...(tab ? { tab } : {}), ...(no !== undefined ? { no } : {}) }));

describe("RaceCard 头部", () => {
  it("带条给状态、卡名挂最高级别徽章、地点成行", () => {
    const html = render({ ...base, officialSite: "https://example.org/site" });
    expect(html).toContain("报名中");
    expect(html).toContain("金标");
    expect(html).toContain("世界田联");
    expect(html).toContain("<h3");
    expect(html).toContain("测试马拉松");
    expect(html).toContain("浙江 · 杭州");
    expect(html).not.toContain("认证待核验");
  });

  it("带条按状态配色，报名中走蓝；序号补齐两位", () => {
    expect(render(base)).toContain('class="bib band-blue"');
    expect(render(base, undefined, 7)).toContain("NO. 07");
    expect(render({ ...base, raceDate: "2026-12-10", regStatus: "finished" })).toContain("band-gray");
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
    expect(unknown).not.toContain("B 类");
    expect(unknown).not.toContain("金标");
  });

  it("报名中且 7 天内截止挂加急牌，宽松期不出现", () => {
    const html = render({ ...base, regEnd: "2026-12-16" });
    expect(html).toContain('<span class="urgent">2 天后截止</span>');
    const today = render({ ...base, regEnd: "2026-12-14" });
    expect(today).toContain("今天截止");
    const relaxed = render({ ...base, regEnd: "2026-12-31" });
    expect(relaxed).not.toContain("urgent");
  });
});

describe("RaceCard 三行日期链", () => {
  it("报名 / 抽签 / 比赛三行，报名中的报名行走强调色", () => {
    const html = render(base);
    expect(html).toContain("报名");
    expect(html).toContain("抽签");
    expect(html).toContain("比赛");
    expect(html).toContain("12-08 – 12-31 · 剩 17 天");
    expect(html).toContain('<span class="live">');
    expect(html).toContain("2027-03-14");
  });

  it("抽签行三种口径：有日期 / 无需抽签 / 待官方公告", () => {
    expect(render({ ...base, lotteryDate: "2027-01-05" })).toContain("01-05");
    expect(render({ ...base, needLottery: false })).toContain("无需抽签");
    expect(render(base)).toContain("待官方公告");
  });

  it("比赛日当天带条转红，报名未开放显示待官方公告", () => {
    const html = render({ ...base, raceDate: "2026-12-14", regStart: undefined, regEnd: undefined, regStatus: "pending" });
    expect(html).toContain("今日开跑");
    expect(html).toContain('class="bib band-red"');
  });
});

describe("RaceCard 事实行与详情", () => {
  it("规模进项目行、报名费进脚注，数字与小字单位分开", () => {
    const html = render({ ...base, scaleNote: "3.5 万人", feeFull: "200 元", feeHalf: "150 元" });
    expect(html).toContain("全马 · 半马 合计 ");
    expect(html).toContain("<b>3.5 万</b><em>人</em>");
    expect(html).toContain("未分项");
    expect(html).toContain("报名费");
    expect(html).toContain("全马 <b>200</b><em>元</em>");
    expect(html).toContain("半马 <b>150</b><em>元</em>");
  });

  it("规模按全马/半马分项一行显示，不折成合计", () => {
    const html = render({ ...base, scaleFull: "3万人", scaleHalf: "1万人" });
    expect(html).toContain("全马 <b>3 万</b><em>人</em>");
    expect(html).toContain("半马 <b>1 万</b><em>人</em>");
    expect(html).not.toContain("未分项");
    expect(html).not.toContain("undefined");
  });

  it("只填了一项费用时该项照常、另一项明写待补", () => {
    const html = render({ ...base, scaleNote: "3.5 万人", feeFull: "200 元" });
    expect(html).toContain("全马 <b>200</b><em>元</em>");
    expect(html).toContain("半马 待补");
    expect(html).toContain('class="fn"');
  });

  it("只有规模时脚注整行降淡，费用写待公布", () => {
    const html = render({ ...base, scaleNote: "3.5 万人" });
    expect(html).toContain("<b>3.5 万</b>");
    expect(html).toContain('class="fn pale"');
    expect(html).toContain("待公布");
  });

  it("两项都缺时给一行合并提示，不撑高卡片", () => {
    const html = render(base);
    expect(html).toContain("规模与报名费均未公布");
    expect(html).toContain('class="fn pale"');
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

describe("RaceCard 赛期精度（契约 v7）", () => {
  it("只公布到月：显示月份，不编造具体比赛日", () => {
    const html = render({ ...base, raceDate: undefined, raceMonth: "2027-03" });
    expect(html).toContain("2027-03");
    expect(html).not.toMatch(/2027-03-\d\d/);
  });
  it("完全没有赛期：显示「待定」", () => {
    expect(render({ ...base, raceDate: undefined })).toContain("待定");
  });
});
