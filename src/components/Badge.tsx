import type { RaceCategory } from "@/types/race";
import { levelOf, type RaceTab } from "@/lib/categories";

/**
 * 卡名后面的认证标记：世界田联四档挂官方织标图，中国田协 A/B 类与大满贯没有可用图标就纯文字。
 * unknown 一律留白——巡检回来的国际赛事认证级别还没人工核验，画个灰牌反而像官方结论。
 * title 带上机构与赛季年份，任何一枚都能追溯到具体公告。
 */
export function LevelMark({ category, tab, year }: { category: RaceCategory; tab: RaceTab; year?: string }) {
  const meta = levelOf(category, tab);
  if (!meta) return null;
  const title = [meta.org, meta.label, meta.key.toUpperCase(), year].filter(Boolean).join(" · ");
  if (meta.icon) {
    return (
      <>
        <img className="wa" src={meta.icon} alt={`${meta.org}${meta.label}`} title={title} />
        <span className="wt" title={title}>{meta.label}</span>
      </>
    );
  }
  const text = meta.org === "中国田协" ? `${meta.org} ${meta.label}` : meta.label;
  return <span className="wt" title={title}>{text}</span>;
}
