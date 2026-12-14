import type { RaceCategory } from "@/types/race";

export type RaceTab = "domestic" | "international";
export type LevelKey = "platinum" | "gold" | "elite" | "label" | "A" | "B" | "major";

/** 级别徽章元数据；2027 官方徽章未发布前 icon 留空，用中性占位。 */
export interface LevelMeta {
  key: LevelKey;
  label: string;
  tone: string;
  icon?: string;
}

const DOMESTIC: LevelMeta[] = [
  { key: "platinum", label: "白金标", tone: "platinum" },
  { key: "gold", label: "金标", tone: "gold" },
  { key: "elite", label: "精英标", tone: "elite" },
  { key: "label", label: "普通标牌", tone: "label" },
  { key: "A", label: "A 级", tone: "a" },
  { key: "B", label: "B 级", tone: "b" },
];

const INTERNATIONAL: LevelMeta[] = [
  { key: "major", label: "九星大满贯", tone: "major" },
  { key: "platinum", label: "白金标", tone: "platinum" },
];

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
