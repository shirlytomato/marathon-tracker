import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import * as icons from "./icons";

const names = [
  "SlidersHorizontalIcon", "ChevronDownIcon", "TimerIcon", "TicketIcon",
  "CalendarDaysIcon", "MapPinIcon", "SearchIcon", "XIcon",
  "RotateCcwIcon", "ArrowUpIcon", "ExternalLinkIcon", "MedalIcon",
  "CircleAlertIcon", "InfoIcon",
] as const;

describe("icons", () => {
  it.each(names)("%s 输出统一规格的内联 Lucide SVG", name => {
    const Icon = icons[name];
    expect(typeof Icon).toBe("function");
    const html = renderToStaticMarkup(createElement(Icon, { className: "h-4 w-4" }));
    for (const attr of [
      'viewBox="0 0 24 24"', 'fill="none"', 'stroke="currentColor"',
      'stroke-width="1.75"', 'stroke-linecap="round"', 'stroke-linejoin="round"',
      'aria-hidden="true"', 'class="h-4 w-4 shrink-0"',
    ]) expect(html).toContain(attr);
    expect(html).toMatch(/<path|<circle|<rect|<line/);
  });
});
