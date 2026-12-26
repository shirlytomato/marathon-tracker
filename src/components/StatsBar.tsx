import type { Race } from "@/types/race";
import { formatCheckedAt, summarizeFreshness, type UpdateHealth } from "@/lib/freshness";
import { CircleAlertIcon } from "./icons";
import healthJson from "../../data/update-health.json";

const cards = {
  today: { tone: "today", label: "场今日开跑" },
  open: { tone: "open", label: "场报名中" },
  draw: { tone: "draw", label: "场抽签中" },
} as const;

export default function StatsBar({ open, drawing, todayCount, activeStatus, onToggleStatus, onJumpToday, races, now, deployedAt }: {
  open: number; drawing: number; todayCount: number; activeStatus: "open" | "drawing" | "";
  onToggleStatus: (status: "open" | "drawing") => void; onJumpToday: () => void;
  races: Race[]; now: Date; deployedAt: string;
}) {
  const health: UpdateHealth = healthJson;
  const freshness = summarizeFreshness(races, now);
  const statusCards = [
    { key: "open" as const, card: cards.open, value: open },
    { key: "drawing" as const, card: cards.draw, value: drawing },
  ];
  return (
    <div>
      <div className={`stats${todayCount > 0 ? "" : " two"}`}>
        {todayCount > 0 && (
          <button type="button" onClick={onJumpToday} className={`stat ${cards.today.tone}`}>
            <span className="bar" />
            <span className="n">{todayCount}</span>
            <span className="tx"><b>{cards.today.label}</b></span>
          </button>
        )}
        {statusCards.map(({ key, card, value }) => (
          <button key={key} type="button" aria-pressed={activeStatus === key} onClick={() => onToggleStatus(key)}
            className={`stat ${card.tone}${value === 0 ? " zero" : ""}${activeStatus === key ? " sel" : ""}`}>
            <span className="bar" />
            <span className="n">{value}</span>
            <span className="tx"><b>{card.label}</b></span>
          </button>
        ))}
      </div>
      <details className="meta">
        <summary>本分区记录最近更新：{formatCheckedAt(freshness.latestRecordAt)}（北京时间）</summary>
        <p>最近正常完成任务：{formatCheckedAt(health.lastSuccessfulRun)}</p>
        {health.lastRun && <p>最近发布批次：{formatCheckedAt(health.lastRun.completedAt)} · 成功 {health.lastRun.succeeded} 场 / 失败 {health.lastRun.failed} 场</p>}
        <p>页面构建：{formatCheckedAt(deployedAt)}，不代表赛事信息已重新核验。</p>
      </details>
      {freshness.staleDaily > 0 && (
        <p role="note" className="alert">
          <CircleAlertIcon />
          <span>{freshness.staleDaily} 场需每日检查的赛事已超过 36 小时未更新或更新时间异常，报名信息待复核，请以官方公告为准。</span>
        </p>
      )}
      {/* failedNames 是本次新增字段，已发布的历史 update-health.json 里没有，缺省时只报数量 */}
      {!!health.lastRun?.failed && (
        <p className="alert">
          <CircleAlertIcon />
          <span>
            最近发布批次有 {health.lastRun.failed} 场复查未成功，仍显示上次数据
            {health.lastRun.failedNames?.length ? `：${health.lastRun.failedNames.join("、")}` : "。"}
          </span>
        </p>
      )}
    </div>
  );
}
