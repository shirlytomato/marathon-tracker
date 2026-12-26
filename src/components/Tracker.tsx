"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import type { Race } from "@/types/race";
import { deriveStatus, computeStats } from "@/lib/status";
import { formatCheckedAt } from "@/lib/freshness";
import { raceMonthKey, raceSortKey } from "@/lib/race-date";
import StatsBar from "./StatsBar";
import FilterBar from "./FilterBar";
import { DEFAULT_FILTERS, filterRaces, parseRaceView, serializeRaceView, type RaceView } from "@/lib/filters";
import { levelOptions, type RaceTab } from "@/lib/categories";
import RaceCard from "./RaceCard";
import { ArrowUpIcon, MedalIcon, RotateCcwIcon, SearchIcon } from "./icons";

const subscribeToUrl = (listener: () => void) => {
  window.addEventListener("popstate", listener);
  window.addEventListener("race-filters-change", listener);
  return () => {
    window.removeEventListener("popstate", listener);
    window.removeEventListener("race-filters-change", listener);
  };
};
const getSearch = () => window.location.search;
const getServerSearch = () => "";

/** 备案号预留位：完成 ICP 备案后填入备案号（如 "京ICP备XXXXXXXX号"），页脚会自动展示 */
const ICP_NUMBER = "";

const DOMESTIC_LEVELS = levelOptions("domestic");
const WA_TIERS = DOMESTIC_LEVELS.filter(level => level.icon);
const CAA_TIERS = DOMESTIC_LEVELS.filter(level => !level.icon);

