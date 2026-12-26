import { describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import RaceDetails from "./RaceDetails";
import type { Race } from "@/types/race";
vi.mock("../../data/pending-reviews.json", () => ({ default: [] }));
const now = new Date("2026-12-14T04:00:00+08:00");
const base: Race = { id: "demo", name: "测试赛事", country: "中国", province: "浙江省", city: "杭州市", raceDate: "2027-03-14", events: ["全程马拉松", "半程马拉松"], category: "gold", regStatus: "open", feeFull: "168元", feeHalf: "139元", updatedAt: "2026-12-13T16:30:00+08:00" };
const render = (race: Race) => renderToStaticMarkup(createElement(RaceDetails, { race, now }));

describe("RaceDetails 链接区", () => {
  it("展示当前官网、域名与同域来源的核验日期", () => {
    const html = render({ ...base, officialSite: "https://www.example.org/site", sources: [
      { url: "https://example.org/a", scope: "general", observedAt: now.toISOString(), verifiedAt: "2026-12-01T08:00:00+08:00" },
      { url: "https://example.org/b", scope: "registration", observedAt: now.toISOString(), verifiedAt: "2026-12-13T09:00:00+08:00" },
    ] });
    expect(html).toContain("<details");
    expect(html).toContain("详情");
    expect(html).toContain("官网 · example.org");
    expect(html).toContain("已核验 2026-12-13");
    expect(html).toContain("<svg");
  });

  it("没有已核验来源时不挂核验标签，也不拿 updatedAt 冒充", () => {
    const html = render({ ...base, officialSite: "https://example.org/site" });
    expect(html).toContain("官网 · example.org");
    expect(html).not.toContain("已核验");
  });

  it("无官网时不渲染官网行也不挂假链接", () => {
    const html = render(base);
    expect(html).not.toContain("官网 ·");
    expect(html).not.toContain("已核验");
  });

  it("历年官网异域逐年版展示，失效项灰显划掉并标已失效", () => {
    const html = render({ ...base, officialSite: "https://example.org/site", historicSites: [
      { year: 2026, url: "https://2026.example.net/" },
      { year: 2025, url: "https://old.example.net/", alive: false },
    ] });
    expect(html).toContain("历年官网");
    expect(html).toContain("2026 版");
    expect(html).toContain("2025 版（已失效）");
    expect(html).toContain('<span class="off">2025 版（已失效）</span>');
    expect(html).not.toContain("历年与官网同站");
  });

  it("历年官网与当前官网同域时合并为一句提示，不重复列年", () => {
    const html = render({ ...base, officialSite: "https://example.org/site", historicSites: [
      { year: 2026, url: "https://www.example.org/2026" },
      { year: 2025, url: "https://example.org/2025" },
    ] });
    expect(html).toContain("历年与官网同站");
    expect(html).not.toContain("2026 版");
  });

  it("当前官网 URL 在折叠里只出现一次，不在来源面板重复", () => {
    const html = render({ ...base, officialSite: "https://example.org/site" });
    expect(html.split("https://example.org/site").length - 1).toBe(1);
  });
});

describe("RaceDetails 事实与来源", () => {
  it("有项目/全程半程费用时拼接成一行，无费用时只留项目，费用备注接末尾", () => {
    expect(render(base)).toContain("项目 / 费用");
    expect(render(base)).toContain("全程马拉松 / 半程马拉松 · 全马 168元 · 半马 139元");
    const noFee = render({ ...base, feeFull: undefined, feeHalf: undefined });
    expect(noFee).toContain("全程马拉松 / 半程马拉松");
    expect(noFee).not.toContain("全马");
    expect(render({ ...base, feeFull: undefined, feeHalf: undefined, feeNote: "公益名额 5000 元" })).toContain("全程马拉松 / 半程马拉松 · 公益名额 5000 元");
  });

  it("报名门槛汇总通道要求，无要求时显示待补", () => {
    const withReq = render({ ...base, registrationChannels: [{ name: "普通报名", kind: "general", status: "open", url: "https://example.org/entry", sourceUrl: "https://example.org/notice", verifiedAt: now.toISOString(), requirements: "全马需完赛证明" }] });
    expect(withReq).toContain("报名门槛");
    expect(withReq).toContain("全马需完赛证明");
    expect(render(base)).toContain("报名门槛");
    expect(render(base)).toContain("待补");
  });

  it("内嵌来源与报名通道，并显示记录更新时间（北京时间）", () => {
    const html = render(base);
    expect(html).toContain("来源与报名通道");
    expect(html).toContain("记录更新 2026-12-13 16:30（北京时间）");
  });

  it("田协 A 类补一行成绩效力说明，其他档位不出现", () => {
    const a = render({ ...base, category: "A" });
    expect(a).toContain("中国田协 A 类");
    expect(a).toContain("A1 类成绩计入田协排名");
    expect(a).toContain("A2 类不计");
    expect(render(base)).not.toContain("A1 类成绩计入田协排名");
    expect(render({ ...base, category: "B" })).not.toContain("A1 类成绩计入田协排名");
  });
});
