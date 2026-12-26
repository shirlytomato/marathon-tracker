import { describe, expect, it } from "vitest";
import type { Race } from "@/types/race";
import { eventFeeLine, factBits, formatFee, formatScale, historicSitesView, locationLine, lotteryRow, officialSiteVerifiedDate, registrationRow, requirementsText } from "./presentation";

const now = new Date("2026-12-13T08:00:00+08:00");
const base: Race = {
  id: "wuxi-marathon",
  name: "无锡马拉松",
  country: "中国",
  province: "江苏",
  city: "无锡",
  raceDate: "2027-03-14",
  regStart: "2026-12-08",
  regEnd: "2026-12-31",
  regStatus: "open",
  events: ["全程马拉松"],
  category: "A",
  updatedAt: "2026-12-13T00:00:00Z",
};

describe("locationLine", () => {
  it("国内显示 省 · 市，海外显示 国家 · 市", () => {
    expect(locationLine(base)).toBe("江苏 · 无锡");
    expect(locationLine({ ...base, country: "意大利", province: undefined, city: "Rome" })).toBe("意大利 · Rome");
  });

  it("city 缺失回落到省/国家，不挂待补", () => {
    expect(locationLine({ ...base, city: undefined })).toBe("江苏");
    expect(locationLine({ ...base, province: undefined, city: undefined })).toBe("中国");
    expect(locationLine({ ...base, country: "意大利", province: undefined, city: undefined })).toBe("意大利");
  });
});

describe("registrationRow", () => {
  it("报名中：区间 + 剩 N 天", () => {
    expect(registrationRow(base, now)).toBe("12-08 – 12-31 · 剩 18 天");
  });

  it("报名中截止当天：今天截止", () => {
    expect(registrationRow(base, new Date("2026-12-31T08:00:00+08:00"))).toBe("12-08 – 12-31 · 今天截止");
  });

  it("待报名：有窗口显示区间，未公布显示待官方公告", () => {
    expect(registrationRow(base, new Date("2026-12-01T08:00:00+08:00"))).toBe("12-08 – 12-31");
    expect(registrationRow({ ...base, regStart: undefined, regEnd: undefined, regStatus: "pending" }, now)).toBe("待官方公告");
  });

  it("待开跑/已截止：区间 + 已截止；跨年区间补年份", () => {
    expect(registrationRow(base, new Date("2027-01-05T08:00:00+08:00"))).toBe("12-08 – 12-31 已截止");
    expect(registrationRow({ ...base, regStart: "2026-12-20", regEnd: "2027-01-10" }, new Date("2026-12-25T08:00:00+08:00")))
      .toBe("2026-12-20 – 2027-01-10 · 剩 16 天");
  });

  it("只有单端日期也能读出窗口", () => {
    expect(registrationRow({ ...base, regStart: undefined }, now)).toBe("截止 12-31 · 剩 18 天");
    expect(registrationRow({ ...base, regEnd: undefined }, now)).toBe("开报 12-08 · 报名中");
    expect(registrationRow({ ...base, regStart: undefined, regEnd: undefined, regStatus: "closed" }, now)).toBe("已截止");
  });
});

describe("lotteryRow", () => {
  it("有抽签日期显示日期", () => {
    expect(lotteryRow({ ...base, lotteryDate: "2027-01-15" })).toBe("01-15");
  });
  it("明确无需抽签显示无需抽签", () => {
    expect(lotteryRow({ ...base, needLottery: false })).toBe("无需抽签");
  });
  it("其余显示待官方公告", () => {
    expect(lotteryRow(base)).toBe("待官方公告");
    expect(lotteryRow({ ...base, needLottery: true })).toBe("待官方公告");
  });
});

