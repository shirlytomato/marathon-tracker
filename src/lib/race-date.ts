// src/lib/race-date.ts —— 赛期精度统一口径（到日 / 只到月）
// 背景：田协《2027 年全国马拉松赛事名录》484 场里有 245 场只公布到月。契约 v7 起
// raceDate 降为可选、新增可选 raceMonth（YYYY-MM），所有「按赛期推导」的地方都必须
// 区分这两种精度：只到月的场次可以排序、按月筛选、按月停查，但不能对外宣称具体比赛日。

export const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
export const MONTH_RE = /^\d{4}-\d{2}$/;

/** 赛期字段精度不敏感的调用方（脚本侧的去重入参形状不同，靠结构类型兼容） */
export type RaceDateLike = { raceDate?: string; raceMonth?: string };

/** 东八区的今天（YYYY-MM-DD）：站点口径全部按北京时间，不受访客时区影响 */
export function beijingToday(now: Date): string {
  return new Date(now.getTime() + 8 * 3600000).toISOString().slice(0, 10);
}

/** 赛期所属月份 YYYY-MM；两个字段都没有则空串 */
export function raceMonthKey(race: RaceDateLike): string {
  if (race.raceDate && DATE_RE.test(race.raceDate)) return race.raceDate.slice(0, 7);
  if (race.raceMonth && MONTH_RE.test(race.raceMonth)) return race.raceMonth;
  return "";
}

/** 赛期年份 YYYY；缺失则空串 */
export function raceYear(race: RaceDateLike): string {
  return raceMonthKey(race).slice(0, 4);
}

/** 对外展示的赛期文本：到日显示到日，只到月显示到月，都没有显示「待定」 */
export function raceDateLabel(race: RaceDateLike): string {
  if (race.raceDate && DATE_RE.test(race.raceDate)) return race.raceDate;
  return raceMonthKey(race) || "待定";
}

/**
 * 排序/调度用的近似时刻（东八区）：整天取当天零点，只到月取该月 1 日零点。
 * 仅用于内部排序与查询分级，不作为任何对跑者可见的日期承诺。
 */
export function raceSortTime(race: RaceDateLike): number {
  const key = raceMonthKey(race);
  if (!key) return NaN;
  return new Date(`${key}-${race.raceDate && DATE_RE.test(race.raceDate) ? race.raceDate.slice(8, 10) : "01"}T00:00:00+08:00`).getTime();
}

/** 排序键：缺赛期或格式非法的场次排到最后，避免 NaN 进比较器 */
export function raceSortKey(race: RaceDateLike): number {
  const t = raceSortTime(race);
  return Number.isNaN(t) ? Number.MAX_SAFE_INTEGER : t;
}

/**
 * 调度用的「最晚可能赛期」（东八区零点）：到日就是当天，只到月就是当月最后一天。
 * 只到月的场次可能落在当月任何一天，按月初估剩余天数会把本月的赛事当成已过期。
 */
export function raceLatestTime(race: RaceDateLike): number {
  const key = raceMonthKey(race);
  if (!key) return NaN;
  if (race.raceDate && DATE_RE.test(race.raceDate)) return raceSortTime(race);
  const lastDay = new Date(Date.UTC(Number(key.slice(0, 4)), Number(key.slice(5, 7)), 0)).toISOString().slice(0, 10);
  return new Date(`${lastDay}T00:00:00+08:00`).getTime();
}

/** 赛期是否已整体过去：整天要过完当天，只到月要过完整个月。 */
export function racePeriodPassed(race: RaceDateLike, today: string): boolean {
  if (race.raceDate && DATE_RE.test(race.raceDate)) return race.raceDate < today;
  if (race.raceMonth && MONTH_RE.test(race.raceMonth)) return race.raceMonth < today.slice(0, 7);
  return false; // 无赛期：不能凭空判定已完赛
}

export function raceIsPast(race: RaceDateLike, now: Date): boolean {
  return racePeriodPassed(race, beijingToday(now));
}
