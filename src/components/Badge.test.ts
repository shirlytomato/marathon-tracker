import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { LevelMark } from "./Badge";
import { STATUS_LABEL } from "@/lib/status";

const mark = (props: { category: string; tab: "domestic" | "international"; year?: string }) =>
  renderToStaticMarkup(createElement(LevelMark, props as never));

describe("LevelMark 卡名后的认证标记", () => {
  it("世界田联四档挂官方织标图，标记只写档位不重复机构", () => {
    const expected = { platinum: "白金标", gold: "金标", elite: "精英标", label: "普通标牌" } as const;
    for (const [category, label] of Object.entries(expected)) {
      const html = mark({ category, tab: "domestic", year: "2027" });
      expect(html).toContain(`<img class="wa" src="/badges/${category}.png"`);
      expect(html).toContain(`>${label}<`);
      expect(html).not.toContain("rounded");
    }
  });

  it("title 带机构、英文档名与赛季年份，任何一枚都能追溯到公告", () => {
    expect(mark({ category: "gold", tab: "domestic", year: "2026" })).toContain('title="世界田联 · 金标 · GOLD · 2026"');
    const noYear = mark({ category: "gold", tab: "domestic" });
    expect(noYear).toContain('title="世界田联 · 金标 · GOLD"');
    expect(noYear).not.toContain("· ·");
  });

  it("中国田协 A/B 类没有官方图标，纯文字写全机构与档位", () => {
    for (const [category, text] of [["A", "中国田协 A 类"], ["B", "中国田协 B 类"]] as const) {
      const html = mark({ category, tab: "domestic", year: "2027" });
      expect(html).toContain(`>${text}<`);
      expect(html).not.toContain("<img");
      expect(html).not.toContain("<svg");
    }
    expect(mark({ category: "A", tab: "domestic" })).not.toContain("世界田联");
  });

  it("海外只认大满贯与白金标：大满贯纯文字，白金标同国内一样挂官方织标图", () => {
    const major = mark({ category: "major", tab: "international", year: "2027" });
    expect(major).toContain(">大满贯<");
    expect(major).toContain("世界马拉松");
    expect(major).not.toContain("九星");
    expect(major).not.toContain("<img");
    const platinum = mark({ category: "platinum", tab: "international", year: "2027" });
    expect(platinum).toContain('<img class="wa" src="/badges/platinum.png"');
    expect(platinum).toContain(">白金标<");
    expect(mark({ category: "major", tab: "domestic" })).toBe("");
    for (const category of ["gold", "elite", "label", "A", "B", "unknown"] as const) {
      expect(mark({ category, tab: "international" })).toBe("");
    }
  });

  it("unknown 什么都不画：没核实过的认证不能挂个牌子冒充结论", () => {
    expect(mark({ category: "unknown", tab: "domestic" })).toBe("");
    expect(mark({ category: "unknown", tab: "international" })).toBe("");
  });
});

describe("状态文案", () => {
  it("六档统一新叫法，旧措辞不再出现", () => {
    const all = Object.values(STATUS_LABEL).join("");
    for (const label of Object.values(STATUS_LABEL)) expect(all).toContain(label);
    for (const old of ["待开放", "已截止", "已结束"]) expect(all).not.toContain(old);
  });
});
