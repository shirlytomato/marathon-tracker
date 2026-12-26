import type { Race } from "@/types/race";
import { daysLeftUntil, deriveStatus, withGeneralRegistration } from "./status";

export const TBD = "待补";
/** 待拍板 Q3：规模/费用缺值显示「待补」（true）或整项隐藏（false） */
export const SHOW_MISSING_FACTS = true;
/** 待拍板 Q2：详情折叠里的「项目 / 费用」分项行（true 保留，false 整行隐藏） */
export const SHOW_DETAIL_FACTS = true;

export function locationLine(race: Race): string {
  const parts = race.country === "中国" ? [race.province, race.city] : [race.country, race.city];
  return parts.filter(Boolean).join(" · ") || race.country;
}

const shortDate = (date: string) => date.slice(5);

export function rangeText(start?: string, end?: string): string | null {
  if (start && end) return start.slice(0, 4) === end.slice(0, 4) ? `${shortDate(start)} – ${shortDate(end)}` : `${start} – ${end}`;
  if (start) return `开报 ${shortDate(start)}`;
  if (end) return `截止 ${shortDate(end)}`;
  return null;
}

export function registrationRow(raceInput: Race, now: Date): string {
  const race = withGeneralRegistration(raceInput);
  const status = deriveStatus(race, now);
  const range = rangeText(race.regStart, race.regEnd);
  if (status === "open") {
    if (race.regEnd) {
      const days = daysLeftUntil(race.regEnd, now);
      const remain = days === 0 ? "今天截止" : `剩 ${days} 天`;
      return range ? `${range} · ${remain}` : `截止 ${shortDate(race.regEnd)} · ${remain}`;
    }
    if (race.regStart) return `开报 ${shortDate(race.regStart)} · 报名中`;
    return "报名中";
  }
  if (status === "pending") return range ?? "待官方公告";
  return range ? `${range} 已截止` : "已截止";
}

export function lotteryRow(race: Race): string {
  if (race.lotteryDate) return shortDate(race.lotteryDate);
  if (race.needLottery === false) return "无需抽签";
  return "待官方公告";
}

function fact(value?: string): string | null {
  const trimmed = value?.trim();
  if (trimmed) return trimmed;
  return SHOW_MISSING_FACTS ? TBD : null;
}

const FULL_EVENT = "全程马拉松";
const HALF_EVENT = "半程马拉松";

interface FactPart {
  label: string;
  value?: string;
}

/** 按赛事实际开办的项目决定显示全马/半马哪几档 */
function eventParts(race: Race, full?: string, half?: string): FactPart[] {
  const events = new Set(race.events.map(event => event.trim()));
  const parts: FactPart[] = [];
  if (events.has(FULL_EVENT)) parts.push({ label: "全马", value: full });
  if (events.has(HALF_EVENT)) parts.push({ label: "半马", value: half });
  return parts;
}

/** 有任一分项就按分项显示，缺的那项走「待补」；一项都没填则返回 null 交给备注回落 */
function partsLine(parts: FactPart[]): string | null {
  if (!parts.some(part => part.value?.trim())) return null;
  const lines = parts
    .map(part => {
      const value = fact(part.value);
      return value ? `${part.label} ${value}` : null;
    })
    .filter((line): line is string => !!line);
  return lines.length ? lines.join(" · ") : null;
}

export function formatScale(race: Race): string | null {
  return partsLine(eventParts(race, race.scaleFull, race.scaleHalf)) ?? fact(race.scaleNote);
}

export function formatFee(race: Race): string | null {
  return partsLine(eventParts(race, race.feeFull, race.feeHalf)) ?? fact(race.feeNote);
}

/** 卡面脚注的一段：文字前缀（国内/外籍）+ 数字 + 小字单位（元/人） */
export interface FactChunk {
  name?: string;
  text?: string;
  num?: string;
  unit?: string;
}

export interface FactBits {
  chunks: FactChunk[];
  /** 同时办了全马和半马，但官方只给了一个合计数 */
  combined: boolean;
}

const NUMBER_RE = /\d[\d,]*(?:\.\d+)?/;
/** 货币写法归一：库里 €155 / 82.10 € / 150 USD / 180元/人 五种都有 */
const CURRENCY: { re: RegExp; unit: string }[] = [
  { re: /(€|eur|欧元)/i, unit: "欧元" },
  { re: /(£|gbp|英镑)/i, unit: "英镑" },
  { re: /(\$|usd|dollar|美金|美元)/i, unit: "美元" },
  { re: /(¥|￥|cny|rmb|人民币)/i, unit: "元" },
  { re: /日元|jpy|円/i, unit: "日元" },
];
const NUM_NOISE = /[/／]人|每人|规模|总|约|共|合计|人/g;

const trimNum = (value: string) => String(Number(value.replace(/,/g, "")));

/** 规模：万以下的原样，万以上的折成「3.5 万」，别把五位数摆进卡面 */
function scaleNumUnit(raw: string): { num: string; unit: string } | null {
  const m = raw.match(NUMBER_RE);
  if (!m) return null;
  const value = Number(m[0].replace(/,/g, ""));
  if (/万/.test(raw)) return { num: `${m[0].replace(/,/g, "")} 万`, unit: "人" };
  if (value >= 10000) {
    const wan = value / 10000;
    return { num: `${Number(wan.toFixed(2))} 万`, unit: "人" };
  }
  return { num: trimNum(m[0]), unit: "人" };
}

