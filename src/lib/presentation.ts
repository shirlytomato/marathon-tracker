import type { Race } from "@/types/race";
import { daysLeftUntil, deriveStatus, withGeneralRegistration } from "./status";

export const TBD = "待补";
/** 待拍板 Q3：规模/费用缺值显示「待补」（true）或整项隐藏（false） */
export const SHOW_MISSING_FACTS = true;
/** 待拍板 Q2：详情折叠里的「项目 / 费用」分项行（true 保留，false 整行隐藏） */
export const SHOW_DETAIL_FACTS = true;

export function locationLine(race: Race): string {
  const parts = race.country === "中国" ? [race.province, race.city] : [race.country, race.city];
  return parts.filter(Boolean).join(" · ") || race.country;
}

const shortDate = (date: string) => date.slice(5);

function rangeText(start?: string, end?: string): string | null {
  if (start && end) return start.slice(0, 4) === end.slice(0, 4) ? `${shortDate(start)} – ${shortDate(end)}` : `${start} – ${end}`;
  if (start) return `开报 ${shortDate(start)}`;
  if (end) return `截止 ${shortDate(end)}`;
  return null;
}

export function registrationRow(raceInput: Race, now: Date): string {
  const race = withGeneralRegistration(raceInput);
  const status = deriveStatus(race, now);
  const range = rangeText(race.regStart, race.regEnd);
  if (status === "open") {
    if (race.regEnd) {
      const days = daysLeftUntil(race.regEnd, now);
      const remain = days === 0 ? "今天截止" : `剩 ${days} 天`;
      return range ? `${range} · ${remain}` : `截止 ${shortDate(race.regEnd)} · ${remain}`;
    }
    if (race.regStart) return `开报 ${shortDate(race.regStart)} · 报名中`;
    return "报名中";
  }
  if (status === "pending") return range ?? "待官方公告";
  return range ? `${range} 已截止` : "已截止";
}

export function lotteryRow(race: Race): string {
  if (race.lotteryDate) return shortDate(race.lotteryDate);
  if (race.needLottery === false) return "无需抽签";
  return "待官方公告";
}

function fact(value?: string): string | null {
  const trimmed = value?.trim();
  if (trimmed) return trimmed;
  return SHOW_MISSING_FACTS ? TBD : null;
}

const FULL_EVENT = "全程马拉松";
const HALF_EVENT = "半程马拉松";

interface FactPart {
  label: string;
  value?: string;
}

/** 按赛事实际开办的项目决定显示全马/半马哪几档 */
function eventParts(race: Race, full?: string, half?: string): FactPart[] {
  const events = new Set(race.events.map(event => event.trim()));
  const parts: FactPart[] = [];
  if (events.has(FULL_EVENT)) parts.push({ label: "全马", value: full });
  if (events.has(HALF_EVENT)) parts.push({ label: "半马", value: half });
  return parts;
}

/** 有任一分项就按分项显示，缺的那项走「待补」；一项都没填则返回 null 交给备注回落 */
function partsLine(parts: FactPart[]): string | null {
  if (!parts.some(part => part.value?.trim())) return null;
  const lines = parts
    .map(part => {
      const value = fact(part.value);
      return value ? `${part.label} ${value}` : null;
    })
    .filter((line): line is string => !!line);
  return lines.length ? lines.join(" · ") : null;
}

export function formatScale(race: Race): string | null {
  return partsLine(eventParts(race, race.scaleFull, race.scaleHalf)) ?? fact(race.scaleNote);
}

export function formatFee(race: Race): string | null {
  return partsLine(eventParts(race, race.feeFull, race.feeHalf)) ?? fact(race.feeNote);
}

export interface HistoricSiteView {
  year: number;
  url: string;
  alive: boolean;
  sameSite: boolean;
  label: string;
}

export function historicSitesView(race: Race): { allSameSite: boolean; sites: HistoricSiteView[] } {
  const currentHost = hostOf(race.officialSite);
  const sites = [...(race.historicSites ?? [])]
    .sort((a, b) => b.year - a.year)
    .map(site => {
      const alive = site.alive !== false;
      const sameSite = !!currentHost && hostOf(site.url) === currentHost;
      return { year: site.year, url: site.url, alive, sameSite, label: `${site.year} 版${alive ? "" : "（已失效）"}` };
    });
  return { allSameSite: sites.length > 0 && sites.every(site => site.sameSite), sites };
}

function hostOf(url?: string): string | null {
  if (!url) return null;
  try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return null; }
}

/** 官网的核验日期：只认同域来源的 verifiedAt，没有就不挂标签，不拿 updatedAt 冒充 */
export function officialSiteVerifiedDate(race: Race): string | null {
  const currentHost = hostOf(race.officialSite);
  if (!currentHost) return null;
  const dates = (race.sources ?? [])
    .filter(source => source.verifiedAt && hostOf(source.url) === currentHost)
    .map(source => source.verifiedAt!.slice(0, 10))
    .sort();
  return dates.at(-1) ?? null;
}

export function requirementsText(race: Race): string {
  const parts = [...new Set((race.registrationChannels ?? [])
    .map(channel => channel.requirements?.trim())
    .filter((value): value is string => !!value))];
  return parts.length ? parts.join("；") : TBD;
}

export function eventFeeLine(race: Race): string | null {
  if (!SHOW_DETAIL_FACTS) return null;
  const events = race.events.map(event => event.trim()).filter(Boolean).join(" / ");
  const fees = eventParts(race, race.feeFull, race.feeHalf)
    .map(part => (part.value?.trim() ? `${part.label} ${part.value.trim()}` : null))
    .filter((line): line is string => !!line);
  return [events, ...fees, race.feeNote?.trim()].filter(Boolean).join(" · ") || null;
}
