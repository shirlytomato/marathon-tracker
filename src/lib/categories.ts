import type { RaceCategory } from "@/types/race";

export type RaceTab = "domestic" | "international";
export type LevelKey = "platinum" | "gold" | "elite" | "label" | "A" | "B" | "major";

/** 级别徽章元数据。org = 认证机构，卡面与下拉都写出来；世界田联标牌（国内四档 + 海外白金标）挂官方织标图，田协 A/B 类与大满贯无图标走纯文字。 */
export interface LevelMeta {
  key: LevelKey;
  label: string;
  org: string;
  tone: string;
  hint?: string;
  icon?: string;
}

const DOMESTIC: LevelMeta[] = [
  { key: "platinum", label: "白金标", org: "世界田联", tone: "platinum", icon: "/badges/platinum.png" },
  { key: "gold", label: "金标", org: "世界田联", tone: "gold", icon: "/badges/gold.png" },
  { key: "elite", label: "精英标", org: "世界田联", tone: "elite", icon: "/badges/elite.png" },
  { key: "label", label: "普通标牌", org: "世界田联", tone: "label", icon: "/badges/label.png" },
  { key: "A", label: "A 类", org: "中国田协", tone: "a", hint: "无国际标牌" },
  { key: "B", label: "B 类", org: "中国田协", tone: "b", hint: "限江浙沪" },
];

const INTERNATIONAL: LevelMeta[] = [
  { key: "major", label: "大满贯", org: "世界马拉松", tone: "major" },
  { key: "platinum", label: "白金标", org: "世界田联", tone: "platinum", hint: "非大满贯", icon: "/badges/platinum.png" },
];

/** 田协官方用「类」不用「级」；大满贯星数无官方依据，一律不带星数。 */
export const LEVEL_LEGEND: Record<RaceTab, string> = {
  domestic: "白金标、金标、精英标、普通标牌由世界田联认证；A 类、B 类由中国田径协会认证，一场只按最高头衔显示一档。",
  international: "大满贯由世界马拉松大满贯联盟认证，白金标由世界田联认证，海外只收这两档。",
};

export function levelOptionLabel(level: LevelMeta): string {
  return `${level.org} · ${level.label}`;
}

export function levelOptions(tab: RaceTab): LevelMeta[] {
  return tab === "domestic" ? DOMESTIC : INTERNATIONAL;
}

export function levelOf(category: RaceCategory, tab: RaceTab): LevelMeta | null {
  return levelOptions(tab).find(level => level.key === category) ?? null;
}

export function matchLevel(category: RaceCategory, tab: RaceTab, level: string): boolean {
  if (!level) return true;
  return levelOf(category, tab)?.key === level;
}