export default function Tracker({ races, nowIso }: { races: Race[]; nowIso: string }) {
  // 页面是构建时一次性生成的静态页，nowIso 只代表构建那一刻，只用作首屏兜底；
  // 挂载后换成访客本机的当前时间，并每分钟对齐一次（标签页一直开着过零点也能准）。
  const [now, setNow] = useState(() => new Date(nowIso));
  useEffect(() => {
    const sync = () => setNow(new Date());
    sync();
    const timer = setInterval(sync, 60_000);
    return () => clearInterval(timer);
  }, []);
  const search = useSyncExternalStore(subscribeToUrl, getSearch, getServerSearch);
  const view = useMemo(() => parseRaceView(search), [search]);
  const { tab, filters } = view;
  const setView = (next: RaceView, replace = false) => {
    const query = serializeRaceView(next, window.location.search);
    const url = `${window.location.pathname}${query ? `?${query}` : ""}${window.location.hash}`;
    if (url === `${window.location.pathname}${window.location.search}${window.location.hash}`) return;
    window.history[replace ? "replaceState" : "pushState"](window.history.state, "", url);
    window.dispatchEvent(new Event("race-filters-change"));
  };
  const resetFilters = () => setView({ tab, filters: DEFAULT_FILTERS });
  useEffect(() => {
    const toolbar = document.querySelector<HTMLElement>(".race-filter-toolbar");
    if (!toolbar) return;
    const update = () => document.documentElement.style.setProperty("--race-filter-height", `${toolbar.getBoundingClientRect().height + 16}px`);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(toolbar);
    return () => { observer.disconnect(); document.documentElement.style.removeProperty("--race-filter-height"); };
  }, []);
  // 返回顶部：滚动超过一屏后显示悬浮按钮
  const [showTop, setShowTop] = useState(false);
  useEffect(() => {
    const onScroll = () => setShowTop(window.scrollY > 600);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const domestic = useMemo(() => races.filter(r => r.country === "中国"), [races]);
  const international = useMemo(() => races.filter(r => r.country !== "中国"), [races]);
  const tabRaces = tab === "domestic" ? domestic : international;

  const stats = useMemo(() => computeStats(tabRaces, now), [tabRaces, now]);
  const todayCount = useMemo(() => tabRaces.filter(r => deriveStatus(r, now) === "today").length, [tabRaces, now]);
  const regions = useMemo(() => {
    const set = new Set<string>();
    for (const r of tabRaces) {
      const region = tab === "domestic" ? r.province : r.country;
      if (region) set.add(region);
    }
    return [...set].sort((a, b) => a.localeCompare(b, "zh-Hans-CN"));
  }, [tabRaces, tab]);

  const filtered = useMemo(() => filterRaces(races, view, now), [races, view, now]);

  // 今日开跑：比赛日当天的赛事单独成组置顶（当天不再标"已完赛"）
  const racingToday = useMemo(
    () => filtered.filter(r => deriveStatus(r, now) === "today"),
    [filtered, now],
  );
  // 月份分组：报名中 / 筹备 / 抽签 / 待开跑的未开赛赛事
  // 只公布到月（契约 v7）的场次按当月 1 日参与排序，落进同一个月份分组；没有赛期的沉底到「赛期待定」组
  const upcoming = useMemo(
    () => filtered.filter(r => ["pending", "open", "drawing", "closed"].includes(deriveStatus(r, now)))
      .sort((a, b) => raceSortKey(a) - raceSortKey(b)),
    [filtered, now],
  );
  const finished = useMemo(
    () => filtered.filter(r => deriveStatus(r, now) === "finished")
      .sort((a, b) => raceSortKey(b) - raceSortKey(a)),
    [filtered, now],
  );
  const monthOptions = useMemo(() => [...new Set(filterRaces(races, { tab, filters: { ...filters, month: "" } }, now).map(raceMonthKey).filter(Boolean))].sort(), [races, tab, filters, now]);
  const months = useMemo(() => [...new Set(upcoming.map(raceMonthKey))], [upcoming]);
  const byMonth = useMemo(() => {
    const map = new Map<string, Race[]>();
    for (const r of upcoming) {
      const m = raceMonthKey(r);
      map.set(m, [...(map.get(m) ?? []), r]);
    }
    return map;
  }, [upcoming]);

  const activeStatus: "open" | "drawing" | "" =
    filters.quick !== "finished" && (filters.status === "open" || filters.status === "drawing") ? filters.status : "";
  const toggleStatus = (status: "open" | "drawing") => setView({
    tab,
    filters: { ...filters, status: activeStatus === status ? "" : status, quick: "unfinished" },
  });
  const jumpToToday = () => document.getElementById("racing-today")?.scrollIntoView({ behavior: "smooth" });

  const tabs: { key: RaceTab; label: string; count: number }[] = [
    { key: "domestic", label: "国内赛事", count: domestic.length },
    { key: "international", label: "海外赛事", count: international.length },
  ];

  return (
    <div className="page">
      <h1 className="sr-only">国内外马拉松赛事追踪 — 愿你每一次奔跑，都是 Personal Best</h1>
      <main className="wrap">
        {/* 头图：一张摊开的大号码布，替掉原来的 hero.jpg 位图（文字不再烙死在图里） */}
        <article className="bib hero">
          <span className="perf" />
          <div className="top">
            <span className="brand">PBRUN.RUN</span>
            <span className="sep" />
            <span className="tag">号码布 No.2027 赛季</span>
            <span className={`live${todayCount > 0 ? "" : " idle"}`}>今日开跑 {todayCount} 场</span>
          </div>
          <div className="body">
            <div>
              <p className="eyebrow">国内外马拉松赛事追踪</p>
              <p className="title">
                每一次奔跑，<br />
                都是 <span className="hl"><em>Personal Best</em></span>
              </p>
              <p className="legend">
                <b>国内</b> = 田协 A 类全收 + 江浙沪 B 类；<b>海外</b> = 世界马拉松大满贯 + 白金标。
              </p>
              <div className="lvl-legend" aria-label="认证标牌等级：世界田联由高到低，中国田协 A 类、B 类">
                <span className="lg-grp">
                  <span className="lg-title">世界田联标牌</span>
                  <span className="lg-hint">由高到低</span>
                  {WA_TIERS.map((tier, i) => (
                    <span className="lg-tier" key={tier.key}>
                      {i > 0 && <span className="lg-arrow" aria-hidden="true">›</span>}
                      <img src={tier.icon} alt={`${tier.org}${tier.label}`} />
                      <b>{tier.label}</b>
                    </span>
                  ))}
                </span>
                <span className="lg-grp">
                  <span className="lg-title">中国田协</span>
                  {CAA_TIERS.map((tier, i) => (
                    <span className="lg-tier" key={tier.key}>
                      {i > 0 && <span className="lg-arrow" aria-hidden="true">·</span>}
                      <b>{tier.label}</b>
                    </span>
                  ))}
                </span>
              </div>
            </div>
            <div className="plate">
              <p className="ph">已收录赛事</p>
              <p className="pv">{races.length}</p>
              <p className="pl">
                国内 <b>{domestic.length}</b> · 海外 <b>{international.length}</b><br />
                更新至 {formatCheckedAt(nowIso).slice(0, 10)}
              </p>
            </div>
          </div>
        </article>

        {/* 一级切换 = 起点道次板：选中整块填墨，与下面的白布状态卡拉开两级 */}
        <div className="lanes">
          {tabs.map((item, i) => (
            <button
              key={item.key}
              onClick={() => setView({ tab: item.key, filters: DEFAULT_FILTERS })}
              aria-pressed={tab === item.key}
              className={`lane${tab === item.key ? " on" : ""}`}
            >
              <span className="idx">LANE {i + 1}</span>
              <span className="lb">{item.label}</span>
              <span className="ct">{item.count}</span>
            </button>
          ))}
        </div>

        <StatsBar open={stats.open} drawing={stats.drawing} todayCount={todayCount}
          activeStatus={activeStatus} onToggleStatus={toggleStatus} onJumpToday={jumpToToday}
          races={tabRaces} now={now} deployedAt={nowIso} />

        {/* 先筛选再浏览：手机上无需越过整排报名卡片寻找搜索框。 */}
        <section aria-label="筛选赛事" className="race-filter-toolbar">
          <FilterBar filters={filters} regions={regions} months={monthOptions} tab={tab} total={filtered.length}
            onChange={patch => setView({ tab, filters: { ...filters, ...patch } }, "keyword" in patch)}
            onReset={resetFilters} />
        </section>

        {/* 今日开跑：比赛当天的赛事单独成组置顶 */}
        {racingToday.length > 0 && (
          <section id="racing-today" className="race-month-section">
            <h2 className="grp">
              <span className="txt">今日开跑</span>
              <span className="cnt">{racingToday.length}</span>
              <span className="rule" />
            </h2>
            <div className="stack">
              {racingToday.map(r => <RaceCard key={r.id} race={r} now={now} tab={tab} />)}
            </div>
          </section>
        )}

        {/* 月份分组列表 */}
        {months.map(m => (
          <section key={m} id={`month-${m}`} className="race-month-section">
            <h2 className="grp m">
              <span className="txt">{m ? `${m.slice(0, 4)}年${Number(m.slice(5))}月` : "赛期待定"}</span>
              <span className="cnt">{byMonth.get(m)?.length}</span>
              <span className="rule" />
            </h2>
            <div className="stack">
              {byMonth.get(m)?.map(r => <RaceCard key={r.id} race={r} now={now} tab={tab} />)}
            </div>
          </section>
        ))}

        {/* 已完赛赛事：沉底弱展示 */}
        {finished.length > 0 && (
          <section>
            <h2 className="grp pale">
              <span className="txt">已完赛</span>
              <span className="cnt">{finished.length}</span>
              <span className="rule" />
            </h2>
            <div className="stack tight">
              {finished.map(r => <RaceCard key={r.id} race={r} now={now} tab={tab} />)}
            </div>
          </section>
        )}

        {filtered.length === 0 && (
          <div className="empty">
            <SearchIcon />
            <p className="big">0</p>
            <p className="t">没有符合条件的赛事</p>
            <p className="s">试试搜索城市或国家，或减少筛选条件。</p>
            <div className="ft">
              <button type="button" onClick={resetFilters} className="rst">
                <RotateCcwIcon />重置筛选
              </button>
            </div>
          </div>
        )}

        <footer className="foot">
          <p className="pb">
            愿您下一次冲线，都是自己的 <em>Personal Best</em>
            <MedalIcon />
          </p>
          <p className="sub">
            为爱发电 · 数据每日更新 · 数据以组委会官方公告为准 ·{" "}
            <a href="https://github.com/shirlytomato/marathon-tracker" target="_blank" rel="noreferrer">GitHub 开源</a>
          </p>
          {ICP_NUMBER && <p className="sub">{ICP_NUMBER}</p>}
        </footer>
      </main>

      {/* 返回顶部：月份导航跳转后可一键回顶 */}
      {showTop && (
        <button onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })} aria-label="返回顶部" className="totop">
          <ArrowUpIcon />
        </button>
      )}
    </div>
  );
}
