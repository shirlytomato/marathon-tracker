import { describe, it, expect } from "vitest";
import type { Race } from "../../src/types/race";
import {
  extractArticleText,
  extractCandidates,
  collectCandidates,
  applyDecisions,
  allUnreachable,
  FEE_SCALE_FIELDS,
  type FeeScaleCandidate,
  type CollectInput,
} from "./collect-fee-scale";

const now = "2026-12-26T08:00:00.000Z";
const raceBase = {
  country: "中国",
  regStatus: "pending" as const,
  events: ["全程马拉松"],
  category: "A" as const,
  updatedAt: "2026-12-26T00:00:00.000Z",
};
const races: Race[] = [
  { ...raceBase, id: "wuxi", name: "无锡马拉松" },
  { ...raceBase, id: "other", name: "另一场" },
];

describe("extractArticleText：公众号与普通网页正文抽取", () => {
  it("已删除的公众号文章必须跳过而不是当正文", () => {
    const html = `<html><body><div class="weui-msg"><p>该内容已被发布者删除</p></div></body></html>`;
    expect(extractArticleText("https://mp.weixin.qq.com/s/abc", html)).toEqual({ ok: false, reason: "deleted" });
  });

  it("公众号页没有 js_content 时不能拿导航壳子凑数", () => {
    const html = `<html><body><div class="weui-msg">环境异常，完成验证后即可继续访问</div></body></html>`;
    expect(extractArticleText("https://mp.weixin.qq.com/s/abc", html)).toEqual({ ok: false, reason: "no-content" });
  });

  it("从 js_content 里按 div 嵌套配对抽正文，丢掉脚本", () => {
    const html = `<html><body><h1>标题</h1><div class="rich_media_content" id="js_content" style="visibility: hidden;">
      <p>2027 无锡马拉松报名费：全程马拉松 200 元/人。</p><div><p>半程 150 元。</p></div>
    </div><div id="js_pc_qr_code">二维码区</div><script>var x = 1;</script></body></html>`;
    const page = extractArticleText("https://mp.weixin.qq.com/s/abc", html);
    expect(page.ok).toBe(true);
    if (!page.ok) return;
    expect(page.text).toContain("2027 无锡马拉松报名费：全程马拉松 200 元/人。");
    expect(page.text).toContain("半程 150 元。");
    expect(page.text).not.toContain("二维码区");
    expect(page.text).not.toContain("var x");
  });

  it("普通网页去标签、解实体、保留块级换行", () => {
    const html = `<html><head><style>.a{color:red}</style></head><body><p>报名费&nbsp;200&nbsp;元&amp;保险</p><div>规模 35,000 人<br/>另见 &lt;公告&gt;</div><script>track()</script></body></html>`;
    const page = extractArticleText("https://example.org/news", html);
    expect(page.ok).toBe(true);
    if (!page.ok) return;
    expect(page.text.split("\n")).toEqual(["报名费 200 元&保险", "规模 35,000 人", "另见 <公告>"]);
  });
});

