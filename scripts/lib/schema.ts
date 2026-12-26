// scripts/lib/schema.ts —— data/races.json 的字段契约校验（纯函数，带单元测试）
// 背景：数据文件与代码版本不兼容时原先无法检测——代码静默丢字段或前端崩溃。
// 现在字段契约固化在 data/schema.json，发布前检测逐条比对：
//   - schema 文件缺失/损坏 → 硬错误（不安全路径必须被拦截，不允许"没有契约就放行"）
//   - 记录出现契约外字段 → 硬错误（防止 AI/代码写入无人消费的脏字段）
//   - 必填字段缺失、类型不符 → 硬错误（防止新版本代码读取旧数据时静默丢字段）
//   - 赛期精度（v7）：raceDate（到日）与 raceMonth（到月）至少有一个、格式合规、同时存在则同月
import { isCalendarDate, validSources, validChannels, validHistoricSites } from "../../src/lib/evidence";
import { readFileSync } from "fs";

export interface RaceSchema {
  schemaVersion: number;
  required: string[];
  optional: string[];
  types: Record<string, string>;
}

export const SCHEMA_PATH = "data/schema.json";

const MONTH_RE = /^\d{4}-\d{2}$/;

/** YYYY-MM 且月份在 1~12：正则放过 2027-13 这类「形状对但日历上不存在」的月份 */
function isCalendarMonth(value: unknown): value is string {
  if (typeof value !== "string" || !MONTH_RE.test(value)) return false;
  const month = Number(value.slice(5, 7));
  return month >= 1 && month <= 12;
}

/**
 * 赛期精度规则（契约 v7）：官方公布到日填 raceDate，只公布到月填 raceMonth，两者至少有一。
 * 田协 2027 名录 484 场里 245 场只给到月，缺这条规则就只能把「3 月」编成某个具体日子。
 */
function raceDateIssues(name: string, r: Record<string, unknown>): string[] {
  const day = typeof r.raceDate === "string" ? r.raceDate : "";
  const month = typeof r.raceMonth === "string" ? r.raceMonth : "";
  const dayOk = isCalendarDate(day);
  const monthOk = isCalendarMonth(r.raceMonth);
  const errs: string[] = [];
  if (day && !dayOk) errs.push(`${name}: raceDate 格式非法（${day}，应为有效日期 YYYY-MM-DD）`);
  if (month && !monthOk) errs.push(`${name}: raceMonth 格式非法（${month}，应为 YYYY-MM）`);
  if (!dayOk && !monthOk) errs.push(`${name}: 缺少赛期（raceDate 与 raceMonth 至少有一个）`);
  if (dayOk && monthOk && month !== day.slice(0, 7)) errs.push(`${name}: raceMonth 与 raceDate 不符（${month} vs ${day}）`);
  return errs;
}

export function loadSchema(path: string = SCHEMA_PATH): RaceSchema {
  const raw = JSON.parse(readFileSync(path, "utf8")) as RaceSchema;
  if (typeof raw.schemaVersion !== "number" || !Array.isArray(raw.required) || !raw.types) {
    throw new Error(`schema.json 结构损坏：缺少 schemaVersion/required/types`);
  }
  return raw;
}

function typeOk(value: unknown, spec: string): boolean {
  if (spec === "RaceSource[]") return validSources(value);
  if (spec === "RegistrationChannel[]") return validChannels(value);
  if (spec === "HistoricSite[]") return validHistoricSites(value);
  if (spec.startsWith("enum:")) return typeof value === "string" && spec.slice(5).split(",").includes(value);
  if (spec === "string[]") return Array.isArray(value) && value.every(v => typeof v === "string");
  if (spec === "boolean") return typeof value === "boolean";
  if (spec === "string") return typeof value === "string";
  return true; // 未知类型描述不拦截（schema 写错在加载时已有测试兜底）
}

// 返回全部违规描述；空数组 = 通过
export function schemaIssues(races: Record<string, unknown>[], schema: RaceSchema): string[] {
  const known = new Set([...schema.required, ...schema.optional]);
  const errs: string[] = [];
  for (const r of races) {
    const name = typeof r.name === "string" ? r.name : String(r.id ?? "?");
    for (const k of schema.required) {
      if (r[k] === undefined || r[k] === null) errs.push(`${name}: 缺少必填字段 ${k}（schema v${schema.schemaVersion}）`);
    }
    errs.push(...raceDateIssues(name, r));
    const day = isCalendarDate(r.raceDate) ? r.raceDate : "";
    const month = isCalendarMonth(r.raceMonth) ? r.raceMonth : "";
    if (validChannels(r.registrationChannels)) {
      if (day && r.registrationChannels.some(channel => channel.regEnd && channel.regEnd >= day))
        errs.push(`${name}: 报名通道截止日期不早于比赛日`);
      // 只公布到月时证不出"截止日早于比赛日"（比赛可能落在当月任何一天），
      // 只拦明显跨到比赛月之后的——与 validation.ts 的 dateConflict 同一口径，
      // 按月初硬拦会让整批发布卡在无法自证的记录上（2026-10-06 泰宁那种整批停更的翻版）。
      if (!day && month && r.registrationChannels.some(channel => channel.regEnd && channel.regEnd.slice(0, 7) > month))
        errs.push(`${name}: 报名通道截止日期晚于比赛月（${month}）`);
    }
    for (const k of Object.keys(r)) {
      // 可选字段显式写成 undefined 等同没有这个字段（脚本里 {...race, raceDate: undefined} 的常态）
      if (r[k] === undefined) continue;
      if (!known.has(k)) errs.push(`${name}: 出现契约外字段 ${k}（schema v${schema.schemaVersion}，代码与数据已漂移）`);
      else if (schema.types[k] && !typeOk(r[k], schema.types[k])) errs.push(`${name}: 字段 ${k} 类型不符（期望 ${schema.types[k]}）`);
    }
  }
  return errs;
}
