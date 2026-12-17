import type { Race } from "@/types/race";
import { formatCheckedAt } from "@/lib/freshness";
import { eventFeeLine, historicSitesView, officialSiteVerifiedDate, requirementsText } from "@/lib/presentation";
import { ChevronDownIcon, ExternalLinkIcon } from "./icons";
import RaceEvidence from "./RaceEvidence";

function hostOf(url: string): string | null {
  try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return null; }
}

export default function RaceDetails({ race, now }: { race: Race; now: Date }) {
  const host = race.officialSite ? hostOf(race.officialSite) : null;
  const verified = officialSiteVerifiedDate(race);
  const { allSameSite, sites } = historicSitesView(race);
  const feeLine = eventFeeLine(race);
  return (
    <details className="mt-3 border-t border-slate-100 pt-1 text-sm text-slate-600">
      <summary className="flex min-h-11 cursor-pointer items-center gap-1 py-2 font-medium text-slate-700">
        <ChevronDownIcon className="h-4 w-4" />
        详情
      </summary>
      <div className="space-y-1 pb-2 text-xs leading-6">
        {race.officialSite && host && (
          <p className="flex flex-wrap items-center gap-x-2">
            <a href={race.officialSite} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-1 font-medium text-orange-700">
              官网 · {host} <ExternalLinkIcon className="h-3.5 w-3.5" />
            </a>
            {verified && <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-emerald-700">已核验 {verified}</span>}
          </p>
        )}
        {allSameSite ? (
          <p className="text-slate-500">历年与官网同站</p>
        ) : sites.length > 0 && (
          <p className="flex flex-wrap items-center gap-x-2">
            <span className="text-slate-500">历年官网</span>
            {sites.map(site => site.alive ? (
              <a key={site.year} href={site.url} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-0.5 underline">
                {site.label} <ExternalLinkIcon className="h-3 w-3" />
              </a>
            ) : (
              <span key={site.year} className="text-slate-400 line-through">{site.label}</span>
            ))}
          </p>
        )}
        {feeLine && <p><span className="text-slate-500">项目 / 费用</span> <span className="text-slate-700">{feeLine}</span></p>}
        {/* 田协 A 类内部仍分 A1 / A2，成绩效力不同；类别字段不拆，这里补半句免得说漏。 */}
        {race.category === "A" && <p><span className="text-slate-500">认证</span> <span className="text-slate-700">中国田协 A 类 · A1 类成绩计入田协排名，A2 类不计</span></p>}
        <p><span className="text-slate-500">报名门槛</span> <span className="text-slate-700">{requirementsText(race)}</span></p>
        <RaceEvidence race={race} now={now} showSite={false} />
        <p className="text-slate-400">记录更新 {formatCheckedAt(race.updatedAt)}（北京时间）</p>
      </div>
    </details>
  );
}
