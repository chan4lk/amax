import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ChartPoints, tipBox } from "../components/overview/ChartPoints";

const series = [{ name: "Logged by agents", data: [61, 40] }, { name: "Logged by people", data: [35, 22.5] }];
const html = renderToStaticMarkup(createElement("svg", null, createElement(ChartPoints, { labels: ["W41", "W42"], series, x: (i: number) => 44 + i * 600, y: (v: number) => 220 - v, top: 16, bottom: 220, left: 44, right: 688 })));

describe("157 Hours logged points", () => {
  it("AC-7 each week is a keyboard stop whose tooltip and accessible name give the week and its total", () => {
    const points = [...html.matchAll(/<g class="pt" tabindex="0" role="img" aria-label="([^"]+)"/g)].map((m) => m[1]);
    expect(points).toEqual(["W41: 96 h (Logged by agents 61 h, Logged by people 35 h)", "W42: 62.5 h (Logged by agents 40 h, Logged by people 22.5 h)"]);
    expect(html).toContain(`<text x=`);
    expect(html.match(/<g class="tip" aria-hidden="true">/g)).toHaveLength(2);
  });

  // 157 follow-up (tooltip overflow): the words stay inside the dark box, however narrow the plot.
  it.each([
    ["a plot wide enough", 644, 1],
    ["a narrow plot: it breaks before the series", 300, 2],
    ["a plot too narrow even for one line: fitted to the box", 120, 2],
  ])("AC-7 the tooltip fits %s", (_n, max, lines) => {
    const text = "W42: 87.5 h (Logged by agents 58.1 h, Logged by people 29.4 h)";
    const box = tipBox(text, max);
    expect(box.lines).toHaveLength(lines);
    expect(box.lines.join(" ")).toBe(text);
    expect(box.width).toBeLessThanOrEqual(max);
    const narrow = renderToStaticMarkup(createElement("svg", null, createElement(ChartPoints, { labels: ["W42"], series: [{ name: "Logged by agents", data: [58.1] }, { name: "Logged by people", data: [29.4] }], x: () => 44, y: (v: number) => 220 - v, top: 16, bottom: 220, left: 44, right: 44 + max })));
    const texts = [...narrow.matchAll(/<text [^>]*>([^<]*)<\/text>/g)];
    expect(texts.map((m) => m[1])).toEqual(box.lines);
    for (const m of texts) if (m[1].length * 6.6 + 20 > box.width) expect(m[0]).toContain(`textLength="${box.width - 20}"`);
  });
});
