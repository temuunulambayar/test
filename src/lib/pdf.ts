import { t, tAll } from "@/lib/i18n";
import type { jsPDF as Doc } from "jspdf";
import { skinFacts } from "@/components/dashboard/Analysis";
import { annotate } from "./annotate";
import { CATEGORIES, position, reading, SCORE_NAMES, title } from "./content";
import { suitability } from "./engine/analyze";
import { METRIC } from "./engine/metrics";
import { recommend, type RecGroup } from "./engine/recommendations";
import type { CategoryId, Report } from "./engine/types";
import { dayTime, fmt } from "./format";

const M = 16, W = 210, H = 297, CW = W - 2 * M;
const INK: C = [16, 19, 26], MUTE: C = [96, 104, 120], LINE: C = [221, 225, 232], BLUE: C = [64, 102, 224];
type C = [number, number, number];
/** The built-in PDF fonts only cover Latin-1. */
const safe = (s: string) => s.replace(/[–—−]/g, "-").replace(/[“”„]/g, '"').replace(/[‘’]/g, "'").replace(/≤/g, "max.").replace(/×/g, "x").replace(/[^\x20-\xff]/g, "?");

export async function buildPdf(r: Report, front: string, profile: string | null): Promise<Doc> {
  const { jsPDF } = await import("jspdf");
  const d = new jsPDF({ unit: "mm", format: "a4" });
  let y = M;
  const text = (s: string, x: number, yy: number, o: { size?: number; color?: C; bold?: boolean; align?: "right" | "center"; width?: number } = {}) => {
    d.setFont("helvetica", o.bold ? "bold" : "normal"); d.setFontSize(o.size ?? 9.5); d.setTextColor(...(o.color ?? INK));
    const lines: string[] = o.width ? d.splitTextToSize(safe(s), o.width) : [safe(s)];
    d.text(lines, x, yy, { align: o.align, lineHeightFactor: 1.35 }); return lines.length * (o.size ?? 9.5) * 0.3528 * 1.35;
  };
  const room = (h: number) => { if (y + h > H - 20) { d.addPage(); y = M + 4; } };
  const rule = () => { d.setDrawColor(...LINE); d.setLineWidth(0.2); d.line(M, y, W - M, y); };
  const bar = (x: number, yy: number, w: number, v: number) => { d.setFillColor(...LINE); d.roundedRect(x, yy, w, 1.6, 0.8, 0.8, "F"); d.setFillColor(...BLUE); if (v > 1) d.roundedRect(x, yy, (w * v) / 100, 1.6, 0.8, 0.8, "F"); };
  const h2 = (s: string, need = 34) => { room(need); y += 4; text(s, M, y + 4, { size: 15, bold: true }); y += 10; };

  text("FACEFRAME AI", M, y + 4, { size: 11, bold: true }); text(r.sample ? t("Sample report") : dayTime(r.createdAt), W - M, y + 4, { color: MUTE, align: "right" }); y += 9; rule(); y += 9;
  text(title(r), M, y + 6, { size: 24, bold: true }); y += 12;
  y += text(t(r.sample ? "This report describes a computer-generated face, not a real person." : "Measured from landmarks detected on the photos below. Scores show closeness to a reference, not attractiveness."), M, y + 2, { color: MUTE, width: CW }) + 4;

  const a = await annotate(r, front, "front"), b = profile && r.profile ? await annotate(r, profile, "profile") : null;
  const iw = 74, ih = Math.min(100, iw * a.ratio), y0 = y;
  d.addImage(a.data, "JPEG", M, y, ih / a.ratio, ih);
  const sx = M + iw + 10, sw = W - M - sx;
  r.scores.forEach((s, i) => { const yy = y0 + 4 + i * 12.2; text(t(SCORE_NAMES[s.id]), sx, yy, { size: 10.5 }); text(s.score == null ? t("n/a") : String(Math.round(s.score)), W - M, yy, { size: 12, bold: true, align: "right" }); bar(sx, yy + 2.5, sw, s.score ?? 0); });
  text(`${t("Closest outline:")} ${t(r.shape.name)}. ${t(r.shape.reason)}`, sx, y0 + 4 + r.scores.length * 12.2, { color: MUTE, width: sw });
  y += Math.max(ih, r.scores.length * 12.2 + 12) + 6;
  if (b) { room(74); const bh = 66; d.addImage(b.data, "JPEG", M, y, bh / b.ratio, bh); text(t("Side view"), M + bh / b.ratio + 6, y + 5, { bold: true }); text(t(`Head turned ${Math.abs(r.profile!.pose.yaw).toFixed(0)}°. Used for chin, nose bridge and profile angles.`), M + bh / b.ratio + 6, y + 11, { color: MUTE, width: 80 }); y += bh + 5; }

  for (const id of ["harmony", "symmetry", "structure", "eyes", "nose", "lips"] as CategoryId[]) {
    h2(t(CATEGORIES[id].name), 44); y += text(t(CATEGORIES[id].intro), M, y, { color: MUTE, width: CW }) + 2;
    for (const [x, head, al] of [[M, "Measurement"], [M + 98, "Value", "right"], [M + 124, "Reference", "right"], [M + 142, "Score", "right"], [W - M, "Confidence", "right"]] as [number, string, "right"?][]) text(t(head), x, y + 2, { size: 8, color: MUTE, align: al });
    y += 5;
    for (const m of r.metrics.filter((k) => k.category === id)) {
      const def = METRIC[m.id], note = tAll([reading(m), ...m.caveats]);
      d.setFontSize(8.5); const nl = d.splitTextToSize(safe(note), CW - 4).length; const rh = 7 + nl * 4 + 2;
      room(rh); rule(); y += 5;
      text(t(def.name), M, y, { size: 10, bold: true }); text(m.value == null ? t("n/a") : fmt(m.value, def.unit), M + 98, y, { size: 10, align: "right" });
      text(m.ref == null ? "-" : `${def.oneSided ? "max. " : ""}${fmt(m.ref, def.unit)}`, M + 124, y, { color: MUTE, align: "right" });
      text(m.score == null ? "-" : String(Math.round(m.score)), M + 142, y, { align: "right" }); text(m.confidence ? t(m.confidence) : t(position(m)), W - M, y, { color: MUTE, align: "right" });
      text(note, M, y + 4.6, { size: 8.5, color: MUTE, width: CW - 4 }); y += rh - 5;
    }
  }
  h2(t(CATEGORIES.skin.name), 50);
  if (r.image) {
    for (const s of suitability(r)) { room(8); text(t(s.label), M, y, { size: 10 }); text(t(s.detail), M + 46, y, { color: MUTE }); text(String(Math.round(s.score)), W - M, y, { bold: true, align: "right" }); bar(W - M - 44, y - 2, 34, s.score); y += 7; }
    y += 2; for (const f of skinFacts(r)) { room(16); text(`${t(f.label)}: ${t(f.value)}`, M, y, { size: 10, bold: true }); y += 4.6 + text(t(f.text), M, y + 4.6, { size: 8.5, color: MUTE, width: CW }) + 3; }
  } else y += text(t("Unavailable. The sample is a rendered face without real skin or camera properties."), M, y, { color: MUTE }) + 2;

  h2(t("Recommendations"), 50); const recs = recommend(r);
  for (const g of ["grooming", "skincare", "photography", "styling"] as RecGroup[]) {
    room(30); text(t(g[0].toUpperCase() + g.slice(1)), M, y + 2, { size: 11, bold: true, color: BLUE }); y += 8;
    for (const k of recs.filter((x) => x.group === g)) { room(26); text(t(k.title), M, y, { size: 10, bold: true }); y += 4.8; y += text(t(k.body), M, y, { width: CW }); y += text(`${t("Why:")} ${t(k.why)}`, M, y + 0.6, { size: 8.5, color: MUTE, width: CW }) + 4; }
  }
  h2(t("How to read this report"), 40);
  text(t("Each value is compared with a documented reference. Values inside half a tolerance step score 100, and the score falls smoothly beyond that. References are descriptive, not beauty standards. Landmarks follow visible skin, not bone. Camera distance, lens, light, expression and head position all influence the result. This report isn't medical advice."), M, y, { color: MUTE, width: CW });
  const n = d.getNumberOfPages();
  for (let i = 1; i <= n; i++) { d.setPage(i); text(`FACEFRAME AI, engine ${r.engine}`, M, H - 9, { size: 8, color: MUTE }); text(`${i} / ${n}`, W - M, H - 9, { size: 8, color: MUTE, align: "right" }); }
  d.setProperties({ title: `FACEFRAME AI - ${safe(title(r))}` });
  return d;
}

export async function downloadPdf(r: Report, front: string, profile: string | null) {
  const d = await buildPdf(r, front, profile);
  const slug = (r.label || "report").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "report";
  d.save(`faceframe-${slug}.pdf`);
}
