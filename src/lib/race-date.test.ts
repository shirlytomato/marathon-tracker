// src/lib/race-date.test.ts —— 赛期精度（到日 / 只到月）的统一口径
import { describe, expect, it } from "vitest";
import {
  beijingToday, raceDateLabel, raceIsPast, raceMonthKey, racePeriodPassed, raceSortKey, raceSortTime, raceYear,
} from "./race-date";

describe("raceMonthKey / raceYear", () => {
  it("有确切赛期时月份与年份都取自 raceDate", () => {
    expect(raceMonthKey({ raceDate: "2027-03-14" })).toBe("2027-03");
    expect(raceYear({ raceDate: "2027-03-14" })).toBe("2027");
  });

  it("只公布到月时取自 raceMonth", () => {
    expect(raceMonthKey({ raceMonth: "2027-11" })).toBe("2027-11");
    expect(raceYear({ raceMonth: "2027-11" })).toBe("2027");
  });

  it("两者都有时以 raceDate 为准（契约层已要求二者一致）", () => {
    expect(raceMonthKey({ raceDate: "2027-03-14", raceMonth: "2027-03" })).toBe("2027-03");
  });

  it("两者皆缺返回空串，不抛异常", () => {
    expect(raceMonthKey({})).toBe("");
    expect(raceYear({})).toBe("");
  });
});

describe("raceDateLabel", () => {
  it("到日显示到日，只到月显示到月", () => {
    expect(raceDateLabel({ raceDate: "2027-03-14" })).toBe("2027-03-14");
    expect(raceDateLabel({ raceMonth: "2027-03" })).toBe("2027-03");
  });

  it("无赛期显示「待定」", () => {
    expect(raceDateLabel({})).toBe("待定");
  });
});

describe("raceSortTime", () => {
  it("按东八区零点解释确切赛期", () => {
    expect(raceSortTime({ raceDate: "2027-03-14" })).toBe(new Date("2027-03-14T00:00:00+08:00").getTime());
  });

  it("只到月时取当月 1 日，同月内排在任何确切赛期之前", () => {
    const month = raceSortTime({ raceMonth: "2027-03" });
    expect(month).toBe(new Date("2027-03-01T00:00:00+08:00").getTime());
    expect(month).toBeLessThan(raceSortTime({ raceDate: "2027-03-20" }));
    expect(month).toBeGreaterThan(raceSortTime({ raceDate: "2027-02-28" }));
  });

  it("缺赛期或格式非法返回 NaN（调用方按未知沉底）", () => {
    expect(Number.isNaN(raceSortTime({}))).toBe(true);
    expect(Number.isNaN(raceSortTime({ raceDate: "待定" }))).toBe(true);
    expect(Number.isNaN(raceSortTime({ raceMonth: "2027-3" }))).toBe(true);
  });
});

describe("racePeriodPassed / raceIsPast", () => {
  it("确切赛期：当天不算已过，次日起才算", () => {
    expect(racePeriodPassed({ raceDate: "2026-12-18" }, "2026-12-19")).toBe(true);
    expect(racePeriodPassed({ raceDate: "2026-12-19" }, "2026-12-19")).toBe(false);
  });

  it("只到月：本月未过完不算已过，跨月才算", () => {
    expect(racePeriodPassed({ raceMonth: "2026-12" }, "2026-12-19")).toBe(false);
    expect(racePeriodPassed({ raceMonth: "2026-11" }, "2026-12-19")).toBe(true);
    expect(racePeriodPassed({ raceMonth: "2027-01" }, "2026-12-19")).toBe(false);
  });

  it("无赛期一律不算已过（不能凭空判已完赛）", () => {
    expect(racePeriodPassed({}, "2026-12-19")).toBe(false);
    expect(raceIsPast({}, new Date("2026-12-19T00:00:00+08:00"))).toBe(false);
  });

  it("raceIsPast 与 racePeriodPassed 同口径，且按东八区自然日", () => {
    const now = new Date("2026-12-18T16:30:00Z"); // 东八区已是 12-19
    expect(raceIsPast({ raceDate: "2026-12-19" }, now)).toBe(false);
    expect(raceIsPast({ raceDate: "2026-12-18" }, now)).toBe(true);
  });

  it("跨年只到月不会误判", () => {
    expect(racePeriodPassed({ raceMonth: "2026-12" }, "2027-01-01")).toBe(true);
    expect(racePeriodPassed({ raceMonth: "2027-01" }, "2027-01-01")).toBe(false);
  });
});

describe("beijingToday", () => {
  it("UTC 傍晚已属东八区次日", () => {
    expect(beijingToday(new Date("2026-12-18T16:30:00Z"))).toBe("2026-12-19");
    expect(beijingToday(new Date("2026-12-18T15:30:00Z"))).toBe("2026-12-18");
  });
});

describe("raceLatestTime（调度按「最晚可能赛期」估剩余天数）", () => {
  it("到日就是当天，只到月就是当月最后一天", async () => {
    const { raceLatestTime } = await import("./race-date");
    expect(raceLatestTime({ raceDate: "2026-09-16" })).toBe(new Date("2026-09-16T00:00:00+08:00").getTime());
    expect(raceLatestTime({ raceMonth: "2026-09" })).toBe(new Date("2026-09-30T00:00:00+08:00").getTime());
    expect(raceLatestTime({ raceMonth: "2026-02" })).toBe(new Date("2026-02-28T00:00:00+08:00").getTime());
    expect(Number.isNaN(raceLatestTime({}))).toBe(true);
  });
});

describe("raceSortKey", () => {
  it("缺赛期或格式非法排到最后，不会把 NaN 带进比较器", () => {
    expect(raceSortKey({ raceDate: "2027-03-14" })).toBeLessThan(raceSortKey({}));
    expect(Number.isFinite(raceSortKey({}))).toBe(true);
    expect(raceSortKey({ raceMonth: "2027-03" })).toBe(raceSortTime({ raceMonth: "2027-03" }));
  });
});
