import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import FilterBar from "./FilterBar";
import { DEFAULT_FILTERS, type Filters } from "@/lib/filters";
import type { RaceTab } from "@/lib/categories";

function render(overrides: Partial<{ filters: Filters; regions: string[]; months: string[]; tab: RaceTab; total: number }> = {}) {
  return renderToStaticMarkup(createElement(FilterBar, {
    filters: DEFAULT_FILTERS, regions: ["浙江", "江苏"], months: ["2027-03", "2027-01"], tab: "domestic", total: 0,
    onChange: () => {}, onReset: () => {}, ...overrides,
  }));
}

describe("FilterBar 筛选项", () => {
  it("五筛齐备：地区 / 状态 / 项目 / 级别 / 月份，另有搜索框", () => {
    const html = render();
    expect(html.split("<select").length - 1).toBe(5);
    for (const label of ["赛事地区", "报名状态", "参赛项目", "赛事级别", "比赛月份", "搜索赛事、城市或国家"]) {
      expect(html).toContain(label);
    }
    expect(html).toContain("全部地区");
    expect(html).toContain("全部状态");
    expect(html).toContain("全部项目");
    expect(html).toContain("全部级别");
    expect(html).toContain("全部月份");
    expect(html).toContain("<svg");
  });

  it("状态六档按新文案与固定顺序，不出现旧叫法", () => {
    const html = render();
    const order = ["待报名", "报名中", "抽签中", "待开跑", "今日开跑", "已完赛"];
    const positions = order.map(label => html.indexOf(`>${label}</option>`));
    expect(positions.every(pos => pos >= 0)).toBe(true);
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);
    for (const old of ["待开放", "已截止", "已结束"]) expect(html).not.toContain(old);
  });

  it("项目只给三类规范选项", () => {
    const html = render();
    expect(html).toContain(">全程马拉松</option>");
    expect(html).toContain(">半程马拉松</option>");
    expect(html).toContain(">其他</option>");
  });

  it("级别选项写成「机构 · 档位」，随 tab 切换并带提示文案", () => {
    const domestic = render({ tab: "domestic" });
    for (const text of ["世界田联 · 白金标", "世界田联 · 金标", "世界田联 · 精英标", "世界田联 · 普通标牌", "中国田协 · A 类（无国际标牌）", "中国田协 · B 类（限江浙沪）"]) {
      expect(domestic).toContain(`>${text}</option>`);
    }
    expect(domestic).not.toContain("九星");
    expect(domestic).not.toContain("A 级");
    const intl = render({ tab: "international" });
    expect(intl).toContain(">世界马拉松 · 大满贯</option>");
    expect(intl).toContain(">世界田联 · 白金标（非大满贯）</option>");
    expect(intl).not.toContain("九星");
    expect(intl).not.toContain(">世界田联 · 金标</option>");
    expect(intl).not.toContain(">世界田联 · 精英标");
    expect(intl).not.toContain(">世界田联 · 普通标牌");
    expect(intl).not.toContain(">中国田协 · A 类");
  });

  it("月份下拉按时间排序并带年份月份说明", () => {
    const html = render({ months: ["2027-03", "2027-01", "2026-11"] });
    expect(html.indexOf("2026年11月")).toBeLessThan(html.indexOf("2027年1月"));
    expect(html.indexOf("2027年1月")).toBeLessThan(html.indexOf("2027年3月"));
  });
});

describe("FilterBar 已选条件与移动端折叠", () => {
  // 检录板的 chip 把字段名和值拆成两段（名走 mono 小标，值走粗体），中间不再有冒号
  const chip = (name: string, value: string) => `<i>${name}</i><span class="vv">${value}</span>`;

  it("已选条件渲染成可移除 chips，含项目与级别的中文名", () => {
    const filters: Filters = { region: "浙江", status: "open", event: "full", level: "A", keyword: "苏州", month: "2027-03", quick: "unfinished" };
    const html = render({ filters });
    expect(html).toContain(chip("地区", "浙江"));
    expect(html).toContain(chip("状态", "报名中"));
    expect(html).toContain(chip("项目", "全程马拉松"));
    expect(html).toContain(chip("级别", "中国田协 · A 类"));
    expect(html).toContain(chip("月份", "2027-03"));
    expect(html).toContain(chip("关键词", "苏州"));
    expect(html).toContain('筛选<span class="ct">6</span>');
    expect(html).toContain("重置筛选");
  });

  it("未选条件时移动端按钮显示 0 条，不渲染重置", () => {
    const html = render();
    expect(html).toContain('筛选<span class="ct">0</span>');
    expect(html).not.toContain("重置筛选");
  });

  it("收起态把五个下拉藏进按钮，搜索框不受影响", () => {
    const html = render();
    expect(html).toContain('aria-expanded="false"');
    expect(html).toContain('aria-controls="race-filter-options"');
    expect(html).toContain('id="race-filter-options"');
    expect(html).toContain('placeholder="搜索赛事、城市、国家…"');
  });

  it("命中场数是唯一的实时播报区，读数跟 total 走", () => {
    const html = render({ total: 4 });
    expect(html).toContain('<span class="res" role="status" aria-live="polite" aria-atomic="true">');
    expect(html.split('role="status"').length - 1).toBe(1);
    expect(html).toContain("<b>4</b>场符合 · 未结束");
    expect(html).not.toContain("找到");
  });

  it("已完赛筛选在状态下拉里回显已完赛", () => {
    const html = render({ filters: { ...DEFAULT_FILTERS, status: "finished", quick: "finished" } });
    expect(html).toContain(`value="finished" selected=""`);
    expect(html).toContain(chip("状态", "已完赛"));
    expect(html).toContain("场符合 · 已完赛");
  });
});
