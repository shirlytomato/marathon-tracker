import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { LevelBadge, StatusBadge } from "./Badge";
import { STATUS_LABEL } from "@/lib/status";

describe("StatusBadge", () => {
  it("六档状态统一用新文案，不再出现旧叫法", () => {
    for (const [status, label] of Object.entries(STATUS_LABEL)) {
      const html = renderToStaticMarkup(createElement(StatusBadge, { status: status as keyof typeof STATUS_LABEL }));
      expect(html).toContain(`>${label}<`);
    }
    const all = Object.keys(STATUS_LABEL).map(status => renderToStaticMarkup(createElement(StatusBadge, { status: status as keyof typeof STATUS_LABEL }))).join("");
    for (const old of ["待开放", "已截止", "已结束"]) expect(all).not.toContain(old);
  });

  it("主题色区分：报名中绿、抽签中琥珀、今日开跑橙、已完赛淡灰", () => {
    const cls = (status: keyof typeof STATUS_LABEL) => renderToStaticMarkup(createElement(StatusBadge, { status }));
    expect(cls("open")).toContain("emerald");
    expect(cls("drawing")).toContain("amber");
    expect(cls("today")).toContain("orange");
    expect(cls("pending")).toContain("violet");
    expect(cls("closed")).toContain("slate");
    expect(cls("finished")).toContain("slate");
  });
});

describe("LevelBadge", () => {
  it("国内六档按最高头衔打一枚、无胶囊外框", () => {
    const expected = { platinum: "白金标", gold: "金标", elite: "精英标", label: "普通标牌", A: "A 类", B: "B 类" } as const;
    for (const [category, label] of Object.entries(expected)) {
      const html = renderToStaticMarkup(createElement(LevelBadge, { category: category as keyof typeof expected, tab: "domestic" }));
      expect(html).toContain(label);
      expect(html).not.toContain("rounded");
    }
  });

  it("徽章带认证方前缀，机构与档位分两段", () => {
    const gold = renderToStaticMarkup(createElement(LevelBadge, { category: "gold", tab: "domestic" }));
    expect(gold).toContain("世界田联");
    expect(gold).toContain("金标");
    const a = renderToStaticMarkup(createElement(LevelBadge, { category: "A", tab: "domestic" }));
    expect(a).toContain("中国田协");
    expect(a).toContain("A 类");
    expect(a).not.toContain("世界田联");
  });

  it("海外只认世界马拉松大满贯与白金标，其他档位不硬凑", () => {
    const major = renderToStaticMarkup(createElement(LevelBadge, { category: "major", tab: "international" }));
    expect(major).toContain("大满贯");
    expect(major).toContain("世界马拉松");
    expect(major).not.toContain("九星");
    const platinum = renderToStaticMarkup(createElement(LevelBadge, { category: "platinum", tab: "international" }));
    expect(platinum).toContain("白金标");
    expect(platinum).toContain("世界田联");
    for (const category of ["gold", "elite", "label", "A", "B", "unknown", "major"] as const) {
      if (category === "major") {
        expect(renderToStaticMarkup(createElement(LevelBadge, { category, tab: "domestic" }))).toBe("");
        continue;
      }
      expect(renderToStaticMarkup(createElement(LevelBadge, { category, tab: "international" }))).toBe("");
    }
  });

  it("unknown 与跨 tab 头衔不打徽章，A/B 纯文字灰显无图标", () => {
    expect(renderToStaticMarkup(createElement(LevelBadge, { category: "unknown", tab: "domestic" }))).toBe("");
    expect(renderToStaticMarkup(createElement(LevelBadge, { category: "unknown", tab: "international" }))).toBe("");
    for (const category of ["A", "B"] as const) {
      const html = renderToStaticMarkup(createElement(LevelBadge, { category, tab: "domestic" }));
      expect(html).toContain("text-slate-400");
      expect(html).not.toContain("<svg");
      expect(html).not.toContain("<img");
    }
  });
});
