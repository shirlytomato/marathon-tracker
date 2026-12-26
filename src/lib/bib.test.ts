import { describe, expect, it } from "vitest";
import type { Race } from "@/types/race";
import { bibCount, bandDate, bandTone } from "./bib";

const now = new Date("2026-12-25T10:00:00+08:00");

const make = (over: Partial<Race>): Race => ({
  id: "x",
  name: "测试马拉松",
  country: "中国",
  province: "福建",
  city: "厦门",
  category: "gold",
  regStatus: "pending",
  raceDate: "2027-01-10",
  events: ["全程马拉松"],
  updatedAt: "2026-12-20T10:00:00+08:00",
  ...over,
} as Race);

describe("bibCount 左栏倒计时", () => {
  it("今日开跑给 0 天", () => {
    expect(bibCount(make({ raceDate: "2026-12-25", regStatus: "closed", regEnd: "2026-12-24" }), now))
      .toMatchObject({ value: "0", label: "今天开跑" });
  });

  it("待开跑数到比赛日", () => {
    expect(bibCount(make({ regStatus: "closed", regEnd: "2026-10-14", lotteryDate: "2026-10-22" }), now))
      .toMatchObject({ value: "16", label: "天后开跑" });
  });

  it("报名中优先数到报名截止", () => {
    expect(bibCount(make({ regStatus: "open", regStart: "2026-12-08", regEnd: "2026-12-31" }), now))
      .toMatchObject({ value: "6", label: "天后报名截止" });
  });

  it("报名截止当天写今天截止", () => {
    expect(bibCount(make({ regStatus: "open", regStart: "2026-12-08", regEnd: "2026-12-25" }), now))
      .toMatchObject({ value: "0", label: "今天报名截止" });
  });

  it("报名中没有截止日（额满即止）退回数到比赛日", () => {
    expect(bibCount(make({ regStatus: "open", regStart: "2026-12-08" }), now))
      .toMatchObject({ value: "16", label: "天后开跑" });
  });

  it("抽签中数到公布日", () => {
    expect(bibCount(make({ regStatus: "drawing", regStart: "2026-11-01", regEnd: "2026-12-20", needLottery: true, lotteryDate: "2027-01-04" }), now))
      .toMatchObject({ value: "10", label: "天后公布抽签" });
  });

  it("抽签公布日已过则数到比赛日", () => {
    expect(bibCount(make({ regStatus: "closed", regStart: "2026-11-01", regEnd: "2026-12-05", needLottery: true, lotteryDate: "2026-12-10" }), now))
      .toMatchObject({ value: "16", label: "天后开跑" });
  });

  it("待报名数到开报日", () => {
    expect(bibCount(make({ regStatus: "pending", regStart: "2027-01-05", regEnd: "2027-02-05" }), now))
      .toMatchObject({ value: "11", label: "天后开报" });
  });

  it("待报名没有开报日数到比赛日", () => {
    expect(bibCount(make({ regStatus: "pending" }), now))
      .toMatchObject({ value: "16", label: "天后开跑" });
  });

  it("已完赛数到比赛日之后", () => {
    expect(bibCount(make({ raceDate: "2026-11-29", regStatus: "finished" }), now))
      .toMatchObject({ value: "26", label: "天前完赛" });
  });

  it("只公布到月：巨号给月份数字，小字给英文月与年份", () => {
    const r = make({ raceDate: undefined, raceMonth: "2027-11", regStatus: "pending" });
    expect(bibCount(r, now)).toEqual({ value: "11", unit: "月", label: "NOV · 2027", wide: false });
  });

  it("只公布到月的已完赛按当月最后一天计", () => {
    expect(bibCount(make({ raceDate: undefined, raceMonth: "2026-11", regStatus: "finished" }), now))
      .toMatchObject({ value: "25", label: "天前完赛" });
  });

  it("只公布到月但报名正在截止：仍给可行动的倒计时", () => {
    const r = make({ raceDate: undefined, raceMonth: "2027-11", regStatus: "open", regStart: "2026-12-01", regEnd: "2026-12-28" });
    expect(bibCount(r, now)).toMatchObject({ value: "3", label: "天后报名截止" });
  });

  it("什么日期都没有：占位而不编造", () => {
    expect(bibCount(make({ raceDate: undefined, regStatus: "pending" }), now))
      .toMatchObject({ value: "—", label: "赛期待定" });
  });

  it("三位数巨号标记 wide，避免撑破左栏", () => {
    expect(bibCount(make({ raceDate: "2027-05-01", regStatus: "pending" }), now)).toMatchObject({ value: "127", wide: true });
  });
});

describe("bandDate 带条右侧赛期", () => {
  it("到日显示到日并带英文星期", () => expect(bandDate(make({ raceDate: "2027-01-10" }))).toBe("2027·01·10 SUN"));
  it("只到月写明日期待定", () => expect(bandDate(make({ raceDate: undefined, raceMonth: "2027-11" }))).toBe("2027·11 待定"));
  it("无赛期显示待定", () => expect(bandDate(make({ raceDate: undefined }))).toBe("赛期待定"));
});

describe("bandTone 带条配色", () => {
  it("六种状态各一档，红只留给今日开跑", () => {
    expect({
      today: bandTone("today"),
      open: bandTone("open"),
      drawing: bandTone("drawing"),
      pending: bandTone("pending"),
      closed: bandTone("closed"),
      finished: bandTone("finished"),
    }).toEqual({ today: "red", open: "blue", drawing: "amber", pending: "slate", closed: "ink", finished: "gray" });
  });
});
