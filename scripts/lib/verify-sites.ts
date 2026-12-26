// scripts/lib/verify-sites.ts —— verify-data 官网与历年官网的实测清单（纯函数，带单元测试）
import type { Race } from "../../src/types/race";
import { racePeriodPassed } from "../../src/lib/race-date";

export interface SiteTarget {
  race: Race;
  url: string;
  kind: "official" | "historic";
  year?: number;
  strict: boolean; // AI 新写入的官网：不可达硬拦截；其余仅警告
  label: string;
}

/** 赛期已整体过去的赛事跳过（只到月的要整月过完）；豁免域名跳过；alive=false 的历年官网已知失效，不再浪费请求 */
export function collectSiteTargets(races: Race[], today: string, aiSites: Set<string>, exempt: string[]): SiteTarget[] {
  const isExempt = (url: string) => exempt.some(domain => url.includes(domain));
  const targets: SiteTarget[] = [];
  for (const race of races) {
    if (racePeriodPassed(race, today)) continue;
    if (race.officialSite && !isExempt(race.officialSite)) {
      targets.push({
        race, url: race.officialSite, kind: "official",
        strict: aiSites.has(race.officialSite), label: race.name,
      });
    }
    for (const site of race.historicSites ?? []) {
      if (site.alive === false || isExempt(site.url)) continue;
      targets.push({
        race, url: site.url, kind: "historic", year: site.year,
        strict: false, label: `${race.name} · ${site.year} 历年官网`,
      });
    }
  }
  return targets;
}