function moneyUnit(raw: string, fallback: string): string {
  const hit = CURRENCY.find(c => c.re.test(raw));
  if (hit) return hit.unit;
  if (/元|块/.test(raw)) return "元";
  return fallback;
}

/** 一段费用文字 → 文字前缀 + 数字 + 单位 */
function moneyChunk(raw: string, fallback: string): FactChunk | null {
  const cleaned = raw.replace(/[/／]人|每人/g, "").trim();
  if (!cleaned) return null;
  const m = cleaned.match(NUMBER_RE);
  if (!m || m.index === undefined) return { text: cleaned.replace(NUM_NOISE, "").trim() || undefined } as FactChunk;
  const lead = cleaned.slice(0, m.index);
  const tail = cleaned.slice(m.index + m[0].length);
  const unit = moneyUnit(cleaned, fallback);
  const text = (lead + tail).replace(NUM_NOISE, "").replace(/[€$£¥￥]|usd|eur|gbp|cny|rmb|jpy|美元|欧元|英镑|日元|美金|円|元|块/gi, "").trim();
  return { text: text || undefined, num: m[0].replace(/,/g, ""), unit };
}

/**
 * 卡面脚注取数：有全马/半马分项就分项列，只有备注就按备注拆段。
 * 拆不出数字的备注整段当文字，不为了排版编一个数出来。
 */
export function factBits(race: Race, kind: "scale" | "fee"): FactBits {
  const full = kind === "scale" ? race.scaleFull : race.feeFull;
  const half = kind === "scale" ? race.scaleHalf : race.feeHalf;
  const note = kind === "scale" ? race.scaleNote : race.feeNote;
  const both = new Set(race.events.map(e => e.trim()));
  const fallback = kind === "fee" && race.country === "中国" ? "元" : "";
  const one = (raw: string) => (kind === "scale" ? scaleNumUnit(raw) : moneyChunk(raw, fallback));

  const parts: { name: string; value?: string }[] = [];
  if (both.has(FULL_EVENT)) parts.push({ name: "全马", value: full });
  if (both.has(HALF_EVENT)) parts.push({ name: "半马", value: half });
  const chunks: FactChunk[] = [];
  for (const part of parts) {
    const bit = part.value?.trim() ? one(part.value.trim()) : null;
    if (bit) chunks.push({ ...bit, name: part.name });
  }
  if (chunks.length) return { chunks, combined: false };

  const trimmed = note?.trim();
  if (!trimmed) return { chunks: [], combined: false };
  // 先抹掉千分位逗号，免得「40,000」被下面的逗号分段切开
  const bits = trimmed
    .replace(/(\d),(?=\d{3})/g, "$1")
    .split(/[，,、；;／|·]+/)
    .map((seg): FactChunk | null => one(seg.trim()))
    .filter((bit): bit is FactChunk => !!bit && (!!bit.num || !!bit.text));
  const named = bits.length === 1 && bits[0].num && parts.length === 1 ? [{ ...bits[0], name: parts[0].name }] : bits;
  return { chunks: named, combined: parts.length > 1 };
}

export interface HistoricSiteView {
  year: number;
  url: string;
  alive: boolean;
  sameSite: boolean;
  label: string;
}

export function historicSitesView(race: Race): { allSameSite: boolean; sites: HistoricSiteView[] } {
  const currentHost = hostOf(race.officialSite);
  const sites = [...(race.historicSites ?? [])]
    .sort((a, b) => b.year - a.year)
    .map(site => {
      const alive = site.alive !== false;
      const sameSite = !!currentHost && hostOf(site.url) === currentHost;
      return { year: site.year, url: site.url, alive, sameSite, label: `${site.year} 版${alive ? "" : "（已失效）"}` };
    });
  return { allSameSite: sites.length > 0 && sites.every(site => site.sameSite), sites };
}

function hostOf(url?: string): string | null {
  if (!url) return null;
  try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return null; }
}

/** 官网的核验日期：只认同域来源的 verifiedAt，没有就不挂标签，不拿 updatedAt 冒充 */
export function officialSiteVerifiedDate(race: Race): string | null {
  const currentHost = hostOf(race.officialSite);
  if (!currentHost) return null;
  const dates = (race.sources ?? [])
    .filter(source => source.verifiedAt && hostOf(source.url) === currentHost)
    .map(source => source.verifiedAt!.slice(0, 10))
    .sort();
  return dates.at(-1) ?? null;
}

export function requirementsText(race: Race): string {
  const parts = [...new Set((race.registrationChannels ?? [])
    .map(channel => channel.requirements?.trim())
    .filter((value): value is string => !!value))];
  return parts.length ? parts.join("；") : TBD;
}

export function eventFeeLine(race: Race): string | null {
  if (!SHOW_DETAIL_FACTS) return null;
  const events = race.events.map(event => event.trim()).filter(Boolean).join(" / ");
  const fees = eventParts(race, race.feeFull, race.feeHalf)
    .map(part => (part.value?.trim() ? `${part.label} ${part.value.trim()}` : null))
    .filter((line): line is string => !!line);
  return [events, ...fees, race.feeNote?.trim()].filter(Boolean).join(" · ") || null;
}
