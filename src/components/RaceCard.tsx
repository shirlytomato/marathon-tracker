import type { Race } from "@/types/race";
import { withGeneralRegistration, deriveStatus, daysLeftUntil } from "@/lib/status";
import { formatFee, formatScale, locationLine, lotteryRow, registrationRow, TBD } from "@/lib/presentation";
import type { RaceTab } from "@/lib/categories";
import { LevelBadge, StatusBadge } from "./Badge";
import RaceDetails from "./RaceDetails";
import { CalendarDaysIcon, MapPinIcon, TicketIcon, TimerIcon } from "./icons";

export default function RaceCard({ race: input, now, tab }: { race: Race; now: Date; tab?: RaceTab }) {
  const race = withGeneralRegistration(input);
  const status = deriveStatus(race, now);
  const resolvedTab: RaceTab = tab ?? (race.country === "中国" ? "domestic" : "international");
  const daysLeft = race.regEnd ? daysLeftUntil(race.regEnd, now) : null;
  const urgent = status === "open" && daysLeft !== null && daysLeft <= 7;

  const scaleValue = formatScale(race);
  const feeValue = formatFee(race);
  const scaleKnown = scaleValue !== null && scaleValue !== TBD;
  const feeKnown = feeValue !== null && feeValue !== TBD;
  const bothMissing = !!scaleValue && !!feeValue && !scaleKnown && !feeKnown;

  return (
    <div className={`rounded-xl border bg-white p-5 shadow-sm transition-shadow hover:shadow-md lg:p-6 ${
      urgent ? "border-red-300 ring-1 ring-red-200" : "border-slate-200"
    }`}>
      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge status={status} />
        <LevelBadge category={race.category} tab={resolvedTab} className="basis-full lg:basis-auto" />
        {urgent && daysLeft !== null && (
          <span className="ml-auto inline-flex items-center gap-1 rounded-md bg-red-50 px-2 py-0.5 text-xs font-bold text-red-600">
            <TimerIcon className="h-3.5 w-3.5" />
            {daysLeft === 0 ? "今天截止" : `${daysLeft} 天后截止`}
          </span>
        )}
      </div>

      <h3 className="mt-2 min-w-0 break-words text-xl font-bold tracking-tight text-slate-900 lg:text-2xl">{race.name}</h3>
      <p className="mt-1 flex items-center gap-1 text-sm text-slate-500 lg:text-base">
        <MapPinIcon className="h-3.5 w-3.5" />
        {locationLine(race)}
      </p>

      <div className="mt-3 space-y-1 rounded-lg border border-slate-100 bg-slate-50/60 px-3 py-2 text-sm lg:text-base">
        <div className="flex items-baseline gap-3">
          <span className="w-8 shrink-0 text-xs text-slate-400">报名</span>
          <span className={status === "open" ? "font-semibold text-orange-700" : "text-slate-500"}>{registrationRow(race, now)}</span>
        </div>
        <div className="flex items-center gap-3">
          <span className="w-8 shrink-0 text-xs text-slate-400">抽签</span>
          <span className="inline-flex items-center gap-1 text-slate-500">
            <TicketIcon className="h-3.5 w-3.5" />
            {lotteryRow(race)}
          </span>
        </div>
        <div className="flex items-center gap-3">
          <span className="w-8 shrink-0 text-xs text-slate-400">比赛</span>
          <span className="inline-flex items-center gap-1 font-bold text-slate-900">
            <CalendarDaysIcon className="h-3.5 w-3.5" />
            <span className={status === "today" ? "text-orange-600" : undefined}>{race.raceDate}</span>
          </span>
        </div>
      </div>

      {bothMissing ? (
        <>
          <p className="mt-3 text-sm text-slate-400 lg:hidden">规模 / 费用待补</p>
          <div className="mt-3 hidden flex-wrap items-center gap-x-5 gap-y-1 text-sm lg:flex">
            <span><span className="mr-1.5 text-xs text-slate-400">赛事规模</span><span className="text-slate-400">{scaleValue}</span></span>
            <span><span className="mr-1.5 text-xs text-slate-400">报名费</span><span className="text-slate-400">{feeValue}</span></span>
          </div>
        </>
      ) : (scaleValue || feeValue) && (
        <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1 text-sm">
          {scaleValue && (
            <span>
              <span className="mr-1.5 text-xs text-slate-400">赛事规模</span>
              {scaleKnown ? <b className="font-semibold text-slate-700">{scaleValue}</b> : <span className="text-slate-400">{scaleValue}</span>}
            </span>
          )}
          {feeValue && (
            <span>
              <span className="mr-1.5 text-xs text-slate-400">报名费</span>
              {feeKnown ? <b className="font-semibold text-slate-700">{feeValue}</b> : <span className="text-slate-400">{feeValue}</span>}
            </span>
          )}
        </div>
      )}

      <RaceDetails race={race} now={now} />
    </div>
  );
}
