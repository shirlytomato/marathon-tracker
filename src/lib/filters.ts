import type { Race } from "@/types/race";
import { levelOptions, matchLevel } from "./categories";
import { deriveStatus, sortRaces } from "./status";
import { raceMonthKey } from "./race-date";

export interface Filters {
  region: string;
  status: string;
  event: string;
  level: string;
  keyword: string;
  month: string;
  quick: "unfinished" | "finished" | "all";
}
export interface RaceView { tab: "domestic" | "international"; filters: Filters }
export const DEFAULT_FILTERS: Filters = { region: "", status: "", event: "", level: "", keyword: "", month: "", quick: "unfinished" };
const statuses = ["open", "today", "drawing", "pending", "closed", "finished"];

export type EventClass = "full" | "half" | "other";
export const EVENT_OPTIONS: { key: EventClass; label: string }[] = [
  { key: "full", label: "全程马拉松" },
  { key: "half", label: "半程马拉松" },
  { key: "other", label: "其他" },
];
const eventClasses = EVENT_OPTIONS.map(option => option.key) as string[];
const EVENT_ALIASES: Record<string, EventClass> = { "全程马拉松": "full", "半程马拉松": "half" };

export function classifyEvent(event: string): EventClass {
  if (event === "全程马拉松") return "full";
  if (event === "半程马拉松") return "half";
  return "other";
}

function parseEvent(raw: string): string {
  if (eventClasses.includes(raw)) return raw;
  return EVENT_ALIASES[raw] ?? "";
}

export function parseRaceView(search: string): RaceView {
  const params = new URLSearchParams(search);
  const tab = params.get("tab") === "international" ? "international" : "domestic";
  const status = params.get("status") ?? "";
  const quick = params.get("quick");
  const rawLevel = params.get("level") ?? "";
  const filters: Filters = {
    region: params.get("region") ?? "",
    event: parseEvent(params.get("event") ?? ""),
    level: levelOptions(tab).some(level => level.key === rawLevel) ? rawLevel : "",
    keyword: params.get("q") ?? "",
    month: /^\d{4}-(0[1-9]|1[0-2])$/.test(params.get("month") ?? "") ? params.get("month")! : "",
    status: statuses.includes(status) ? status : "",
    quick: quick === "all" || quick === "finished" ? quick : "unfinished",
  };
  if (filters.status === "finished" || filters.quick === "finished") {
    filters.status = "finished";
    filters.quick = "finished";
  }
  return { tab, filters };
}

/** Preserve unrelated query parameters; omit defaults so the normal home URL stays short. */
export function serializeRaceView(view: RaceView, search = ""): string {
  const params = new URLSearchParams(search);
  for (const [key, value] of Object.entries({
    tab: view.tab === "domestic" ? "" : view.tab,
    region: view.filters.region, status: view.filters.status,
    event: view.filters.event, level: view.filters.level, q: view.filters.keyword, month: view.filters.month,
    quick: view.filters.quick === "unfinished" ? "" : view.filters.quick,
  })) {
    if (value) params.set(key, value); else params.delete(key);
  }
  return params.toString();
}

export function filterRaces(races: Race[], view: RaceView, now: Date): Race[] {
  const normalize = (s: string) => s.normalize("NFKC").toLowerCase();
  const words = normalize(view.filters.keyword).trim().split(/\s+/).filter(Boolean);
  const { tab, filters } = view;
  const selectedEvent = eventClasses.includes(filters.event) ? filters.event as EventClass : null;
  return sortRaces(races.filter(race => {
    if ((race.country === "中国") !== (tab === "domestic")) return false;
    const status = deriveStatus(race, now);
    if (filters.quick === "unfinished" && status === "finished") return false;
    if (filters.quick === "finished" && status !== "finished") return false;
    if (filters.status && filters.status !== status) return false;
    if (filters.region && filters.region !== (tab === "domestic" ? race.province : race.country)) return false;
    if (filters.month && raceMonthKey(race) !== filters.month) return false;
    if (filters.event && (selectedEvent ? !race.events.some(event => classifyEvent(event) === selectedEvent) : !race.events.includes(filters.event))) return false;
    if (!matchLevel(race.category, tab, filters.level)) return false;
    const text = normalize([race.name, race.shortName, race.province, race.city, race.country, race.id].filter(Boolean).join(" "));
    return words.every(word => text.includes(word));
  }), now);
}
