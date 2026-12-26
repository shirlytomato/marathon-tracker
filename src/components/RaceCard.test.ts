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

  it("报名中且 7 天内截止挂加急牌，宽松期改蓝色剩余天数、不出现加急", () => {
    const html = render({ ...base, regEnd: "2026-12-16" });
    expect(html).toContain('<span class="sub"><i class="urgent">2 天后截止</i></span>');
    const today = render({ ...base, regEnd: "2026-12-14" });
    expect(today).toContain('<i class="urgent">今天截止</i>');
    const relaxed = render({ ...base, regEnd: "2026-12-31" });
    expect(relaxed).not.toContain("urgent");
    expect(relaxed).toContain('<span class="sub">剩 17 天</span>');
  });
});

describe("RaceCard 横排时间线", () => {
  it("报名 → 抽签 → 比赛三节点横排，报名中为当前态并显示剩余天数", () => {
    const html = render(base);
    expect(html).toContain('<div class="tl">');
    expect(html).toContain('<div class="tp now live"><span class="tk">报名</span><span class="tv">12-08 – 12-31<span class="sub">剩 17 天</span></span></div>');
    expect(html).toContain('<div class="tp na"><span class="tk">抽签</span><span class="tv">待官方公告</span></div>');
    expect(html).toContain('<div class="tp next"><span class="tk">比赛</span><span class="tv">2027-03-14</span></div>');
  });

  it("抽签节点三种口径：有日期 / 无需抽签 / 待官方公告", () => {
    expect(render({ ...base, lotteryDate: "2027-01-05" })).toContain('<div class="tp next"><span class="tk">抽签</span><span class="tv">01-05</span></div>');
    expect(render({ ...base, needLottery: false })).toContain('<div class="tp na"><span class="tk">抽签</span><span class="tv">无需抽签</span></div>');
    expect(render(base)).toContain('<div class="tp na"><span class="tk">抽签</span><span class="tv">待官方公告</span></div>');
  });

  it("抽签中报名节点已完成、抽签节点转当前态", () => {
    const html = render({ ...base, regStart: "2026-12-01", regEnd: "2026-12-10", needLottery: true, lotteryDate: "2026-12-16" });
    expect(html).toContain("抽签中");
    expect(html).toContain('<div class="tp done"><span class="tk">报名</span><span class="tv">12-01 – 12-10<span class="sub">已截止</span></span></div>');
    expect(html).toContain('<div class="tp now"><span class="tk">抽签</span><span class="tv">12-16</span></div>');
  });

  it("报名未开放：有窗口显示窗口，无窗口显示待官方公告", () => {
    const withRange = render({ ...base, regStart: "2026-12-29", regEnd: "2027-02-04", regStatus: "pending" });
    expect(withRange).toContain('<div class="tp next"><span class="tk">报名</span><span class="tv">2026-12-29 – 2027-02-04</span></div>');
    const onlyEnd = render({ ...base, regStart: undefined, regEnd: "2027-01-03", regStatus: "pending" });
    expect(onlyEnd).toContain('<div class="tp next"><span class="tk">报名</span><span class="tv">截止 01-03</span></div>');
    const bare = render({ ...base, regStart: undefined, regEnd: undefined, regStatus: "pending" });
    expect(bare).toContain('<div class="tp na"><span class="tk">报名</span><span class="tv">待官方公告</span></div>');
  });

  it("报名中缺一端日期：只开不截显开报日，两端皆无显报名中", () => {
    const noEnd = render({ ...base, regEnd: undefined });
    expect(noEnd).toContain('<div class="tp now live"><span class="tk">报名</span><span class="tv">开报 12-08</span></div>');
    const noDates = render({ ...base, regStart: undefined, regEnd: undefined, regStatus: "open" });
    expect(noDates).toContain('<div class="tp now live"><span class="tk">报名</span><span class="tv">报名中</span></div>');
  });

  it("已截止：报名节点转完成态并带已截止小字，比赛节点仍是未来态", () => {
    const html = render({ ...base, raceDate: "2027-01-10", regStart: "2026-09-23", regEnd: "2026-10-14", regStatus: "closed" });
    expect(html).toContain('<div class="tp done"><span class="tk">报名</span><span class="tv">09-23 – 10-14<span class="sub">已截止</span></span></div>');
    expect(html).toContain('<div class="tp next"><span class="tk">比赛</span><span class="tv">2027-01-10</span></div>');
  });

  it("比赛日当天带条转红，比赛节点为当前态", () => {
    const html = render({ ...base, raceDate: "2026-12-14", regStart: undefined, regEnd: undefined, regStatus: "pending" });
    expect(html).toContain("今日开跑");
    expect(html).toContain('class="bib band-red"');
    expect(html).toContain('<div class="tp now"><span class="tk">比赛</span><span class="tv">2026-12-14</span></div>');
  });
});