describe("extractCandidates：从正文提取费用与规模候选", () => {
  it("全程/半程分列到对应字段，只有总规模时落备注", () => {
    const text = [
      "2027 无锡马拉松报名费：全程马拉松 200 元/人，半程马拉松 200 元/人。",
      "赛事总规模 36,000 人。",
      "全程马拉松项目规模 27,000 人，半程马拉松项目规模 9,000 人。",
    ].join("\n");
    const hits = extractCandidates(text);
    expect(hits).toEqual([
      expect.objectContaining({ field: "feeFull", value: "200 元" }),
      expect.objectContaining({ field: "feeHalf", value: "200 元" }),
      expect.objectContaining({ field: "scaleNote", value: "36,000 人" }),
      expect.objectContaining({ field: "scaleFull", value: "27,000 人" }),
      expect.objectContaining({ field: "scaleHalf", value: "9,000 人" }),
    ]);
    for (const hit of hits) {
      expect(hit.quote.length).toBeLessThanOrEqual(80);
      expect(hit.quote).toContain(hit.value.replace(/\s+/g, " "));
    }
  });

  it("外币金额与万单位人数不写单位也能抽出，重复句去重", () => {
    const text = "海外选手报名费 USD 150。\n规模约 3 万人。\n海外选手报名费 USD 150。";
    const hits = extractCandidates(text);
    expect(hits).toEqual([
      expect.objectContaining({ field: "feeNote", value: "USD 150" }),
      expect.objectContaining({ field: "scaleNote", value: "3 万人" }),
    ]);
  });

  it("没有报名/规模上下文的数字不当候选，奖金也不抽", () => {
    const text = "比赛于 7:30 鸣枪，气温 12 度。\n欢迎报名参加 2027 年赛事。\n冠军奖金 50,000 元。";
    expect(extractCandidates(text)).toEqual([]);
  });

  it("长段落里的引用围绕命中截断，仍包含抽出的值", () => {
    const padding = "本次赛事由组委会联合多家单位共同举办，欢迎广大跑步爱好者积极参与，";
    const text = `${padding}${padding}全程马拉松项目报名费 200 元。${padding}`;
    const hits = extractCandidates(text);
    expect(hits).toHaveLength(1);
    expect(hits[0].value).toBe("200 元");
    expect(hits[0].quote.length).toBeLessThanOrEqual(80);
    expect(hits[0].quote).toContain("200");
  });
});

describe("collectCandidates：串行低频率抓取并保留人工决策", () => {
  const input: CollectInput[] = [
    { raceId: "wuxi", raceName: "无锡马拉松", url: "https://example.org/a" },
    { raceId: "other", raceName: "另一场", url: "https://mp.weixin.qq.com/s/dead" },
    { raceId: "other", raceName: "另一场", url: "https://example.org/down" },
  ];

  it("逐条抓取、间隔休眠，删除页与抓取失败分别记录跳过原因", async () => {
    const calls: string[] = [];
    const sleeps: number[] = [];
    const result = await collectCandidates(
      input,
      {
        delayMs: 3000,
        now: () => now,
        sleep: async ms => {
          sleeps.push(ms);
        },
        fetchHtml: async url => {
          calls.push(url);
          if (url === "https://mp.weixin.qq.com/s/dead")
            return { ok: true, status: 200, html: `<div class="weui-msg">该内容已被发布者删除</div>` };
          if (url === "https://example.org/down") throw new Error("fetch failed");
          return { ok: true, status: 200, html: `<p>全程马拉松报名费 200 元。</p>` };
        },
      },
    );
    expect(calls).toEqual([
      "https://example.org/a",
      "https://mp.weixin.qq.com/s/dead",
      "https://example.org/down",
    ]);
    expect(sleeps).toEqual([3000, 3000]);
    expect(result.candidates).toEqual([
      expect.objectContaining({
        raceId: "wuxi",
        raceName: "无锡马拉松",
        url: "https://example.org/a",
        field: "feeFull",
        value: "200 元",
        quote: "全程马拉松报名费 200 元。",
        fetchedAt: now,
        status: "pending",
      }),
    ]);
    expect(result.skipped).toEqual([
      expect.objectContaining({ raceId: "other", url: "https://mp.weixin.qq.com/s/dead", kind: "deleted" }),
      expect.objectContaining({ raceId: "other", url: "https://example.org/down", kind: "fetch" }),
    ]);
  });

  it("重跑预览时同一候选保留人工 accept 决策，新候选一律 pending", async () => {
    const existing: FeeScaleCandidate[] = [
      {
        raceId: "wuxi",
        url: "https://example.org/a",
        field: "feeFull",
        value: "200 元",
        quote: "旧引用",
        fetchedAt: "2026-12-25T00:00:00.000Z",
        status: "pending",
        decision: "accept",
        decidedAt: "2026-12-25T09:00:00.000Z",
        appliedAt: "2026-12-25T10:00:00.000Z",
      },
    ];
    const result = await collectCandidates(
      [input[0]],
      {
        delayMs: 3000,
        now: () => now,
        sleep: async () => {},
        fetchHtml: async () => ({
          ok: true,
          status: 200,
          html: `<p>全程马拉松报名费 200 元。</p><p>规模 30,000 人。</p>`,
        }),
      },
      existing,
    );
    const fee = result.candidates.find(c => c.field === "feeFull");
    const scale = result.candidates.find(c => c.field === "scaleNote");
    expect(fee?.decision).toBe("accept");
    expect(fee?.decidedAt).toBe("2026-12-25T09:00:00.000Z");
    expect(fee?.appliedAt).toBe("2026-12-25T10:00:00.000Z");
    expect(scale?.status).toBe("pending");
    expect(scale?.decision).toBeUndefined();
  });

  it("全部输入都不可达才算整轮失败；有页面正常返回（含删除页）则不算", () => {
    const inputs: CollectInput[] = [
      { raceId: "a", url: "https://example.org/1" },
      { raceId: "b", url: "https://example.org/2" },
    ];
    expect(
      allUnreachable(inputs, [
        { raceId: "a", url: "https://example.org/1", kind: "fetch", reason: "ETIMEDOUT" },
        { raceId: "b", url: "https://example.org/2", kind: "http", reason: "http 503" },
      ]),
    ).toBe(true);
    expect(
      allUnreachable(inputs, [
        { raceId: "a", url: "https://example.org/1", kind: "deleted", reason: "deleted" },
        { raceId: "b", url: "https://example.org/2", kind: "http", reason: "http 503" },
      ]),
    ).toBe(false);
    expect(allUnreachable([], [])).toBe(false);
  });
});

