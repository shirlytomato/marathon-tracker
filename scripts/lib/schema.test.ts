// scripts/lib/schema.test.ts —— 字段契约校验的单元测试 + 真实数据冒烟检查
import { readFileSync } from "fs";
import { describe, expect, it } from "vitest";
import { loadSchema, schemaIssues, type RaceSchema } from "./schema";

const SCHEMA: RaceSchema = {
  schemaVersion: 7,
  required: ["id", "name", "country", "regStatus", "events", "category", "updatedAt"],
  optional: ["shortName", "province", "city", "raceDate", "raceMonth", "location", "regStart", "regEnd", "lotteryDate", "needLottery", "scaleFull", "scaleHalf", "scaleNote", "feeFull", "feeHalf", "feeNote", "officialSite", "historicSites", "sources", "registrationChannels"],
  types: {
    raceDate: "string",
    raceMonth: "string",
    regStatus: "enum:pending,open,drawing,closed,finished",
    events: "string[]",
    category: "enum:A,B,platinum,gold,elite,label,major,unknown",
    needLottery: "boolean",
    scaleFull: "string",
    scaleHalf: "string",
    scaleNote: "string",
    feeFull: "string",
    feeHalf: "string",
    feeNote: "string",
    historicSites: "HistoricSite[]",
  },
};

const validRace = {
  id: "demo", name: "-demo", country: "中国", raceDate: "2026-12-06",
  regStatus: "open", events: ["全程马拉松"], category: "B", updatedAt: "2026-09-28T00:00:00.000Z",
};

const channel = {
  name: "官网报名", kind: "general", url: "https://example.org/reg",
  sourceUrl: "https://example.org/reg", verifiedAt: "2026-09-01T00:00:00Z", status: "open",
  regStart: "2026-09-01", regEnd: "2026-10-01",
};

describe("schemaIssues", () => {
  it("合法记录通过", () => {
    expect(schemaIssues([validRace], SCHEMA)).toEqual([]);
  });

  it("契约外字段被拦截（代码写入无人消费的脏字段）", () => {
    const bad = { ...validRace, sponsor: "某品牌" };
    expect(schemaIssues([bad], SCHEMA).join()).toContain("契约外字段 sponsor");
  });

  it("必填字段缺失被拦截（版本不兼容不能静默放行）", () => {
    const { category, ...missing } = validRace;
    expect(schemaIssues([missing], SCHEMA).join()).toContain("缺少必填字段 category");
  });

  it("类型与枚举不符被拦截", () => {
    expect(schemaIssues([{ ...validRace, regStatus: "opened" }], SCHEMA).join()).toContain("regStatus 类型不符");
    expect(schemaIssues([{ ...validRace, events: "全程马拉松" }], SCHEMA).join()).toContain("events 类型不符");
    expect(schemaIssues([{ ...validRace, needLottery: "true" }], SCHEMA).join()).toContain("needLottery 类型不符");
    expect(schemaIssues([{ ...validRace, feeFull: 200 }], SCHEMA).join()).toContain("feeFull 类型不符");
    expect(schemaIssues([{ ...validRace, feeHalf: 100 }], SCHEMA).join()).toContain("feeHalf 类型不符");
    expect(schemaIssues([{ ...validRace, category: "elite" }], SCHEMA)).toEqual([]);
    expect(schemaIssues([{ ...validRace, category: "label" }], SCHEMA)).toEqual([]);
  });

  it("旧 fee 字段已拆分为 feeFull/feeHalf，残留旧字段被拦截", () => {
    const withNewFields = { ...validRace, feeFull: "200元", feeHalf: "150元", feeNote: "公益名额 5000 元" };
    expect(schemaIssues([withNewFields], SCHEMA)).toEqual([]);
    expect(schemaIssues([{ ...validRace, fee: "200 元" }], SCHEMA).join()).toContain("契约外字段 fee");
  });

  it("契约 v7：只公布到月的赛期（raceMonth）可以入库，不必编造具体日", () => {
    expect(schemaIssues([{ ...validRace, raceDate: undefined, raceMonth: "2027-11" }], SCHEMA)).toEqual([]);
    expect(schemaIssues([{ ...validRace, raceDate: "2027-03-14", raceMonth: "2027-03" }], SCHEMA)).toEqual([]);
  });

  it("契约 v7：赛期两个字段都缺被拦截（无赛期就无法排序与倒计时）", () => {
    const { raceDate, ...noDate } = validRace;
    expect(schemaIssues([noDate], SCHEMA).join()).toContain("缺少赛期");
  });

  it("契约 v7：raceMonth 必须是 YYYY-MM", () => {
    expect(schemaIssues([{ ...validRace, raceMonth: "2027-11-08" }], SCHEMA).join()).toContain("raceMonth 格式非法");
    expect(schemaIssues([{ ...validRace, raceMonth: "2027-13" }], SCHEMA).join()).toContain("raceMonth 格式非法");
    expect(schemaIssues([{ ...validRace, raceMonth: "11 月" }], SCHEMA).join()).toContain("raceMonth 格式非法");
  });

  it("契约 v7：raceMonth 与 raceDate 不同月属于自相矛盾", () => {
    expect(schemaIssues([{ ...validRace, raceMonth: "2027-04" }], SCHEMA).join()).toContain("与 raceDate 不符");
  });

  it("契约 v7：只到月时报名截止跨到比赛月之后才拦（与 dateConflict 同口径）", () => {
    const race = { ...validRace, raceDate: undefined, raceMonth: "2027-03", registrationChannels: [channel] };
    expect(schemaIssues([race], SCHEMA)).toEqual([]);
    // 比赛可能落在 3 月末，3 月截止证不出矛盾；按月初硬拦会把整批发布卡在无法自证的记录上
    expect(schemaIssues([{ ...race, registrationChannels: [{ ...channel, regEnd: "2027-03-20" }] }], SCHEMA)).toEqual([]);
    expect(schemaIssues([{ ...race, registrationChannels: [{ ...channel, regEnd: "2027-04-01" }] }], SCHEMA).join())
      .toContain("报名通道截止日期晚于比赛月");
  });

  it("旧 scale 字段已拆分为 scaleFull/scaleHalf，残留旧字段被拦截", () => {
    const withNewFields = { ...validRace, scaleFull: "30000人", scaleHalf: "10000人", scaleNote: "总规模 4 万人" };
    expect(schemaIssues([withNewFields], SCHEMA)).toEqual([]);
    expect(schemaIssues([{ ...validRace, scale: "30000人" }], SCHEMA).join()).toContain("契约外字段 scale");
    expect(schemaIssues([{ ...validRace, scaleFull: 30000 }], SCHEMA).join()).toContain("scaleFull 类型不符");
    expect(schemaIssues([{ ...validRace, scaleHalf: 10000 }], SCHEMA).join()).toContain("scaleHalf 类型不符");
  });

  it("historicSites 合法条目通过（alive 可省略）", () => {
    const race = {
      ...validRace,
      historicSites: [
        { year: 2025, url: "https://example.com/marathon-2025" },
        { year: 2024, url: "https://old.example.com", alive: false },
      ],
    };
    expect(schemaIssues([race], SCHEMA)).toEqual([]);
  });

  it("historicSites 形状不合法被拦截", () => {
    const bad = (historicSites: unknown) =>
      schemaIssues([{ ...validRace, historicSites }], SCHEMA).join();
    expect(bad("https://example.com")).toContain("historicSites 类型不符");
    expect(bad([{ year: "2025", url: "https://example.com" }])).toContain("historicSites 类型不符");
    expect(bad([{ year: 202, url: "https://example.com" }])).toContain("historicSites 类型不符");
    expect(bad([{ year: 2025.5, url: "https://example.com" }])).toContain("historicSites 类型不符");
    expect(bad([{ year: 2025, url: "ftp://example.com" }])).toContain("historicSites 类型不符");
    expect(bad([{ year: 2025, url: "https://example.com", alive: "no" }])).toContain("historicSites 类型不符");
    expect(bad([{ year: 2025, url: "https://example.com", note: "x" }])).toContain("historicSites 类型不符");
  });
});

