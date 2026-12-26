"use client";

import { useState } from "react";
import type { DisplayStatus } from "@/types/race";
import { STATUS_LABEL } from "@/lib/status";
import { EVENT_OPTIONS, type Filters } from "@/lib/filters";
import { levelOptionLabel, levelOptions, type RaceTab } from "@/lib/categories";
import { RotateCcwIcon, SearchIcon, SlidersHorizontalIcon } from "./icons";

const STATUS_ORDER: DisplayStatus[] = ["pending", "open", "drawing", "closed", "today", "finished"];
const QUICK_LABEL: Record<Filters["quick"], string> = { unfinished: "未结束", finished: "已完赛", all: "全部赛期" };
// 下拉小标：中文给读屏和扫一眼的人，英文是检录板的版式，不承担信息
const fields = [
  { key: "region", label: "地区 / REGION", sr: "赛事地区" },
  { key: "status", label: "状态 / STATUS", sr: "报名状态" },
  { key: "event", label: "项目 / EVENT", sr: "参赛项目" },
  { key: "level", label: "级别 / LABEL", sr: "赛事级别" },
  { key: "month", label: "月份 / MONTH", sr: "比赛月份" },
] as const;
type FieldKey = (typeof fields)[number]["key"];

export default function FilterBar({ filters, regions, months, tab, total, onChange, onReset }: {
  filters: Filters; regions: string[]; months: string[]; tab: RaceTab; total: number;
  onChange: (patch: Partial<Filters>) => void; onReset: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const statusValue = filters.quick === "finished" ? "finished" : filters.status;
  const levelOpts = levelOptions(tab);
  const levelValue = levelOpts.some(level => level.key === filters.level) ? filters.level : "";
  const eventLabel = EVENT_OPTIONS.find(option => option.key === filters.event)?.label ?? filters.event;
  const pickedLevel = levelOpts.find(level => level.key === filters.level);
  const levelLabel = pickedLevel ? levelOptionLabel(pickedLevel) : filters.level;
  const values: Record<(typeof fields)[number]["key"], string> = {
    region: filters.region, status: statusValue, event: filters.event, level: levelValue, month: filters.month,
  };
  const chips: { name: string; value: string; clear: Partial<Filters> }[] = [
    { name: "地区", value: filters.region, clear: { region: "" } },
    { name: "状态", value: STATUS_LABEL[statusValue as DisplayStatus] || (filters.quick === "all" ? "全部赛期" : ""), clear: { status: "", quick: "unfinished" as const } },
    { name: "项目", value: eventLabel, clear: { event: "" } },
    { name: "级别", value: levelLabel, clear: { level: "" } },
    { name: "月份", value: filters.month, clear: { month: "" } },
    { name: "关键词", value: filters.keyword, clear: { keyword: "" } },
  ].filter(chip => chip.value);
  const pickStatus = (value: string) => onChange(value === "finished"
    ? { status: "finished", quick: "finished" } : { status: value, quick: "unfinished" });
  const selectOptions: Record<FieldKey, { value: string; label: string }[]> = {
    region: [{ value: "", label: "全部地区" }, ...[...new Set([...regions, filters.region].filter(Boolean))].map(region => ({ value: region, label: region }))],
    status: [{ value: "", label: "全部状态" }, ...STATUS_ORDER.map(status => ({ value: status, label: STATUS_LABEL[status] }))],
    event: [{ value: "", label: "全部项目" }, ...EVENT_OPTIONS.map(option => ({ value: option.key, label: option.label }))],
    level: [{ value: "", label: "全部级别" }, ...levelOpts.map(level => ({ value: level.key, label: `${levelOptionLabel(level)}${level.hint ? `（${level.hint}）` : ""}` }))],
    month: [{ value: "", label: "全部月份" }, ...[...new Set([...months, filters.month].filter(Boolean))].sort().map(month => ({ value: month, label: `${month.slice(0, 4)}年${Number(month.slice(5))}月` }))],
  };
  const pick: Record<FieldKey, (value: string) => void> = {
    region: value => onChange({ region: value }),
    status: pickStatus,
    event: value => onChange({ event: value }),
    level: value => onChange({ level: value }),
    month: value => onChange({ month: value }),
  };

  return (
    <div className={`flt${expanded ? " open" : ""}`}>
      <div className="hd">
        <span className="k">CHECK-IN · 筛选检录</span>
        <span className="tab">{tab === "domestic" ? "国内赛事" : "海外赛事"}</span>
        <span className="res" role="status" aria-live="polite" aria-atomic="true">
          <b>{total}</b>场符合 · {QUICK_LABEL[filters.quick]}
        </span>
      </div>
      <div className="bd" id="race-filter-options">
        <div className="row1">
          <label className="search"><span className="sr-only">搜索赛事、城市或国家</span>
            <SearchIcon />
            <input type="search" aria-label="搜索赛事、城市或国家" placeholder="搜索赛事、城市、国家…"
              value={filters.keyword} onChange={e => onChange({ keyword: e.target.value })} />
          </label>
          <button type="button" className="fbtn" aria-expanded={expanded} aria-controls="race-filter-options"
            onClick={() => setExpanded(value => !value)}>
            <SlidersHorizontalIcon />
            {expanded ? "收起" : "筛选"}<span className="ct">{chips.length}</span>
          </button>
        </div>
        <div className="fgrid">
          {fields.map(field => (
            <label key={field.key} className={`fld${values[field.key] ? " on" : ""}`}>
              <span>{field.label}</span>
              <select aria-label={field.sr} value={values[field.key]} onChange={e => pick[field.key](e.target.value)}>
                {selectOptions[field.key].map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
              </select>
            </label>
          ))}
        </div>
        {!!chips.length && <div aria-label="已选筛选条件" className="ftags">
          <span className="lb">已选条件 · {chips.length}</span>
          {chips.map(chip => <button key={chip.name} type="button" aria-label={`移除${chip.name}筛选`} onClick={() => onChange(chip.clear)} className="tag2">
            <i>{chip.name}</i><span className="vv">{chip.value}</span><s aria-hidden="true">×</s>
          </button>)}
          <button type="button" onClick={onReset} className="rst">
            <RotateCcwIcon />重置筛选
          </button>
        </div>}
      </div>
    </div>
  );
}
