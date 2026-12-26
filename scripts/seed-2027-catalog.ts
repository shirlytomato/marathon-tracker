// scripts/seed-2027-catalog.ts —— 田协《2027 年全国马拉松赛事名录》按收录口径补录底表
//
// 收录口径（docs/2027赛事数据收集表.xlsx「说明与口径」）：A 类全收 + 江浙沪 B 类，C 类不收。
// 名单来自收集表 sheet「田协2027名录484」里备注为「2026 底表未覆盖」的行（484 场中筛出 38 场），
// 逐条把名录原文（赛事名称/赛期/设项/类别/省份）与主办市抄成下面的 CAT_2027 常量——
// 抄写而不是运行时读 xlsx，是为了让这份数据能独立复核、也能在没有收集表的机器上重放。
//
// 铁律：赛期照抄名录，只到月的用 raceMonth（契约 v7），不按往年经验补具体比赛日；
// 报名字段一律留空、regStatus 给 pending（名录不含报名信息，编不出来）；
// 来源挂名录通知页，scope=raceDate。
//
// 用法：npx tsx scripts/seed-2027-catalog.ts          # 预览（含同场冲突判定，不写文件）
//      npx tsx scripts/seed-2027-catalog.ts --apply  # 写回 data/races.json
import { readFileSync, writeFileSync } from "fs";
import type { Race } from "../src/types/race";
import { cleanRegion, findDuplicate } from "./lib/validation";

const APPLY = process.argv.includes("--apply");
const PATH = "data/races.json";
const NOTICE_URL = "https://www.runchina.org.cn/#/notice/industry/detail/TZ2026107001";
// observedAt/verifiedAt 走 evidence.timestamp() 的 /^\d{4}-\d{2}-\d{2}T/，只写日期会被门禁判 sources 类型不符
const STAMP = "2026-12-19T00:00:00.000Z";

interface CatalogRow {
  seq: number;
  name: string;
  province: string;
  city?: string;
  /** 名录原文精度：YYYY-MM-DD 或 YYYY-MM */
  date: string;
  /** 名录设项原文：全程/半程 | 半程 | 全程 */
  events: string;
  category: "A" | "B";
}