describe("真实数据与契约一致性（冒烟检查）", () => {
  it("data/schema.json 可加载且 races.json 全量通过校验", () => {
    const schema = loadSchema("data/schema.json");
    const races = JSON.parse(readFileSync("data/races.json", "utf8")) as Record<string, unknown>[];
    expect(races.length).toBeGreaterThan(0);
    expect(schemaIssues(races, schema)).toEqual([]);
  });

  it("data/schema.json 为 v7：赛期改为 raceDate（到日）/ raceMonth（到月）二选一，两者皆为可选", () => {
    const schema = loadSchema("data/schema.json");
    expect(schema.schemaVersion).toBe(7);
    expect(schema.required).not.toContain("raceDate");
    expect(schema.optional).toContain("raceDate");
    expect(schema.optional).toContain("raceMonth");
    expect(schema.types.raceDate).toBe("string");
    expect(schema.types.raceMonth).toBe("string");
    expect(schema.optional).toContain("historicSites");
    expect(schema.optional).toContain("feeFull");
    expect(schema.optional).toContain("feeHalf");
    expect(schema.optional).toContain("feeNote");
    expect(schema.optional).not.toContain("fee");
    expect(schema.optional).toContain("scaleFull");
    expect(schema.optional).toContain("scaleHalf");
    expect(schema.optional).toContain("scaleNote");
    expect(schema.optional).not.toContain("scale");
    expect(schema.types.feeFull).toBe("string");
    expect(schema.types.feeHalf).toBe("string");
    expect(schema.types.feeNote).toBe("string");
    expect(schema.types.scaleFull).toBe("string");
    expect(schema.types.scaleHalf).toBe("string");
    expect(schema.types.scaleNote).toBe("string");
    expect(schema.types.category).toBe("enum:A,B,platinum,gold,elite,label,major,unknown");
    expect(schema.types.historicSites).toBe("HistoricSite[]");
  });
});