describe("事实行缺值口径", () => {
  it("规模与报名费有值用值，缺值显示待补", () => {
    expect(formatScale({ ...base, scaleNote: " 3.5 万人 " })).toBe("3.5 万人");
    expect(formatFee({ ...base, feeFull: "200 元" })).toBe("全马 200 元");
    expect(formatScale(base)).toBe("待补");
    expect(formatFee(base)).toBe("待补");
  });

  it("全程/半程费用分项展示，缺一项该项待补", () => {
    const both: Race = { ...base, events: ["全程马拉松", "半程马拉松"] };
    expect(formatFee({ ...both, feeFull: "150元", feeHalf: "100元" })).toBe("全马 150元 · 半马 100元");
    expect(formatFee({ ...both, feeFull: "150元" })).toBe("全马 150元 · 半马 待补");
    expect(formatFee({ ...both, feeHalf: "100元" })).toBe("全马 待补 · 半马 100元");
    expect(formatFee({ ...both, feeFull: " ", feeHalf: "" })).toBe("待补");
  });

  it("只办半程的赛事只显示半马费用", () => {
    const half: Race = { ...base, events: ["半程马拉松"] };
    expect(formatFee({ ...half, feeHalf: "120元" })).toBe("半马 120元");
    expect(formatFee(half)).toBe("待补");
    expect(formatFee({ ...half, feeFull: "200元" })).toBe("待补");
  });

  it("全/半费用都没填或非全半项目时，回落到费用备注", () => {
    const other: Race = { ...base, events: ["10公里"] };
    expect(formatFee({ ...other, feeNote: "50 元" })).toBe("50 元");
    expect(formatFee(other)).toBe("待补");
    expect(formatFee({ ...base, feeNote: "公益名额 5000 元" })).toBe("公益名额 5000 元");
    expect(formatFee({ ...base, events: ["全程马拉松", "半程马拉松"], feeNote: "公益名额 5000 元" })).toBe("公益名额 5000 元");
  });

  it("全程/半程规模分项，缺一项该项待补", () => {
    const both: Race = { ...base, events: ["全程马拉松", "半程马拉松"] };
    expect(formatScale({ ...both, scaleFull: "3万人", scaleHalf: "1万人" })).toBe("全马 3万人 · 半马 1万人");
    expect(formatScale({ ...both, scaleFull: "3万人" })).toBe("全马 3万人 · 半马 待补");
    expect(formatScale({ ...both, scaleHalf: "1万人" })).toBe("全马 待补 · 半马 1万人");
  });

  it("规模分项都没填时回落到规模备注（存量只有总人数）", () => {
    const both: Race = { ...base, events: ["全程马拉松", "半程马拉松"] };
    expect(formatScale({ ...both, scaleNote: "4万人" })).toBe("4万人");
    expect(formatScale({ ...both, scaleFull: "3万人", scaleNote: "4万人" })).toBe("全马 3万人 · 半马 待补");
    expect(formatScale(both)).toBe("待补");
  });

  it("只办半程的赛事只显示半马规模", () => {
    const half: Race = { ...base, events: ["半程马拉松"] };
    expect(formatScale({ ...half, scaleHalf: "1万人" })).toBe("半马 1万人");
    expect(formatScale({ ...half, scaleFull: "3万人" })).toBe("待补");
  });
});