// city 取主办单位的地级市；县/区级主办只在名录点名到区县时写（平湖/奎屯/库尔勒/东方）。
// 306 虎门、363 璧山、365 忠县这类区/县主办，写成所属地级市（东莞/重庆），
// 避免同一个地级市在筛选器里裂成两项。
const CAT_2027: CatalogRow[] = [
  { seq: 24, name: "天津马拉松", province: "天津", city: "天津", date: "2027-10", events: "全程/半程", category: "A" },
  { seq: 92, name: "上海长滩半程马拉松", province: "上海", city: "上海", date: "2027-11", events: "半程", category: "B" },
  { seq: 102, name: "南京北岸马拉松", province: "江苏", city: "南京", date: "2027-03-21", events: "全程/半程", category: "A" },
  { seq: 115, name: "高淳半程马拉松", province: "江苏", city: "南京市高淳区", date: "2027-10-31", events: "半程", category: "A" },
  { seq: 126, name: "湖州半程马拉松", province: "浙江", city: "湖州", date: "2027-03", events: "半程", category: "A" },
  { seq: 149, name: "嘉兴马拉松", province: "浙江", city: "嘉兴", date: "2027-11", events: "全程/半程", category: "A" },
  { seq: 156, name: "台州马拉松", province: "浙江", city: "台州", date: "2027-11", events: "全程/半程", category: "B" },
  { seq: 160, name: "平湖金山半程马拉松", province: "浙江", city: "平湖", date: "2027-11-14", events: "半程", category: "B" },
  { seq: 161, name: "舟山群岛马拉松", province: "浙江", city: "舟山", date: "2027-11-21", events: "全程/半程", category: "A" },
  { seq: 181, name: "淮南半程马拉松", province: "安徽", city: "淮南", date: "2027-11-07", events: "半程", category: "A" },
  { seq: 192, name: "福建永定土楼半程马拉松", province: "福建", city: "龙岩", date: "2027-11-21", events: "半程", category: "A" },
  { seq: 198, name: "宁德马拉松", province: "福建", city: "宁德", date: "2027-12-12", events: "全程/半程", category: "A" },
  { seq: 212, name: "井冈山半程马拉松", province: "江西", city: "吉安", date: "2027-10", events: "半程", category: "A" },
  { seq: 275, name: "岳阳马拉松", province: "湖南", city: "岳阳", date: "2027-03", events: "全程/半程", category: "A" },
  { seq: 293, name: "顺德容桂马拉松", province: "广东", city: "佛山市顺德区", date: "2027-01-03", events: "全程/半程", category: "A" },
  { seq: 303, name: "肇庆马拉松", province: "广东", city: "肇庆", date: "2027-11-28", events: "全程/半程", category: "A" },
  { seq: 306, name: "虎门半程马拉松", province: "广东", city: "东莞", date: "2027-12", events: "半程", category: "A" },
  { seq: 308, name: "梅州马拉松", province: "广东", city: "梅州", date: "2027-12", events: "全程/半程", category: "A" },
  { seq: 309, name: "汕头马拉松", province: "广东", city: "汕头", date: "2027-12", events: "全程/半程", category: "A" },
  { seq: 319, name: "黄埔马拉松", province: "广东", city: "广州", date: "2027-12-26", events: "全程/半程", category: "A" },
  { seq: 338, name: "玉林马拉松", province: "广西", city: "玉林", date: "2027-12", events: "全程/半程", category: "A" },
  { seq: 343, name: "海南东方半程马拉松", province: "海南", city: "东方", date: "2027-11", events: "半程", category: "A" },
  { seq: 363, name: "璧山马拉松", province: "重庆", city: "重庆", date: "2027-11-21", events: "全程/半程", category: "A" },
  { seq: 365, name: "重庆忠县马拉松", province: "重庆", city: "重庆", date: "2027-12-05", events: "全程/半程", category: "A" },
  { seq: 370, name: "宜宾马拉松", province: "四川", city: "宜宾", date: "2027-03-07", events: "全程/半程", category: "A" },
  { seq: 376, name: "遂宁观音湖马拉松", province: "四川", city: "遂宁", date: "2027-04", events: "全程/半程", category: "A" },
  { seq: 387, name: "西昌邛海湿地马拉松", province: "四川", city: "凉山", date: "2027-11", events: "全程/半程", category: "A" },
  { seq: 389, name: "广安马拉松", province: "四川", city: "广安", date: "2027-11", events: "全程/半程", category: "A" },
  { seq: 391, name: "南充嘉陵江半程马拉松", province: "四川", city: "南充", date: "2027-11", events: "半程", category: "A" },
  { seq: 409, name: "贵州铜仁·梵净山马拉松", province: "贵州", city: "铜仁", date: "2027-11-28", events: "全程/半程", category: "A" },
  { seq: 422, name: "玉溪抚仙湖半程马拉松", province: "云南", city: "玉溪", date: "2027-11-21", events: "半程", category: "A" },
  { seq: 467, name: "伊犁河半程马拉松", province: "新疆", city: "伊犁", date: "2027-04", events: "半程", category: "A" },
  { seq: 469, name: "奎屯半程马拉松", province: "新疆", city: "奎屯", date: "2027-05", events: "半程", category: "A" },
  { seq: 470, name: "吉木萨尔天山半程马拉松", province: "新疆", city: "昌吉", date: "2027-08", events: "半程", category: "A" },
  { seq: 472, name: "克拉玛依半程马拉松", province: "新疆", city: "克拉玛依", date: "2027-09", events: "半程", category: "A" },
  { seq: 474, name: "阿克苏市半程马拉松", province: "新疆", city: "阿克苏", date: "2027-09", events: "半程", category: "A" },
  { seq: 475, name: "库尔勒半程马拉松", province: "新疆", city: "库尔勒", date: "2027-10", events: "半程", category: "A" },
  { seq: 477, name: "喀什半程马拉松", province: "新疆", city: "喀什", date: "2027-11", events: "半程", category: "A" },
];