describe("applyDecisions：只有人工 accept 的候选才写入 races", () => {
  const candidate = (patch: Partial<FeeScaleCandidate>): FeeScaleCandidate => ({
    raceId: "wuxi",
    url: "https://example.org/a",
    field: "feeFull",
    value: "200 元",
    quote: "全程马拉松报名费 200 元。",
    fetchedAt: "2026-12-26T07:00:00.000Z",
    status: "pending",
    ...patch,
  });

  it("pending 与 reject 一律不落库", () => {
    const result = applyDecisions(
      races,
      [candidate({}), candidate({ field: "feeHalf", value: "150 元", decision: "reject" })],
      now,
    );
    expect(result.applied).toEqual([]);
    expect(result.races).toBe(races);
  });

  it("accept 写入字段、updatedAt 与 registration 来源，重复采纳不重复记来源", () => {
    const first = applyDecisions(
      races,
      [candidate({ decision: "accept" }), candidate({ field: "scaleFull", value: "27,000 人", decision: "accept" })],
      now,
    );
    expect(first.applied).toHaveLength(2);
    const wuxi = first.races.find(r => r.id === "wuxi")!;
    expect(wuxi.feeFull).toBe("200 元");
    expect(wuxi.scaleFull).toBe("27,000 人");
    expect(wuxi.updatedAt).toBe(now);
    expect(wuxi.sources).toEqual([
      {
        url: "https://example.org/a",
        scope: "registration",
        observedAt: "2026-12-26T07:00:00.000Z",
        verifiedAt: now,
      },
    ]);
    expect(first.races.find(r => r.id === "other")).toEqual(races[1]);
    expect(races[0].feeFull).toBeUndefined();

    const second = applyDecisions(first.races, [candidate({ decision: "accept" })], "2026-12-27T00:00:00.000Z");
    expect(second.races.find(r => r.id === "wuxi")!.sources).toHaveLength(1);
  });

  it("白名单外字段、未知赛事、空值、非 http 链接一律拒绝", () => {
    const bad = (patch: Partial<FeeScaleCandidate>) =>
      () => applyDecisions(races, [candidate({ decision: "accept", ...patch })], now);
    expect(bad({ field: "officialSite" as never })).toThrow("字段");
    expect(bad({ raceId: "nope" })).toThrow("赛事");
    expect(bad({ value: "  " })).toThrow("为空");
    expect(bad({ value: "200 元\n另收 10 元" })).toThrow("换行");
    expect(bad({ url: "ftp://example.org/a" })).toThrow("URL");
    expect(FEE_SCALE_FIELDS).toEqual(["feeFull", "feeHalf", "feeNote", "scaleFull", "scaleHalf", "scaleNote"]);
  });
});
