// scripts/lib/collect-fee-scale.ts —— 报名费/规模线索采集的纯函数（带单元测试）
// 采集口径（合规红线，改动前先看）：
//   - 只公开 HTTP GET 公开页面，不登录、不带用户 cookie、不调微信私有接口、不绕验证码/登录墙
//   - 串行抓取、条与条之间留秒级间隔；已删除/需验证的页面直接跳过，不重试硬闯
//   - 只抽「事实 + 不超过 80 字的短引用 + 链接」，不做全文转载或镜像
//   - 脚本只产出候选 data/fee-scale-candidates.json；--apply 也只写人工标了 decision: "accept" 的条目
//   - 不调用任何 AI 接口；字段白名单只有 feeFull/feeHalf/feeNote/scaleFull/scaleHalf/scaleNote
import type { Race, RaceSource } from "../../src/types/race";
import { isHttpUrl } from "../../src/lib/evidence";

export const FEE_SCALE_FIELDS = ["feeFull", "feeHalf", "feeNote", "scaleFull", "scaleHalf", "scaleNote"] as const;
export type FeeScaleField = (typeof FEE_SCALE_FIELDS)[number];

export interface FeeScaleCandidate {
  raceId: string;
  raceName?: string;
  url: string;
  field: FeeScaleField;
  value: string;
  quote: string;
  fetchedAt: string;
  status: "pending";
  note?: string;
  decision?: "accept" | "reject";
  decidedAt?: string;
  appliedAt?: string;
}

export interface CollectInput {
  raceId: string;
  raceName?: string;
  url: string;
  note?: string;
}

export interface FetchResult {
  ok: boolean;
  status: number;
  html: string;
}

export interface CollectDeps {
  fetchHtml: (url: string) => Promise<FetchResult>;
  now: () => string;
  sleep?: (ms: number) => Promise<void>;
  delayMs?: number;
}

export interface SkippedItem {
  raceId: string;
  url: string;
  kind: "fetch" | "http" | "deleted" | "no-content" | "empty";
  reason: string;
}

export type PageText = { ok: true; text: string } | { ok: false; reason: "deleted" | "no-content" };

const WECHAT_HOST = "mp.weixin.qq.com";
const WECHAT_DELETED = /该内容已被发布者删除|此内容因违规无法查看|链接已失效/;
const MAX_QUOTE = 80;
const MAX_HITS = 20;
const MAX_VALUE = 200;

function isWechatArticle(url: string): boolean {
  try {
    return new URL(url).hostname === WECHAT_HOST;
  } catch {
    return false;
  }
}

function decodeEntities(text: string): string {
  return text
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex: string) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec: string) => String.fromCodePoint(Number(dec)))
    .replace(/&amp;/g, "&");
}