describe("historicSitesView", () => {
  it("按年份倒序；与官网同域（www 视作同域）标记 sameSite", () => {
    const view = historicSitesView({
      ...base,
      officialSite: "https://www.wuxi.example.org/2027",
      historicSites: [
        { year: 2025, url: "https://www.wuxi.example.org/2025" },
        { year: 2026, url: "https://wuxi.example.org/2026" },
      ],
    });
    expect(view.sites.map(s => s.year)).toEqual([2026, 2025]);
    expect(view.sites.every(s => s.sameSite && s.alive)).toBe(true);
    expect(view.sites[0].label).toBe("2026 版");
    expect(view.allSameSite).toBe(true);
  });

  it("混合域名与失效旧站：失效标已失效，allSameSite=false", () => {
    const view = historicSitesView({
      ...base,
      officialSite: "https://new.example.com/",
      historicSites: [
        { year: 2025, url: "https://new.example.com/2025" },
        { year: 2024, url: "https://old.example.com/", alive: false },
        { year: 2023, url: "https://other.example.com/" },
      ],
    });
    expect(view.allSameSite).toBe(false);
    expect(view.sites.map(s => s.label)).toEqual(["2025 版", "2024 版（已失效）", "2023 版"]);
    expect(view.sites.map(s => s.sameSite)).toEqual([true, false, false]);
    expect(view.sites.map(s => s.alive)).toEqual([true, false, true]);
  });

  it("无历年官网返回空；无当前官网时不算同站", () => {
    expect(historicSitesView(base)).toEqual({ allSameSite: false, sites: [] });
    const view = historicSitesView({
      ...base,
      historicSites: [{ year: 2025, url: "https://old.example.com/" }],
    });
    expect(view.allSameSite).toBe(false);
    expect(view.sites[0].sameSite).toBe(false);
  });
});

describe("详情折叠补充文案", () => {
  it("官网核验日期取同域已核验来源的最晚一天，不拿记录更新时间冒充", () => {
    const race: Race = {
      ...base,
      officialSite: "https://www.wuxi.example.org/2027",
      sources: [
        { url: "https://wuxi.example.org/notice", scope: "general", observedAt: "2026-12-01T00:00:00Z", verifiedAt: "2026-12-11T10:00:00Z" },
        { url: "https://other.example.org/notice", scope: "general", observedAt: "2026-12-12T00:00:00Z", verifiedAt: "2026-12-13T10:00:00Z" },
        { url: "https://wuxi.example.org/older", scope: "raceDate", observedAt: "2026-12-01T00:00:00Z", verifiedAt: "2026-12-09T10:00:00Z" },
      ],
    };
    expect(officialSiteVerifiedDate(race)).toBe("2026-12-11");
    expect(officialSiteVerifiedDate({ ...race, sources: undefined })).toBeNull();
    expect(officialSiteVerifiedDate({ ...race, officialSite: undefined, sources: race.sources })).toBeNull();
  });

  it("报名门槛汇总各通道，无则显示待补，重复文案只留一条", () => {
    expect(requirementsText(base)).toBe("待补");
    const race: Race = {
      ...base,
      registrationChannels: [
        { name: "普通报名", kind: "general", sourceUrl: "https://example.org/n", verifiedAt: "2026-12-01T00:00:00Z", status: "open", requirements: " 全马需完赛证明 " },
        { name: "慈善名额", kind: "charity", sourceUrl: "https://example.org/c", verifiedAt: "2026-12-01T00:00:00Z", status: "open", requirements: "全马需完赛证明" },
        { name: "旅行套餐", kind: "tour", sourceUrl: "https://example.org/t", verifiedAt: "2026-12-01T00:00:00Z", status: "open", requirements: "需持有效签证" },
      ],
    };
    expect(requirementsText(race)).toBe("全马需完赛证明；需持有效签证");
  });

  it("项目 / 费用行拼接项目与全程/半程费用，缺费用只留项目", () => {
    expect(eventFeeLine({ ...base, events: ["全程马拉松", "半程马拉松"], feeFull: "200 元", feeHalf: "150 元" })).toBe("全程马拉松 / 半程马拉松 · 全马 200 元 · 半马 150 元");
    expect(eventFeeLine({ ...base, events: ["全程马拉松"], feeFull: "  " })).toBe("全程马拉松");
  });

  it("项目 / 费用行只列已填费用，费用备注接在末尾", () => {
    expect(eventFeeLine({ ...base, events: ["全程马拉松", "半程马拉松"], feeFull: "200 元" })).toBe("全程马拉松 / 半程马拉松 · 全马 200 元");
    expect(eventFeeLine({ ...base, events: ["全程马拉松", "10公里"], feeFull: "USD 150", feeNote: "10km USD 100" })).toBe("全程马拉松 / 10公里 · 全马 USD 150 · 10km USD 100");
    expect(eventFeeLine({ ...base, events: ["10公里"], feeNote: "50 元" })).toBe("10公里 · 50 元");
  });
});

