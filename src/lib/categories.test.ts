import { describe, expect, it } from "vitest";
import { levelOf, levelOptions, matchLevel } from "./categories";

describe("levelOptions", () => {
  it("国内六档从高到低、文案与色调固定", () => {
    expect(levelOptions("domestic").map(l => l.key)).toEqual(["platinum", "gold", "elite", "label", "A", "B"]);
    expect(levelOptions("domestic").map(l => l.label)).toEqual(["白金标", "金标", "精英标", "普通标牌", "A 级", "B 级"]);
    expect(levelOptions("domestic").map(l => l.tone)).toEqual(["platinum", "gold", "elite", "label", "a", "b"]);
  });

  it("海外两档互斥、文案与色调固定", () => {
    expect(levelOptions("international").map(l => l.key)).toEqual(["major", "platinum"]);
    expect(levelOptions("international").map(l => l.label)).toEqual(["九星大满贯", "白金标"]);
    expect(levelOptions("international").map(l => l.tone)).toEqual(["major", "platinum"]);
  });

  it("2027 官方徽章未到位时全部用中性占位（icon 留空）", () => {
    const all = [...levelOptions("domestic"), ...levelOptions("international")];
    expect(all.every(l => l.icon === undefined)).toBe(true);
  });

  it("级别下拉提示文案随 tab 区分", () => {
    const hint = (tab: "domestic" | "international", key: string) => levelOptions(tab).find(l => l.key === key)?.hint;
    expect(hint("international", "major")).toBe("扩容后九站");
    expect(hint("international", "platinum")).toBe("非大满贯");
    expect(hint("domestic", "A")).toBe("无国际标牌");
    expect(hint("domestic", "B")).toBe("限江浙沪");
    expect(hint("domestic", "platinum")).toBeUndefined();
  });
});

describe("levelOf", () => {
  it("国内：单值 category 映射到唯一一档", () => {
    expect(levelOf("platinum", "domestic")?.label).toBe("白金标");
    expect(levelOf("gold", "domestic")?.label).toBe("金标");
    expect(levelOf("elite", "domestic")?.label).toBe("精英标");
    expect(levelOf("label", "domestic")?.label).toBe("普通标牌");
    expect(levelOf("A", "domestic")?.label).toBe("A 级");
    expect(levelOf("B", "domestic")?.label).toBe("B 级");
  });

  it("国内：unknown 不打徽章，海外头衔不映射到国内", () => {
    expect(levelOf("unknown", "domestic")).toBeNull();
    expect(levelOf("major", "domestic")).toBeNull();
  });

  it("海外：只认大满贯与白金标，其余返回 null 不硬凑", () => {
    expect(levelOf("major", "international")?.label).toBe("九星大满贯");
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
