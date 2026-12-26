import { describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import StatsBar from "./StatsBar";
import type { Race } from "@/types/race";
import healthJson from "../../data/update-health.json";

vi.mock("../../data/update-health.json", () => ({
  default: {
    lastSuccessfulRun: "2026-12-13T02:00:00.000Z",
    lastRun: { completedAt: "2026-12-13T02:00:00.000Z", succeeded: 4, failed: 0, failedNames: [] },
  },
}));

const now = new Date("2026-12-14T12:00:00+08:00");
const race: Race = {
  id: "demo", name: "测试马拉松", country: "中国", province: "浙江", city: "杭州",
  raceDate: "2027-03-14", events: ["全程马拉松"], category: "gold",
  regStatus: "open", regStart: "2026-12-08", regEnd: "2026-12-31",
  updatedAt: "2026-12-14T08:00:00+08:00",
};

function render(overrides: Partial<{
  open: number; drawing: number; todayCount: number; activeStatus: "open" | "drawing" | "";
  races: Race[];
}> = {}) {
  return renderToStaticMarkup(createElement(StatsBar, {
    open: 5, drawing: 2, todayCount: 0, activeStatus: "",
    onToggleStatus: () => {}, onJumpToday: () => {},
    races: [race], now, deployedAt: "2026-12-14T10:00:00+08:00",
    ...overrides,
  }));
}

describe("StatsBar 状态卡", () => {
  it("报名中与抽签中常驻，0 场也占位并灰显", () => {
    const html = render({ open: 0, drawing: 3 });
    expect(html).toContain(">0</span>");
    expect(html).toContain("场报名中");
    expect(html).toContain(">3</span>");
    expect(html).toContain("场抽签中");
    expect(html).toContain('class="stat open zero"');
    expect(html).toContain('class="stats two"');
    expect(html).not.toContain("今日开跑");
    expect(html.split("<button").length - 1).toBe(2);
  });

  it("今日开跑仅当有场次时出现，红色置最左", () => {
    const html = render({ todayCount: 2 });
    expect(html).toContain("场今日开跑");
    expect(html).toContain(">2</span>");
    expect(html.indexOf("场今日开跑")).toBeLessThan(html.indexOf("场报名中"));
    expect(html).toContain('class="stats"');
    expect(html).toContain('class="stat today"');
    expect(html.split("<button").length - 1).toBe(3);
  });

  it("状态卡是被选中的按钮，aria-pressed 标出当前筛选", () => {
    const open = render({ activeStatus: "open" });
    expect(open).toContain(`aria-pressed="true"`);
    expect(open.split(`aria-pressed="true"`).length - 1).toBe(1);
    expect(open.split(`aria-pressed="false"`).length - 1).toBe(1);
    expect(open).toContain('class="stat open sel"');

    const none = render({ activeStatus: "" });
    expect(none).not.toContain(`aria-pressed="true"`);
    expect(none.split(`aria-pressed="false"`).length - 1).toBe(2);
  });

  it("去掉旧 emoji 标签文案", () => {
    const html = render();
    for (const old of ["🔥", "🎲", "本分区报名中", "本分区抽签中"]) expect(html).not.toContain(old);
  });
});

describe("StatsBar 数据新鲜度", () => {
  it("保留最近更新详情与页面构建说明", () => {
    const html = render();
    expect(html).toContain("本分区记录最近更新：2026-12-14 08:00");
    expect(html).toContain("最近正常完成任务：2026-12-13 10:00");
    expect(html).toContain("最近发布批次：2026-12-13 10:00 · 成功 4 场 / 失败 0 场");
    expect(html).toContain("页面构建：2026-12-14 10:00，不代表赛事信息已重新核验。");
    expect(html).toContain("<details");
  });

  it("每日必查赛事超 36 小时未更新时挂黄色告警", () => {
    const stale: Race = { ...race, updatedAt: "2026-12-10T08:00:00+08:00" };
    const html = render({ races: [stale] });
    expect(html).toContain("1 场需每日检查的赛事已超过 36 小时未更新或更新时间异常");
    expect(html).toContain('<p role="note" class="alert">');
    expect(html).toContain("<svg");
  });

  it("最近批次有失败时列出数量与名称", () => {
    const health = healthJson as unknown as {
      lastRun: { completedAt: string; succeeded: number; failed: number; failedNames?: string[] };
    };
    const original = health.lastRun;
    health.lastRun = { ...original, failed: 2, failedNames: ["甲马拉松", "乙马拉松"] };
    try {
      const html = render();
      expect(html).toContain("最近发布批次有 2 场复查未成功，仍显示上次数据：甲马拉松、乙马拉松");
      expect(html).toContain('<p class="alert">');
    } finally {
      health.lastRun = original;
    }
  });
});