describe("factBits 脚注的数值与单位", () => {
  it("全马半马都有分项就分开列，不标未分项", () => {
    const race = { ...base, events: ["全程马拉松", "半程马拉松"], scaleFull: "3万人", scaleHalf: "1万人" };
    expect(factBits(race, "scale")).toEqual({ chunks: [{ name: "全马", num: "3 万", unit: "人" }, { name: "半马", num: "1 万", unit: "人" }], combined: false });
  });

  it("只公布了全马就只写全马", () => {
    const race = { ...base, events: ["全程马拉松", "半程马拉松"], scaleFull: "3万人" };
    expect(factBits(race, "scale").chunks).toEqual([{ name: "全马", num: "3 万", unit: "人" }]);
  });

  it("单项目 + 只有备注：备注挂上项目名，且 chunks 仍是数组", () => {
    const race = { ...base, events: ["全程马拉松"], scaleNote: "12000人" };
    expect(factBits(race, "scale")).toEqual({ chunks: [{ num: "1.2 万", unit: "人", name: "全马" }], combined: false });
  });

  it("纯数字规模折成万，避免出现五位数巨号", () => {
    const race = { ...base, scaleFull: "35000" };
    expect(factBits(race, "scale").chunks).toEqual([{ name: "全马", num: "3.5 万", unit: "人" }]);
  });

  it("只有合计备注时给一段并标未分项", () => {
    const race = { ...base, events: ["全程马拉松", "半程马拉松"], scaleNote: "总规模1.2万人" };
    expect(factBits(race, "scale")).toEqual({ chunks: [{ num: "1.2 万", unit: "人" }], combined: true });
  });

  it("费用认货币符号与写法", () => {
    expect(factBits({ ...base, feeFull: "€155" }, "fee").chunks).toEqual([{ name: "全马", num: "155", unit: "欧元" }]);
    expect(factBits({ ...base, feeFull: "82.10 €" }, "fee").chunks).toEqual([{ name: "全马", num: "82.10", unit: "欧元" }]);
    expect(factBits({ ...base, feeFull: "150 USD" }, "fee").chunks).toEqual([{ name: "全马", num: "150", unit: "美元" }]);
    expect(factBits({ ...base, feeFull: "180元/人" }, "fee").chunks).toEqual([{ name: "全马", num: "180", unit: "元" }]);
  });

  it("备注里有几档费用就拆几段，原文字保留", () => {
    const race = { ...base, feeNote: "国内200元，外籍80美元，永久号免收" };
    expect(factBits(race, "fee").chunks).toEqual([
      { text: "国内", num: "200", unit: "元" },
      { text: "外籍", num: "80", unit: "美元" },
      { text: "永久号免收" },
    ]);
  });

  it("拆不出数字的备注整段当文字，不编数字", () => {
    expect(factBits({ ...base, feeNote: "以官网规程为准" }, "fee").chunks).toEqual([{ text: "以官网规程为准" }]);
  });

  it("全缺给空数组，卡面自己退成一行的待补", () => {
    expect(factBits(base, "scale")).toEqual({ chunks: [], combined: false });
    expect(factBits(base, "fee")).toEqual({ chunks: [], combined: false });
  });

  it("备注里的千分位逗号不拆段（悉尼 40,000+）", () => {
    const race = { ...base, events: ["全程马拉松"], scaleNote: "40,000+（2027 名额）" };
    expect(factBits(race, "scale")).toEqual({ chunks: [{ name: "全马", num: "4 万", unit: "人" }], combined: false });
  });

  it("日元「円」归一到数字在前、单位日元", () => {
    const race = { ...base, events: ["全程马拉松"], feeFull: "19,800 円" };
    expect(factBits(race, "fee")).toEqual({ chunks: [{ name: "全马", num: "19800", unit: "日元" }], combined: false });
  });
});
