import { Fragment, type ReactNode } from "react";
import type { Race } from "@/types/race";
import { dayGap, daysLeftUntil, deriveStatus, STATUS_LABEL, withGeneralRegistration } from "@/lib/status";
import { factBits, locationLine, lotteryRow, rangeText, type FactChunk } from "@/lib/presentation";
import { DATE_RE, MONTH_RE, raceDateLabel, raceYear } from "@/lib/race-date";
import { bandDate, bandTone, bibCount } from "@/lib/bib";
import type { RaceTab } from "@/lib/categories";
import { LevelMark } from "./Badge";
import RaceDetails from "./RaceDetails";

const FULL = "全程马拉松";
const HALF = "半程马拉松";

function eventsLabel(race: Race): string {
  const set = new Set(race.events.map(e => e.trim()).filter(Boolean));
  const others = [...set].filter(e => e !== FULL && e !== HALF);
  const base = set.has(FULL) && set.has(HALF)
    ? "设全马 · 半马"
    : set.has(FULL)
      ? "只办全马"
      : set.has(HALF)
        ? "只办半马"
        : null;
  if (!base) return [...set].join(" · ") || "项目待公布";
  return others.length ? `${base} 等` : base;
}

function MatrixCell({ chunks, combined }: { chunks: FactChunk[]; combined: boolean }) {
  if (!chunks.length) {
    return (
      <span className="mv">
        <span className="tbd">待补</span>
      </span>
    );
  }
  return (
    <span className="mv">
      {chunks.map((chunk, i) => (
        <Fragment key={i}>
          {i > 0 && <span className="np">·</span>}
          {chunk.text && <span>{chunk.text}</span>}
          {chunk.num && <b>{chunk.num}</b>}
          {chunk.unit && <em>{chunk.unit}</em>}
        </Fragment>
      ))}
      {combined && <span className="np">未分项</span>}
    </span>
  );
}

export default function RaceCard({ race: input, now, tab, no }: { race: Race; now: Date; tab?: RaceTab; no?: number }) {
  const race = withGeneralRegistration(input);
  const status = deriveStatus(race, now);
  const resolvedTab: RaceTab = tab ?? (race.country === "中国" ? "domestic" : "international");
  const daysLeft = race.regEnd ? daysLeftUntil(race.regEnd, now) : null;
  const urgent = status === "open" && daysLeft !== null && daysLeft <= 7;
  const count = bibCount(race, now);

  const scale = factBits(race, "scale");
  const fee = factBits(race, "fee");
  const bothMissing = scale.chunks.length === 0 && fee.chunks.length === 0;

  // 报名节点：报名中（红点蓝字）/ 待到点（有空心未来点）/ 无窗口（虚线无节点）/ 已截止（灰实点）
  const regRange = rangeText(race.regStart, race.regEnd);
  const regCls = status === "open" ? "tp now live" : status === "pending" ? (regRange ? "tp next" : "tp na") : "tp done";
  const regText = status === "open" ? (regRange ?? "报名中") : status === "pending" ? (regRange ?? "待官方公告") : (regRange ?? "已截止");
  let regSub: ReactNode = null;
  if (status === "open") {
    if (daysLeft !== null) {
      regSub = urgent ? (
        <span className="sub">
          <i className="urgent">{daysLeft === 0 ? "今天截止" : `${daysLeft} 天后截止`}</i>
        </span>
      ) : (
        <span className="sub">剩 {daysLeft} 天</span>
      );
    }
  } else if (status !== "pending" && regRange) {
    regSub = <span className="sub">已截止</span>;
  }

  const lotteryCls =
    race.needLottery === false
      ? "tp na"
      : status === "drawing"
        ? "tp now"
        : race.lotteryDate
          ? dayGap(race.lotteryDate, now) <= 0
            ? "tp done"
            : "tp next"
          : "tp na";

  const exactDate = !!race.raceDate && DATE_RE.test(race.raceDate);
  const monthOnly = !exactDate && !!race.raceMonth && MONTH_RE.test(race.raceMonth);
  const hasDate = exactDate || monthOnly;
  const raceCls = status === "finished" ? "tp done" : status === "today" ? "tp now" : hasDate ? "tp next" : "tp na";

  const eventSet = new Set(race.events.map(e => e.trim()));
  const eventRows = [eventSet.has(FULL) && "全马", eventSet.has(HALF) && "半马"].filter((label): label is string => !!label);
  const allNamed = (chunks: FactChunk[]) => chunks.every(c => c.name);
  const canSplit = eventRows.length > 0 && !fee.combined && !scale.combined && allNamed(fee.chunks) && allNamed(scale.chunks);
  const matrixRows = canSplit
    ? eventRows.map(label => ({
        label,
        feeChunks: fee.chunks.filter(c => c.name === label),
        feeCombined: false,
        scaleChunks: scale.chunks.filter(c => c.name === label),
        scaleCombined: false,
      }))
    : eventRows.length === 1
      ? [{ label: eventRows[0], feeChunks: fee.chunks, feeCombined: false, scaleChunks: scale.chunks, scaleCombined: false }]
      : [{ label: "合计", feeChunks: fee.chunks, feeCombined: fee.combined, scaleChunks: scale.chunks, scaleCombined: scale.combined }];

  return (
    <article className={`bib band-${bandTone(status)}${status === "finished" ? " fin" : ""}`}>
      <div className="band">
        <span className="no">{no !== undefined ? `NO. ${String(no).padStart(2, "0")}` : ""}</span>
        <span className="st">{STATUS_LABEL[status]}</span>
        <span className="rt">{bandDate(race)}</span>
      </div>
      <div className="card">
        <div className="num">
          <span className={`cd${count.wide ? " l3" : ""}${count.value === "—" ? " dash" : ""}`}>
            {count.value}
            {count.unit && <i>{count.unit}</i>}
          </span>
          <span className="cl">{count.label}</span>
        </div>
        <div className="info">
          <h3 className="nm">
            {race.name}
            <LevelMark category={race.category} tab={resolvedTab} year={raceYear(race)} />
          </h3>
          <p className="mt">
            <span>{locationLine(race)}</span>
            <span className="dv">/</span>
            <span>{eventsLabel(race)}</span>
          </p>
          <div className="ib">
            <div className="tl">
              <div className={regCls}>
                <span className="tk">报名</span>
                <span className="tv">
                  {regText}
                  {regSub}
                </span>
              </div>
              <div className={lotteryCls}>
                <span className="tk">抽签</span>
                <span className="tv">{lotteryRow(race)}</span>
              </div>
              <div className={raceCls}>
                <span className="tk">比赛</span>
                <span className="tv">
                  {raceDateLabel(race)}
                  {monthOnly && <span className="pub">待公布</span>}
                </span>
              </div>
            </div>
            {bothMissing ? (
              <div className="mx none">规模与报名费均未公布</div>
            ) : (
              <div className="mx">
                <span className="mh"></span><span className="mh">报名费</span><span className="mh">赛事规模</span>
                {matrixRows.map(row => (
                  <Fragment key={row.label}>
                    <span className="mr">{row.label}</span>
                    <MatrixCell chunks={row.feeChunks} combined={row.feeCombined} />
                    <MatrixCell chunks={row.scaleChunks} combined={row.scaleCombined} />
                  </Fragment>
                ))}
              </div>
            )}
          </div>
          <RaceDetails race={race} now={now} />
        </div>
      </div>
    </article>
  );
}
