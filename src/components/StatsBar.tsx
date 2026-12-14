import type { Race } from "@/types/race";
import { formatCheckedAt, summarizeFreshness, type UpdateHealth } from "@/lib/freshness";
import { CircleAlertIcon } from "./icons";
import healthJson from "../../data/update-health.json";

const cardBase = "flex min-h-11 flex-col items-center justify-center rounded-xl border p-3 text-center shadow-sm transition-colors sm:p-4 lg:p-5";

export default function StatsBar({ open, drawing, todayCount, activeStatus, onToggleStatus, onJumpToday, races, now, deployedAt }: {
  open: number; drawing: number; todayCount: number; activeStatus: "open" | "drawing" | "";
  onToggleStatus: (status: "open" | "drawing") => void; onJumpToday: () => void;
  races: Race[]; now: Date; deployedAt: string;
}) {
  const health: UpdateHealth = healthJson;
  const freshness = summarizeFreshness(races, now);
  const statusCards = [
    { key: "open" as const, value: open, label: "场报名中", tone: "text-emerald-600", activeCls: "border-emerald-400 bg-emerald-50 ring-2 ring-emerald-200", hoverCls: "hover:border-emerald-200" },
    { key: "drawing" as const, value: drawing, label: "场抽签中", tone: "text-amber-600", activeCls: "border-amber-400 bg-amber-50 ring-2 ring-amber-200", hoverCls: "hover:border-amber-200" },
  ];
  return (
    <div>
      <div className={`grid gap-3 sm:gap-4 ${todayCount > 0 ? "grid-cols-3" : "grid-cols-2"}`}>
        {todayCount > 0 && (
          <button type="button" onClick={onJumpToday} className={`${cardBase} border-red-300 bg-red-50 text-red-700 hover:bg-red-100`}>
            <span className="text-2xl font-bold text-red-600 sm:text-3xl lg:text-4xl">{todayCount}</span>
            <span className="mt-1 text-xs font-semibold sm:text-sm lg:text-base">场今日开跑</span>
          </button>
        )}
        {statusCards.map(card => {
          const active = activeStatus === card.key;
          const empty = card.value === 0;
          return (
            <button key={card.key} type="button" aria-pressed={active} onClick={() => onToggleStatus(card.key)}
              className={`${cardBase} ${empty ? "opacity-50" : ""} ${active ? card.activeCls : `border-orange-100 bg-white ${card.hoverCls}`}`}>
              <span className={`text-2xl font-bold sm:text-3xl lg:text-4xl ${empty ? "text-slate-400" : card.tone}`}>{card.value}</span>
              <span className="mt-1 text-xs text-slate-500 sm:text-sm lg:text-base">{card.label}</span>
            </button>
          );
        })}
      </div>
      <details className="mt-3 text-xs leading-6 text-slate-600">
        <summary className="min-h-11 cursor-pointer py-2">本分区记录最近更新：{formatCheckedAt(freshness.latestRecordAt)}（北京时间）</summary>
        <p>最近正常完成任务：{formatCheckedAt(health.lastSuccessfulRun)}</p>
        {health.lastRun && <p>最近发布批次：{formatCheckedAt(health.lastRun.completedAt)} · 成功 {health.lastRun.succeeded} 场 / 失败 {health.lastRun.failed} 场</p>}
        <p>页面构建：{formatCheckedAt(deployedAt)}，不代表赛事信息已重新核验。</p>
      </details>
      {freshness.staleDaily > 0 && (
        <p role="note" className="mt-2 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm leading-6 text-amber-900">
          <CircleAlertIcon className="mt-1 h-4 w-4 shrink-0" />
          <span>{freshness.staleDaily} 场需每日检查的赛事已超过 36 小时未更新或更新时间异常，报名信息待复核，请以官方公告为准。</span>
        </p>
      )}
      {/* failedNames 是本次新增字段，已发布的历史 update-health.json 里没有，缺省时只报数量 */}
      {!!health.lastRun?.failed && (
        <p className="mt-2 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm leading-6 text-amber-900">
          <CircleAlertIcon className="mt-1 h-4 w-4 shrink-0" />
          <span>
            最近发布批次有 {health.lastRun.failed} 场复查未成功，仍显示上次数据
            {health.lastRun.failedNames?.length ? `：${health.lastRun.failedNames.join("、")}` : "。"}
          </span>
        </p>
      )}
    </div>
  );
}
