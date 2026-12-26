import { describe, it, expect } from "vitest";
import type { Race } from "../../src/types/race";
import { approveDate, proposeDate } from "./date-review";
const now = "2026-10-16T04:00:00.000Z";
const race: Race = { id: "demo", name: "测试赛事", country: "中国", raceDate: "2026-11-01", regStatus: "open", events: ["全程马拉松"], category: "B", updatedAt: now, regEnd: "2026-10-30" };
const proposal = proposeDate(race, "2026-11-08", ["https://example.org/notice"], "模型线索", now)!;

describe("赛期人工复核", () => {
  it("只创建同届真实日期候选，模型文字不构成自动批准", () => {
    expect(proposal.to).toBe("2026-11-08");
    expect(race.raceDate).toBe("2026-11-01");
    for (const value of ["2026-11-01", "2026-02-30", "2027-11-01", undefined]) expect(proposeDate(race, value, [], "官方确认", now)).toBeNull();
  });
  it("人工驳回过的同一候选不再入队，但换日期或原值变了仍算新候选", () => {
    const rejected = new Set([proposal.id]);
    expect(proposeDate(race, "2026-11-08", ["https://example.org/notice"], "模型再提同一天", now, rejected)).toBeNull();
    expect(proposeDate(race, "2026-11-15", [], "改口提另一天", now, rejected)?.to).toBe("2026-11-15");
    expect(proposeDate({ ...race, raceDate: "2026-11-02" }, "2026-11-08", [], "库里日期已变", now, rejected)?.id).toBe("demo:2026-11-02:2026-11-08");
    expect(proposeDate(race, "2026-11-08", [], "不传历史照旧入队", now)?.id).toBe(proposal.id);
  });
  it("批准保存对应赛期证据和时间，不原地修改输入", () => {
    const [next] = approveDate([race], proposal, "https://example.org/notice", now);
    expect(next.raceDate).toBe("2026-11-08");
    expect(next.sources?.[0]).toEqual({ url: "https://example.org/notice", scope: "raceDate", observedAt: now, verifiedAt: now });
    expect(race.raceDate).toBe("2026-11-01");
  });
  it("没有证据、候选已过时或日期冲突都拒绝覆盖", () => {
    expect(() => approveDate([race], proposal, "", now)).toThrow("公告");
    expect(() => approveDate([{ ...race, raceDate: "2026-11-02" }], proposal, "https://example.org/notice", now)).toThrow("已变化");
    expect(() => approveDate([race], { ...proposal, to: "2026-10-20" }, "https://example.org/notice", now)).toThrow("截止");
  });

  // v7：名录只公布到月的场次，候选是"把月份落成具体日"，from 记的就是那个月份
  it("赛期只到月：以 raceMonth 作为候选原值，批准写入精确日并撤掉月份字段", () => {
    const monthRace: Race = { ...race, raceDate: undefined, raceMonth: "2026-11" };
    const p = proposeDate(monthRace, "2026-11-08", ["https://example.org/notice"], "官宣具体比赛日", now)!;
    expect(p.from).toBe("2026-11");
    expect(p.id).toBe("demo:2026-11:2026-11-08");
    const [next] = approveDate([monthRace], p, "https://example.org/notice", now);
    expect(next.raceDate).toBe("2026-11-08");
    // 精确日入库后若仍留着旧月份，两个字段一旦跨月就自相矛盾，verify-data 会拦下整批发布
    expect(next.raceMonth).toBeUndefined();
  });

  it("赛期只到月：跨届候选照样不入队，批准时仍按新精确日拦报名冲突", () => {
    const monthRace: Race = { ...race, raceDate: undefined, raceMonth: "2026-11" };
    expect(proposeDate(monthRace, "2027-11-08", [], "跨届", now)).toBeNull();
    const p = proposeDate(monthRace, "2026-10-20", [], "提前到上月", now)!;
    expect(() => approveDate([monthRace], p, "https://example.org/notice", now)).toThrow("截止");
  });
});
