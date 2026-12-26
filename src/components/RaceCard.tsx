import type { Race } from "@/types/race";
import { dayGap, deriveStatus, daysLeftUntil, STATUS_LABEL, withGeneralRegistration } from "@/lib/status";
import { factBits, locationLine, lotteryRow, registrationRow, type FactChunk } from "@/lib/presentation";
import { raceDateLabel, raceYear } from "@/lib/race-date";
import { bandDate, bandTone, bibCount } from "@/lib/bib";
import type { RaceTab } from "@/lib/categories";
import { LevelMark } from "./Badge";
import RaceDetails from "./RaceDetails";

const FULL = "全程马拉松";
const HALF = "半程马拉松";

/** 项目行：只办一项说「只办」，两项并列写「设」，还有别的就缀个「等」 */
function eventsLabel(race: Race): string {
  const set = new Set(race.events.map(e => e.trim()).filter(Boolean));
  const others = [...set].filter(e => e !== FULL && e !== HALF);
  const base = set.has(FULL) && set.has(HALF) ? "设全马 · 半马" : set.has(FULL) ? "只办全马" : set.has(HALF) ? "只办半马" : null;
  if (!base) return [...set].join(" · ") || "项目待公布";
  return others.length ? `${base} 等` : base;
}

/** 数值脚注：项目名/文字前缀 + 数字 + 小字单位，段与段之间只用一个点，不列格子 */
function Chunks({ chunks }: { chunks: FactChunk[] }) {
  return (
    <>
      {chunks.map((chunk, i) => (
        <span key={i}>
          {i > 0 && <u>·</u>}
          {chunk.name && `${chunk.name} `}
          {chunk.text && `${chunk.text} `}
          {chunk.num && (
            <>
              <b>{chunk.num}</b>
              {chunk.unit && <em>{chunk.unit}</em>}
            </>
          )}
        </span>
      ))}
    </>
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
  const hasScale = scale.chunks.length > 0;
  const hasFee = fee.chunks.length > 0;
  const bothMissing = !hasScale && !hasFee;
  /** 全马半马都办了、分项费用只填了一档：缺的那档明写待补，免得被当成两档同价 */
  const feeGap = (() => {
    const events = new Set(race.events.map(e => e.trim()));
    if (!events.has(FULL) || !events.has(HALF)) return null;
    const named = fee.chunks.map(c => c.name);
    if (named.includes("全马") && !named.includes("半马")) return "半马 待补";
    if (named.includes("半马") && !named.includes("全马")) return "全马 待补";
    return null;
  })();

  const regCls = !race.regStart && !race.regEnd && status === "pending" ? "na" : status === "open" ? "now" : status === "pending" ? (race.regStart ? "next" : "na") : "done";
  const lotteryCls =
    race.needLottery === false ? "na"
      : status === "drawing" ? "now"
      : race.lotteryDate ? (dayGap(race.lotteryDate, now) <= 0 ? "done" : "next")
      : "na";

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
            {hasScale ? (
              <>
                <span>
                  {scale.combined && "全马 · 半马 合计 "}
                  <Chunks chunks={scale.chunks} />
                </span>
                {scale.combined && <span className="np">未分项</span>}
              </>
            ) : (
              <span>{eventsLabel(race)}</span>
            )}
          </p>
          <div className="chain">
            <div className={`r ${regCls}`}>
              <span className="k">报名</span>
              <span className={status === "open" ? "live" : "past"}>{registrationRow(race, now)}</span>
              {urgent && <span className="urgent">{daysLeft === 0 ? "今天截止" : `${daysLeft} 天后截止`}</span>}
            </div>
            <div className={`r ${lotteryCls}`}>
              <span className="k">抽签</span>
              <span className={race.needLottery === false || !race.lotteryDate ? "miss" : "past"}>{lotteryRow(race)}</span>
            </div>
            <div className={`r ${status === "finished" ? "done" : status === "today" ? "now" : "next"}`}>
              <span className="k">比赛</span>
              <span className="race">{raceDateLabel(race)}</span>
            </div>
          </div>
          {bothMissing ? (
            <div className="fn pale">
              <span>规模与报名费均未公布</span>
            </div>
          ) : hasFee ? (
            <div className="fn">
              <span className="lb">报名费</span>
              <Chunks chunks={fee.chunks} />
              {feeGap && <span className="np">{feeGap}</span>}
            </div>
          ) : (
            <div className="fn pale">
              <span className="lb">报名费</span>
              <span>待公布</span>
            </div>
          )}
          <RaceDetails race={race} now={now} />
        </div>
      </div>
    </article>
  );
}