const source = {
  url: NOTICE_URL,
  observedAt: STAMP,
  scope: "raceDate" as const,
  verifiedAt: STAMP,
};

const races = JSON.parse(readFileSync(PATH, "utf8")) as Race[];
const byId = new Map(races.map((r) => [r.id, r]));
const added: Race[] = [];
const updated: Array<{ id: string; changes: string[] }> = [];
const skipped: string[] = [];

for (const row of CAT_2027) {
  const exact = /^\d{4}-\d{2}-\d{2}$/.test(row.date);
  const month = exact ? row.date.slice(0, 7) : row.date;
  const year = month.slice(0, 4);
  const events = row.events.includes("全程")
    ? row.events.includes("半程")
      ? ["全程马拉松", "半程马拉松"]
      : ["全程马拉松"]
    : ["半程马拉松"];
  const candidate = {
    name: row.name,
    country: "中国",
    raceDate: exact ? row.date : undefined,
    raceMonth: month,
    events,
  } as unknown as Race;

  const dup = findDuplicate(candidate, races);
  if (dup) {
    const target = byId.get(dup.id)!;
    const changes: string[] = [];
    if (target.category === "unknown") { target.category = row.category; changes.push(`category unknown→${row.category}`); }
    for (const e of events) if (!target.events.includes(e)) { target.events.push(e); changes.push(`补设项 ${e}`); }
    if (!target.province) { target.province = cleanRegion(row.province); changes.push(`补省份 ${row.province}`); }
    if (!target.city && row.city) { target.city = cleanRegion(row.city, "city"); changes.push(`补城市 ${row.city}`); }
    if (exact && !/^\d{4}-\d{2}-\d{2}$/.test(target.raceDate ?? "")) {
      target.raceDate = row.date;
      changes.push(`赛期 ${target.raceMonth}→${row.date}`);
    }
    if (!target.sources?.some((s) => s.url === NOTICE_URL)) target.sources = [...(target.sources ?? []), source];
    target.updatedAt = STAMP;
    if (changes.length) updated.push({ id: target.id, changes });
    else skipped.push(`${row.name}（#${row.seq}）已与库内 ${target.id} 一致`);
    continue;
  }

  added.push({
    id: `${row.name}-${year}`,
    name: row.name,
    country: "中国",
    province: cleanRegion(row.province),
    ...(row.city ? { city: cleanRegion(row.city, "city") } : {}),
    ...(exact ? { raceDate: row.date } : {}),
    raceMonth: month,
    regStatus: "pending",
    events,
    category: row.category,
    updatedAt: STAMP,
    sources: [source],
  });
}

const monthOnly = added.filter((r) => !r.raceDate).length;
console.log(`名录候选 ${CAT_2027.length} 场 → 新增 ${added.length} 场（其中只到月 ${monthOnly} 场）、更新 ${updated.length} 场、跳过 ${skipped.length} 场`);
for (const r of added) console.log(`  + ${r.id}  ${r.raceDate ?? r.raceMonth}  ${r.category}类  ${r.events.join("/")}`);
for (const u of updated) console.log(`  ~ ${u.id}：${u.changes.join("、")}`);
for (const s of skipped) console.log(`  = ${s}`);

if (!APPLY) {
  console.log("\n（预览模式，未写入；加 --apply 落盘）");
  process.exit(0);
}
writeFileSync(PATH, JSON.stringify([...races, ...added], null, 2) + "\n");
console.log(`\n✓ 已写入 ${PATH}：${races.length} 场 → ${races.length + added.length} 场`);
