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
    <details className="dtl">
      <summary>
        <ChevronDownIcon />
        详情
      </summary>
      <div className="box">
        {race.officialSite && host && (
          <p>
            <a href={race.officialSite} target="_blank" rel="noreferrer">官网 · {host} <ExternalLinkIcon /></a>
            {verified && <span className="verified">已核验 {verified}</span>}
          </p>
        )}
        {allSameSite ? (
          <p><span className="kk">历年</span>历年与官网同站</p>
        ) : sites.length > 0 && (
          <p>
            <span className="kk">历年官网</span>
            {sites.map(site => site.alive ? (
              <a key={site.year} href={site.url} target="_blank" rel="noreferrer">{site.label}</a>
            ) : (
              <span key={site.year} className="off">{site.label}</span>
            ))}
          </p>
        )}
        {feeLine && <p><span className="kk">项目 / 费用</span> {feeLine}</p>}
        {/* 田协 A 类内部仍分 A1 / A2，成绩效力不同；类别字段不拆，这里补半句免得说漏。 */}
        {race.category === "A" && <p><span className="kk">认证</span> 中国田协 A 类 · A1 类成绩计入田协排名，A2 类不计</p>}
        <p><span className="kk">报名门槛</span> {requirementsText(race)}</p>
        <RaceEvidence race={race} now={now} showSite={false} />
        <p className="stamp">记录更新 {formatCheckedAt(race.updatedAt)}（北京时间）</p>
      </div>
    </details>
  );
}
