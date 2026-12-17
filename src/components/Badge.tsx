import type { RaceCategory } from "@/types/race";
import type { DisplayStatus } from "@/types/race";
import { STATUS_LABEL } from "@/lib/status";
import { levelOf, type RaceTab } from "@/lib/categories";

const STATUS_STYLE: Record<DisplayStatus, string> = {
  open: "bg-emerald-50 text-emerald-700 border-emerald-200",
  today: "bg-orange-500 text-white border-orange-500",
  drawing: "bg-amber-50 text-amber-700 border-amber-200",
  pending: "bg-violet-50 text-violet-700 border-violet-200",
  closed: "bg-slate-100 text-slate-600 border-slate-200",
  finished: "bg-slate-50 text-slate-400 border-slate-100",
};

export function StatusBadge({ status }: { status: DisplayStatus }) {
  return (
    <span className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-semibold lg:text-sm ${STATUS_STYLE[status]}`}>
      {STATUS_LABEL[status]}
    </span>
  );
}

/** 官方徽章未到位前 icon 留空 = 纯文字；A/B 类无官方图标，纯文字灰显，统一不加胶囊外框。机构前缀压成浅灰小字，避免抢档位。 */
const LEVEL_TONE: Record<string, string> = {
  platinum: "text-slate-600",
  gold: "text-amber-700",
  elite: "text-violet-700",
  label: "text-emerald-700",
  major: "text-indigo-800",
  a: "text-slate-400 font-semibold",
  b: "text-slate-400 font-medium",
};

export function LevelBadge({ category, tab, className = "" }: { category: RaceCategory; tab: RaceTab; className?: string }) {
  const meta = levelOf(category, tab);
  if (!meta) return null;
  return (
    <span className={`inline-flex items-center text-xs font-bold lg:text-sm ${LEVEL_TONE[meta.tone] ?? "text-slate-500"} ${className}`}>
      <span className="mr-1 shrink-0 text-[11px] font-normal text-slate-400">{meta.org} ·</span>
      {meta.icon && <img src={meta.icon} alt="" className="mr-1 h-4 w-4 shrink-0" />}
      {meta.label}
    </span>
  );
}
