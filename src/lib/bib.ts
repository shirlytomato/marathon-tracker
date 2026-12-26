// src/lib/bib.ts —— 号码布卡面的三处口径：左栏倒计时、带条赛期、带条配色
// 赛期精度（到日 / 只到月）一律走 race-date.ts，这里不新造日期字段。

import type { DisplayStatus, Race } from "@/types/race";
import { DATE_RE, raceLatestTime, raceMonthKey } from "./race-date";
import { dayGap, dayGapFrom, deriveStatus, withGeneralRegistration } from "./status";

const WEEKDAY = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
const MONTH_EN = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];

export interface BibCount {
  /** 巨号正文：天数、月份数字或「—」 */
  value: string;
  /** 挂在巨号里的小字（只到月时的「月」） */
  unit?: string;
  /** 巨号下面那行说明 */
  label: string;
  /** 三位数巨号要缩号，否则撑破 112px 左栏 */
  wide: boolean;
}

const pick = (value: number, label: string): BibCount => ({
  value: String(value),
  label,
  wide: String(value).length >= 3,
});

/** 数到比赛日；只到月的场次给月份而不是编一个日子 */
function toRaceDay(race: Race, now: Date): BibCount {
  if (race.raceDate && DATE_RE.test(race.raceDate)) {
    return pick(Math.max(0, dayGap(race.raceDate, now)), "天后开跑");
  }
  const key = raceMonthKey(race);
  if (key) return { value: String(Number(key.slice(5, 7))), unit: "月", label: `${MONTH_EN[Number(key.slice(5, 7)) - 1]} · ${key.slice(0, 4)}`, wide: false };
  return { value: "—", label: "赛期待定", wide: false };
}

export function bibCount(race: Race, now: Date): BibCount {
  const r = withGeneralRegistration(race);
  const status = deriveStatus(r, now);

  if (status === "today") return pick(0, "今天开跑");

  if (status === "finished") {
    const time = r.raceDate && DATE_RE.test(r.raceDate) ? Date.UTC(+r.raceDate.slice(0, 4), +r.raceDate.slice(5, 7) - 1, +r.raceDate.slice(8, 10)) : raceLatestTime(r);
    if (Number.isNaN(time)) return pick(0, "已完赛");
    return pick(Math.max(0, -dayGapFrom(time, now)), "天前完赛");
  }

  // 报名中的跑者要的是「还有一天能报」，截止日比比赛日更要紧
  if (status === "open" && r.regEnd) {
    const days = Math.max(0, dayGap(r.regEnd, now));
    return pick(days, days === 0 ? "今天报名截止" : "天后报名截止");
  }
  if (status === "drawing" && r.lotteryDate) {
    const days = dayGap(r.lotteryDate, now);
    if (days > 0) return pick(days, "天后公布抽签");
  }
  if (status === "pending" && r.regStart) {
    const days = dayGap(r.regStart, now);
    if (days > 0) return pick(days, "天后开报");
  }
  return toRaceDay(r, now);
}

/** 带条右侧的赛期：到日带英文星期，只到月明写「待定」，不给具体日子 */
export function bandDate(race: Race): string {
  if (race.raceDate && DATE_RE.test(race.raceDate)) {
    const day = WEEKDAY[new Date(Date.UTC(+race.raceDate.slice(0, 4), +race.raceDate.slice(5, 7) - 1, +race.raceDate.slice(8, 10))).getUTCDay()];
    return `${race.raceDate.replace(/-/g, "·")} ${day}`;
  }
  const key = raceMonthKey(race);
  return key ? `${key.replace("-", "·")} 待定` : "赛期待定";
}

/** 带条底色：号码红只给「今日开跑」，其余按流程冷热排 */
export function bandTone(status: DisplayStatus): string {
  switch (status) {
    case "today": return "red";
    case "open": return "blue";
    case "drawing": return "amber";
    case "pending": return "slate";
    case "finished": return "gray";
    default: return "ink";
  }
}