describe("RaceCard 无格线矩阵与项目行", () => {
  it("项目行恒显设项，有规模时也不被替换", () => {
    expect(render(base)).toContain('<p class="mt"><span>浙江 · 杭州</span><span class="dv">/</span><span>设全马 · 半马</span></p>');
    const withScale = render({ ...base, scaleNote: "3.5 万人" });
    expect(withScale).toContain('<p class="mt"><span>浙江 · 杭州</span><span class="dv">/</span><span>设全马 · 半马</span></p>');
  });

  it("列头在首行，报名费与赛事规模按全马/半马成两行", () => {
    const html = render({ ...base, feeFull: "200 元", feeHalf: "150 元", scaleFull: "27000 人", scaleHalf: "9000 人" });
    expect(html).toContain('<div class="mx"><span class="mh"></span><span class="mh">报名费</span><span class="mh">赛事规模</span>');
    expect(html).toContain('<span class="mr">全马</span><span class="mv"><b>200</b><em>元</em></span><span class="mv"><b>2.7 万</b><em>人</em></span>');
    expect(html).toContain('<span class="mr">半马</span><span class="mv"><b>150</b><em>元</em></span><span class="mv"><b>9000</b><em>人</em></span>');
  });

  it("只填一档时另一项目行两格都写待补", () => {
    const html = render({ ...base, feeFull: "155 欧元", scaleFull: "18,000 人" });
    expect(html).toContain('<span class="mr">全马</span><span class="mv"><b>155</b><em>欧元</em></span><span class="mv"><b>1.8 万</b><em>人</em></span>');
    expect(html).toContain('<span class="mr">半马</span><span class="mv"><span class="tbd">待补</span></span><span class="mv"><span class="tbd">待补</span></span>');
  });

  it("只有合计规模时用合计行并标未分项", () => {
    const html = render({ ...base, scaleNote: "总规模 36000 人（未分全半程）" });
    expect(html).toContain('<span class="mr">合计</span><span class="mv"><span class="tbd">待补</span></span><span class="mv"><b>3.6 万</b><em>人</em><span class="np">未分项</span></span>');
    expect(html).not.toContain('<span class="mr">全马</span>');
  });

  it("只办全马自然只出一行，不出现半马也不出现合计", () => {
    const html = render({ ...base, events: ["全程马拉松"], feeFull: "200 元", scaleFull: "35000 人" });
    expect(html).toContain("只办全马");
    expect(html).toContain('<span class="mr">全马</span><span class="mv"><b>200</b><em>元</em></span><span class="mv"><b>3.5 万</b><em>人</em></span>');
    expect(html).not.toContain('<span class="mr">半马</span>');
    expect(html).not.toContain("合计");
  });

  it("费用缺、只有规模分项时费用列写待补", () => {
    const html = render({ ...base, scaleFull: "35000 人", scaleHalf: "10000 人" });
    expect(html).toContain('<span class="mr">全马</span><span class="mv"><span class="tbd">待补</span></span><span class="mv"><b>3.5 万</b><em>人</em></span>');
    expect(html).toContain('<span class="mr">半马</span><span class="mv"><span class="tbd">待补</span></span><span class="mv"><b>1 万</b><em>人</em></span>');
    expect(html).not.toContain("待公布");
  });

  it("两项都缺时整块退成一行淡灰，不摆空行", () => {
    const html = render(base);
    expect(html).toContain('<div class="mx none">规模与报名费均未公布</div>');
    expect(html).not.toContain('<span class="mh"');
    expect(html).not.toContain("undefined");
  });

  it("单项目备注里的千分位不被当成分段（悉尼 40,000+）", () => {
    const html = render({ ...base, events: ["全程马拉松"], raceDate: "2027-09-19", scaleNote: "40,000+（2027 名额）" });
    expect(html).toContain('<span class="mr">全马</span><span class="mv"><span class="tbd">待补</span></span><span class="mv"><b>4 万</b><em>人</em></span>');
    expect(html).not.toContain("<b>40</b>");
  });

  it("日元写法归一：数字在前、单位日元", () => {
    const html = render({ ...base, events: ["全程马拉松"], country: "日本", province: undefined, city: "东京", feeFull: "19,800 円" });
    expect(html).toContain('<span class="mv"><b>19800</b><em>日元</em></span>');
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
  it("只公布到月：显示月份与待公布小签，不编造具体比赛日", () => {
    const html = render({ ...base, raceDate: undefined, raceMonth: "2027-03" });
    expect(html).toContain("2027-03");
    expect(html).not.toMatch(/2027-03-\d\d/);
    expect(html).toContain('<div class="tp next"><span class="tk">比赛</span><span class="tv">2027-03<span class="pub">待公布</span></span></div>');
  });
  it("完全没有赛期：比赛节点显示「待定」且为无节点态", () => {
    const html = render({ ...base, raceDate: undefined });
    expect(html).toContain("待定");
    expect(html).toContain('<div class="tp na"><span class="tk">比赛</span><span class="tv">待定</span></div>');
  });
});
