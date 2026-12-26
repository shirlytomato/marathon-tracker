import pendingJson from "../../data/pending-reviews.json";
import type { DisplayStatus, Race } from "@/types/race";
import { STATUS_LABEL, deriveStatus } from "@/lib/status";
import { isHttpUrl, panelLinks, unrecordedLine } from "@/lib/evidence";
import { raceDateLabel } from "@/lib/race-date";
import { ChevronDownIcon } from "./icons";

const kinds = { general: "普通报名", charity: "慈善名额", tour: "旅行套餐" };
const entrances = { website: "官网", wechat_official: "微信公众号", wechat_miniprogram: "微信小程序", app: "APP", platform: "第三方平台" };
const scopeLabels = { raceDate: "赛期", category: "认证", registration: "报名", general: "信息" };
// 侧边条跟卡面同色系：蓝=报名中，琥珀=抽签中，红=今日开跑，其余降成中性，避免"看着像还能报"
const tones: Record<DisplayStatus, string> = {
  open: "st-open", drawing: "st-drawing", pending: "st-pending",
  closed: "st-closed", today: "st-today", finished: "st-finished",
};
export default function RaceEvidence({ race, now, showSite = true }: { race: Race; now: Date; showSite?: boolean }) {
  const pending: { raceId: string; from: string }[] = pendingJson;
  // 候选的 from 记的是「库里当前承诺的赛期」：到日就是 raceDate，契约 v7 后只到月的场次记月份
  const period = raceDateLabel(race);
  const awaitingDateReview = period !== "待定" && pending.some(item => item.raceId === race.id && item.from === period);
  const channels = (race.registrationChannels ?? []).filter(channel => isHttpUrl(channel.url) || (typeof channel.entranceHint === "string" && !!channel.entranceHint.trim()));
  // 面板网址的唯一取舍口径：有通道核验公告时，官网与报名/信息类来源不再列行（见 panelLinks）
  const { sources, site } = panelLinks(race);
  const unrecorded = unrecordedLine(race);
  return (
    <details className="dtl">
      <summary><ChevronDownIcon />来源与报名通道</summary>
      <div className="box">
        {awaitingDateReview && <p className="pending-note">{race.raceDate ? "有赛期变更线索待复核，当前仍显示原赛期。" : "官方只公布到月份，具体比赛日的线索待人工复核。"}</p>}
        {unrecorded && <p className="miss">{unrecorded}</p>}
        {channels.map(channel => {
          const status = deriveStatus({ ...race, registrationChannels: undefined, needLottery: channel.kind === "general" && race.needLottery, regStatus: channel.status, regStart: channel.regStart, regEnd: channel.regEnd }, now);
          return <div key={channel.url ?? `${channel.name}:${channel.entranceHint}`} className={`channel ${tones[status]}`}>
            <p className="ch">{kinds[channel.kind]} · {channel.name} · {STATUS_LABEL[status]}</p>
            {channel.requirements && <p className="cn">{channel.requirements}</p>}
            <p className="cn">截止日期：{channel.regEnd || "未收录"} · 核验于 {channel.verifiedAt.slice(0, 10)}</p>
            <p className="lk">
              {isHttpUrl(channel.url) ? (
                <a href={channel.url} target="_blank" rel="noreferrer" className="entry">{status === "open" ? `查看${kinds[channel.kind]}入口 ↗` : "查看通道说明 ↗"}</a>
              ) : (
                <span className="cn how">报名方式：{channel.entranceType ? `${entrances[channel.entranceType]} · ` : ""}{channel.entranceHint}</span>
              )}
              <a href={channel.sourceUrl} target="_blank" rel="noreferrer">核验公告 ↗</a>
            </p>
          </div>;
        })}
        {showSite && site && <p className="src">
          <a href={site} target="_blank" rel="noreferrer">赛事相关网站 ↗</a>
          <span className="dim">组委会站点（规程、领物、交通等信息）</span>
        </p>}
        {sources.map(source => <p key={`${source.scope}:${source.url}`} className="src">
          <a href={source.url} target="_blank" rel="noreferrer">{new URL(source.url).hostname} ↗</a>
          {source.verifiedAt
            ? <span className="verified">{scopeLabels[source.scope]}核验于 {source.verifiedAt.slice(0, 10)}</span>
            : <span className="dim">模型提供的线索，待人工核验</span>}
        </p>)}
      </div>
    </details>
  );
}
