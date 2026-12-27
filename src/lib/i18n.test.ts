import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { afterEach, expect, test } from "vitest";
import { METRICS } from "./engine/metrics";
import { DE } from "./de";
import { missing, t, tAll, useLang } from "./i18n";

afterEach(() => { useLang.setState({ lang: "en" }); missing.clear(); });

test("English is passed through unchanged", () => { expect(t("Head turned 12° to the side.")).toBe("Head turned 12° to the side."); });
test("inserted values are kept, translated and localised", () => {
  useLang.setState({ lang: "de" });
  expect(t("Head turned 12° to the side.")).toBe("Kopf um 12° zur Seite gedreht.");
  expect(t("Your brow-to-eye distance is 0.84 eye widths, compared with 1.02 in the reference.")).toContain("0,84 Augenbreiten");
  expect(t("Your proportions are closest to the “Oblong” description. Longer than wide compared with the reference, with a narrower jaw.")).toBe("Deine Proportionen passen am besten zur Beschreibung „Länglich“. Im Vergleich zur Referenz eher lang als breit, mit schmalerem Kiefer.");
  expect(tAll(["Smiling changes this measurement.", "The mouth is slightly open."])).toBe("Lächeln verändert diesen Wert. Der Mund ist leicht geöffnet.");
  expect([...missing]).toEqual([]);
});
test("every measurement text has a German version", () => {
  useLang.setState({ lang: "de" });
  for (const m of METRICS) for (const s of [m.name, m.what, m.how, m.limits, m.higher, m.lower]) if (s) t(s);
  expect([...missing]).toEqual([]);
});
test("every entry keeps its number of inserted values", () => {
  const n = (s: string) => s.split("{}").length;
  expect(Object.entries(DE).filter(([k, v]) => n(k) !== n(v) || !v)).toEqual([]);
});
test("unknown texts are reported, not hidden", () => { useLang.setState({ lang: "de" }); t("Something nobody translated"); expect(missing.size).toBe(1); });

test("every sentence in the source code has a German version", () => {
  useLang.setState({ lang: "de" });
  const files = execSync("git ls-files -co --exclude-standard src").toString().trim().split("\n").filter((f) => /\.tsx?$/.test(f) && !/test|\/de\.ts|layout\.tsx|face-gl|geometry|lib\/db|lang-script/.test(f));
  for (const f of files) {
    const src = readFileSync(f, "utf8").split("\n").filter((l) => !/^\s*(import|\/\/|\*|\/\*)/.test(l)).join("\n");
    const found = [...src.matchAll(/\bt\("([^"]+)"\)/g), ...src.matchAll(/<T>([^<{]+)<\/T>/g), ...src.matchAll(/"([A-Z][^"\n]* [^"\n]*[a-z][^"\n]*)"/g)].map((m) => m[1]);
    // Template sentences: every inserted expression becomes a sample number.
    const templates = [...src.matchAll(/`((?:[A-Z*“$][^`]* )[^`]*[a-z][^`]*)`/g)].map((m) => m[1].replace(/\$\{(?:[^{}]|\{[^{}]*\})*\}/g, "7")).filter((x) => /[A-Za-z]{3,} [a-z]{2,}/.test(x));
    for (const x of [...found, ...templates]) t(x.replace(/&rsquo;/g, "'"));
  }
  const code = /^(FACEFRAME|INFO|SFMono|M\d|Content|Unknown engine|attribute|precision|Labeled)/;
  expect([...missing].filter((x) => !code.test(x))).toEqual([]);
});
