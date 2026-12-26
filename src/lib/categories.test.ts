import { describe, expect, it } from "vitest";
import { LEVEL_LEGEND, levelOf, levelOptionLabel, levelOptions, matchLevel } from "./categories";

describe("levelOptions", () => {
  it("国内六档从高到低、文案与色调固定", () => {
    expect(levelOptions("domestic").map(l => l.key)).toEqual(["platinum", "gold", "elite", "label", "A", "B"]);
    expect(levelOptions("domestic").map(l => l.label)).toEqual(["白金标", "金标", "精英标", "普通标牌", "A 类", "B 类"]);
    expect(levelOptions("domestic").map(l => l.tone)).toEqual(["platinum", "gold", "elite", "label", "a", "b"]);
  });

  it("每档都标出认证方：前四档世界田联，A/B 类中国田协", () => {
    expect(levelOptions("domestic").map(l => l.org)).toEqual(["世界田联", "世界田联", "世界田联", "世界田联", "中国田协", "中国田协"]);
    expect(levelOptions("international").map(l => l.org)).toEqual(["世界马拉松", "世界田联"]);
  });

  it("海外两档互斥、文案与色调固定", () => {
    expect(levelOptions("international").map(l => l.key)).toEqual(["major", "platinum"]);
    expect(levelOptions("international").map(l => l.label)).toEqual(["大满贯", "白金标"]);
    expect(levelOptions("international").map(l => l.tone)).toEqual(["major", "platinum"]);
  });

  it("星数没有官方依据，任何文案里都不出现「九星」", () => {
    const all = [...levelOptions("domestic"), ...levelOptions("international")];
    for (const level of all) expect(levelOptionLabel(level)).not.toContain("九星");
  });

  it("下拉与徽章共用「机构 · 档位」写法", () => {
    expect(levelOptionLabel(levelOf("gold", "domestic")!)).toBe("世界田联 · 金标");
    expect(levelOptionLabel(levelOf("A", "domestic")!)).toBe("中国田协 · A 类");
    expect(levelOptionLabel(levelOf("major", "international")!)).toBe("世界马拉松 · 大满贯");
  });

  it("世界田联标牌（国内四档 + 海外白金标）挂官方织标图，田协 A/B 类与大满贯没有可用图标就留空", () => {
    for (const key of ["platinum", "gold", "elite", "label"] as const) {
      expect(levelOf(key, "domestic")?.icon).toBe(`/badges/${key}.png`);
    }
    expect(levelOf("A", "domestic")?.icon).toBeUndefined();
    expect(levelOf("B", "domestic")?.icon).toBeUndefined();
    expect(levelOf("major", "international")?.icon).toBeUndefined();
    expect(levelOf("platinum", "international")?.icon).toBe("/badges/platinum.png");
  });

  it("级别下拉提示文案随 tab 区分", () => {
    const hint = (tab: "domestic" | "international", key: string) => levelOptions(tab).find(l => l.key === key)?.hint;
    expect(hint("international", "major")).toBeUndefined();
    expect(hint("international", "platinum")).toBe("非大满贯");
    expect(hint("domestic", "A")).toBe("无国际标牌");
    expect(hint("domestic", "B")).toBe("限江浙沪");
    expect(hint("domestic", "platinum")).toBeUndefined();
  });

  it("图例一句话讲清两套体系，随 tab 切换", () => {
    expect(LEVEL_LEGEND.domestic).toContain("一场只按最高头衔显示一档");
    expect(LEVEL_LEGEND.domestic).toContain("中国田径协会");
    expect(LEVEL_LEGEND.international).toContain("世界马拉松大满贯联盟");
  });
});

describe("levelOf", () => {
  it("国内：单值 category 映射到唯一一档", () => {
    expect(levelOf("platinum", "domestic")?.label).toBe("白金标");
    expect(levelOf("gold", "domestic")?.label).toBe("金标");
    expect(levelOf("elite", "domestic")?.label).toBe("精英标");
    expect(levelOf("label", "domestic")?.label).toBe("普通标牌");
    expect(levelOf("A", "domestic")?.label).toBe("A 类");
    expect(levelOf("B", "domestic")?.label).toBe("B 类");
  });

  it("国内：unknown 不打徽章，海外头衔不映射到国内", () => {
    expect(levelOf("unknown", "domestic")).toBeNull();
    expect(levelOf("major", "domestic")).toBeNull();
  });

  it("海外：只认大满贯与白金标，其余返回 null 不硬凑", () => {
    expect(levelOf("major", "international")?.label).toBe("大满贯");
    expect(levelOf("platinum", "international")?.label).toBe("白金标");
    expect(levelOf("gold", "international")).toBeNull();
    expect(levelOf("elite", "international")).toBeNull();
    expect(levelOf("label", "international")).toBeNull();
    expect(levelOf("A", "international")).toBeNull();
    expect(levelOf("B", "international")).toBeNull();
    expect(levelOf("unknown", "international")).toBeNull();
  });
});

describe("matchLevel", () => {
  it("空级别命中所有档（含 unknown）", () => {
    expect(matchLevel("unknown", "domestic", "")).toBe(true);
    expect(matchLevel("gold", "international", "")).toBe(true);
  });

  it("按 category 相等匹配，互斥不重叠", () => {
    expect(matchLevel("platinum", "domestic", "platinum")).toBe(true);
    expect(matchLevel("gold", "domestic", "platinum")).toBe(false);
    expect(matchLevel("major", "international", "major")).toBe(true);
    expect(matchLevel("platinum", "international", "major")).toBe(false);
    expect(matchLevel("major", "international", "platinum")).toBe(false);
  });

  it("unknown 与非本 tab 档位不命中任何具体级别", () => {
    expect(matchLevel("unknown", "domestic", "A")).toBe(false);
    expect(matchLevel("gold", "international", "gold")).toBe(false);
    expect(matchLevel("platinum", "domestic", "bogus")).toBe(false);
  });
});