function htmlToText(fragment: string): string {
  let text = fragment
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<(script|style|noscript)\b[^>]*>[\s\S]*?<\/\1>/gi, "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|li|h[1-6]|tr|section|article|blockquote|pre|table|ul|ol)>/gi, "\n")
    .replace(/<hr\b[^>]*>/gi, "\n")
    .replace(/<[^>]+>/g, "");
  text = decodeEntities(text);
  return text
    .split("\n")
    .map(line => line.replace(/[\u00a0\u3000]/g, " ").replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .join("\n");
}

/** 按 <div> 嵌套深度配对截取 js_content 容器，避免把后面的二维码/推荐区一起卷进来 */
function sliceBalancedDiv(html: string, tagStart: number): string {
  const re = /<\/?div\b[^>]*>/gi;
  re.lastIndex = tagStart;
  let depth = 0;
  let match: RegExpExecArray | null;
  while ((match = re.exec(html))) {
    if (match[0].startsWith("</")) {
      depth -= 1;
      if (depth === 0) return html.slice(tagStart, match.index);
    } else {
      depth += 1;
    }
  }
  return html.slice(tagStart);
}

/** 公众号走 js_content 专用通道，已删除/无正文明确拒绝；普通网页整页去标签 */
export function extractArticleText(url: string, html: string): PageText {
  if (!isWechatArticle(url)) {
    return { ok: true, text: htmlToText(html) };
  }
  if (WECHAT_DELETED.test(html)) return { ok: false, reason: "deleted" };
  const idMatch = /id=["']js_content["']/.exec(html);
  if (!idMatch) return { ok: false, reason: "no-content" };
  const tagStart = html.lastIndexOf("<", idMatch.index);
  if (tagStart < 0) return { ok: false, reason: "no-content" };
  return { ok: true, text: htmlToText(sliceBalancedDiv(html, tagStart)) };
}

export interface CandidateHit {
  field: FeeScaleField;
  value: string;
  quote: string;
}

const MONEY_RE = /(?:(?:USD|EUR|JPY|GBP|RMB|CNY)\s*\d[\d,]*(?:\.\d+)?|[¥￥£€$]\s*\d[\d,]*(?:\.\d+)?|\d[\d,]*(?:\.\d+)?\s*(?:元|人民币|美元|欧元|日元|円|USD|EUR|JPY|GBP|RMB|CNY))/gi;
const PEOPLE_RE = /\d[\d,]*(?:\.\d+)?\s*万?\+?\s*(?:人|名(?!额))/g;
const FEE_CONTEXT = /报名|参赛|费用|全程|半程|全马|半马|选手|跑者/;
const SCALE_CONTEXT = /规模|名额|人数|选手|跑者/;
const PRIZE_CONTEXT = /奖金|奖励|冠军|名次奖|破纪录/;
const FULL_PROJECT = /全程|全马/;
const HALF_PROJECT = /半程|半马/;

const normalizeMatch = (raw: string) => raw.replace(/\s+/g, " ").trim();

function quoteAround(sentence: string, index: number, length: number): string {
  if (sentence.length <= MAX_QUOTE) return sentence;
  const center = index + Math.floor(length / 2);
  let start = Math.max(0, center - Math.floor(MAX_QUOTE / 2));
  start = Math.min(start, sentence.length - MAX_QUOTE);
  return sentence.slice(start, start + MAX_QUOTE).trim();
}

/**
 * 从正文抽报名费/规模候选：按行、句（保留句末标点）、子句（同时提到全程与半程时）逐层拆，
 * 只认带上下文关键词的金额/人数，带奖金字样的句子整句跳过；引用围绕命中截到 80 字以内。
 */
export function extractCandidates(text: string): CandidateHit[] {
  const hits: CandidateHit[] = [];
  const seen = new Set<string>();
  const push = (field: FeeScaleField, value: string, quote: string) => {
    const key = `${field}|${value}`;
    if (!value || seen.has(key) || hits.length >= MAX_HITS) return;
    seen.add(key);
    hits.push({ field, value, quote });
  };

  for (const line of text.split(/\n+/)) {
    const trimmedLine = line.trim();
    if (!trimmedLine) continue;
    const sentences = trimmedLine.match(/[^。！？!?；;]+[。！？!?；;]?/g) ?? [trimmedLine];
    for (const rawSentence of sentences) {
      const sentence = rawSentence.replace(/\s+/g, " ").trim();
      if (sentence.length < 4 || PRIZE_CONTEXT.test(sentence)) continue;
      const money = [...sentence.matchAll(MONEY_RE)];
      const people = [...sentence.matchAll(PEOPLE_RE)];
      const wantFee = money.length > 0 && FEE_CONTEXT.test(sentence);
      const wantScale = people.length > 0 && SCALE_CONTEXT.test(sentence);
      if (!wantFee && !wantScale) continue;
      const bothProjects = FULL_PROJECT.test(sentence) && HALF_PROJECT.test(sentence);
      const clauses = bothProjects ? sentence.split(/[，、]|,(?!\d{3})/).map(part => part.trim()).filter(Boolean) : [sentence];

      for (const clause of clauses) {
        if (bothProjects && !FULL_PROJECT.test(clause) && !HALF_PROJECT.test(clause)) continue;
        const clauseOffset = bothProjects ? Math.max(0, sentence.indexOf(clause)) : 0;
        const clauseMoney = bothProjects ? [...clause.matchAll(MONEY_RE)] : money;
        const clausePeople = bothProjects ? [...clause.matchAll(PEOPLE_RE)] : people;
        const isHalf = HALF_PROJECT.test(clause);
        if (wantFee) {
          for (const m of clauseMoney) {
            const value = normalizeMatch(m[0]);
            const field: FeeScaleField = isHalf ? "feeHalf" : FULL_PROJECT.test(clause) ? "feeFull" : "feeNote";
            push(field, value, quoteAround(sentence, clauseOffset + (m.index ?? 0), value.length));
          }
        }
        if (wantScale) {
          for (const m of clausePeople) {
            const value = normalizeMatch(m[0]);
            const field: FeeScaleField = isHalf ? "scaleHalf" : FULL_PROJECT.test(clause) ? "scaleFull" : "scaleNote";
            push(field, value, quoteAround(sentence, clauseOffset + (m.index ?? 0), value.length));
          }
        }
      }
    }
  }
  return hits;
}

/** 串行抓取每一条输入；同一 raceId+url+field+value 的候选保留上次的人工 decision */
export async function collectCandidates(
  inputs: CollectInput[],
  deps: CollectDeps,
  existing: FeeScaleCandidate[] = [],
): Promise<{ candidates: FeeScaleCandidate[]; skipped: SkippedItem[] }> {
  const delayMs = deps.delayMs ?? 0;
  const candidates: FeeScaleCandidate[] = [];
  const skipped: SkippedItem[] = [];

  for (let i = 0; i < inputs.length; i++) {
    const item = inputs[i];
    if (i > 0 && delayMs > 0) await deps.sleep?.(delayMs);
    if (!isHttpUrl(item.url)) {
      skipped.push({ raceId: item.raceId, url: item.url, kind: "fetch", reason: "URL 非法" });
      continue;
    }
    let res: FetchResult;
    try {
      res = await deps.fetchHtml(item.url);
    } catch (err) {
      skipped.push({ raceId: item.raceId, url: item.url, kind: "fetch", reason: err instanceof Error ? err.message : String(err) });
      continue;
    }
    if (!res.ok) {
      skipped.push({ raceId: item.raceId, url: item.url, kind: "http", reason: `http ${res.status}` });
      continue;
    }
    const page = extractArticleText(item.url, res.html);
    if (!page.ok) {
      skipped.push({ raceId: item.raceId, url: item.url, kind: page.reason, reason: page.reason });
      continue;
    }
    if (page.text.trim().length < 10) {
      skipped.push({ raceId: item.raceId, url: item.url, kind: "empty", reason: "正文过短" });
      continue;
    }
    for (const hit of extractCandidates(page.text)) {
      const candidate: FeeScaleCandidate = {
        raceId: item.raceId,
        ...(item.raceName ? { raceName: item.raceName } : {}),
        url: item.url,
        field: hit.field,
        value: hit.value,
        quote: hit.quote,
        fetchedAt: deps.now(),
        status: "pending",
        ...(item.note ? { note: item.note } : {}),
      };
      const prev = existing.find(c =>
        c.raceId === item.raceId && c.url === item.url && c.field === hit.field && c.value === hit.value);
      if (prev?.decision) {
        candidate.decision = prev.decision;
        if (prev.decidedAt) candidate.decidedAt = prev.decidedAt;
        if (prev.appliedAt) candidate.appliedAt = prev.appliedAt;
      }
      candidates.push(candidate);
    }
  }
  return { candidates, skipped };
}

/** 全部输入都抓取失败（网络不通/HTTP 错）才算整轮不可达——删除页、正文过短属于抓取成功但没有料 */
export function allUnreachable(inputs: CollectInput[], skipped: SkippedItem[]): boolean {
  if (!inputs.length) return false;
  return skipped.filter(s => s.kind === "fetch" || s.kind === "http").length === inputs.length;
}

const isTimestamp = (value: unknown): value is string =>
  typeof value === "string" && /^\d{4}-\d{2}-\d{2}T/.test(value) && Number.isFinite(Date.parse(value));

export interface AppliedItem {
  raceId: string;
  field: FeeScaleField;
  value: string;
}

/**
 * 只把人工标了 decision: "accept" 的候选写进 races；校验失败整批拒绝（不半途写入）。
 * 写入时补 registration 来源（同 URL 不重复记）并刷新 updatedAt；不碰 regStatus。
 */
export function applyDecisions(
  races: Race[],
  candidates: FeeScaleCandidate[],
  now: string,
): { races: Race[]; applied: AppliedItem[] } {
  const accepted = candidates.filter(c => c.decision === "accept");
  if (!accepted.length) return { races, applied: [] };

  const next = races.slice();
  const index = new Map(next.map((race, i) => [race.id, i]));
  const applied: AppliedItem[] = [];

  for (const c of accepted) {
    if (!(FEE_SCALE_FIELDS as readonly string[]).includes(c.field)) {
      throw new Error(`候选字段不在白名单：${String(c.field)}`);
    }
    if (typeof c.value !== "string" || !c.value.trim()) {
      throw new Error(`候选值为空：${c.raceId} ${c.field}`);
    }
    const value = c.value.trim();
    if (/[\r\n]/.test(value)) throw new Error(`候选值不能含换行：${c.raceId} ${c.field}`);
    if (value.length > MAX_VALUE) throw new Error(`候选值过长（>${MAX_VALUE}）：${c.raceId} ${c.field}`);
    if (!isHttpUrl(c.url)) throw new Error(`候选来源 URL 非法：${c.url}`);
    const i = index.get(c.raceId);
    if (i === undefined) throw new Error(`找不到赛事：${c.raceId}`);

    const race = next[i];
    const sources = race.sources ?? [];
    const observedAt = isTimestamp(c.fetchedAt) ? c.fetchedAt : now;
    const sourcesNext: RaceSource[] = sources.some(s => s.url === c.url)
      ? sources
      : [...sources, { url: c.url, scope: "registration", observedAt, verifiedAt: now }];
    next[i] = { ...race, [c.field]: value, updatedAt: now, sources: sourcesNext } as Race;
    applied.push({ raceId: c.raceId, field: c.field, value });
  }
  return { races: next, applied };
}
