import type { Race } from "@/types/race";
import { daysLeftUntil, deriveStatus, withGeneralRegistration } from "./status";

export const TBD = "待补";
/** 待拍板 Q3：规模/费用缺值显示「待补」（true）或整项隐藏（false） */
export const SHOW_MISSING_FACTS = true;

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

export const formatScale = (race: Race): string | null => fact(race.scale);
export const formatFee = (race: Race): string | null => fact(race.fee);

export interface HistoricSiteView {
  year: number;
  url: string;
  alive: boolean;
  sameSite: boolean;
  label: string;
}

export function historicSitesView(race: Race): { allSameSite: boolean; sites: HistoricSiteView[] } {
  const host = (url?: string): string | null => {
    if (!url) return null;
    try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return null; }
  };
  const currentHost = host(race.officialSite);
  const sites = [...(race.historicSites ?? [])]
    .sort((a, b) => b.year - a.year)
    .map(site => {
      const alive = site.alive !== false;
      const sameSite = !!currentHost && host(site.url) === currentHost;
      return { year: site.year, url: site.url, alive, sameSite, label: `${site.year} 版${alive ? "" : "（已失效）"}` };
    });
  return { allSameSite: sites.length > 0 && sites.every(site => site.sameSite), sites };
}
