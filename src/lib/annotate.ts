import { dotPath, edgePath, guides, linePath } from "@/components/viewer/overlays";
import { CONTOURS } from "./engine/landmarks";
import type { Report, ViewId } from "./engine/types";

/** Burns contours, thirds, axis and landmarks into a copy of the photo for PDF and print. */
export async function annotate(report: Report, src: string, view: ViewId): Promise<{ data: string; ratio: number }> {
  const v = view === "front" ? report.front : report.profile!;
  const img = new Image(); img.src = src; await img.decode();
  const c = document.createElement("canvas"); c.width = v.width; c.height = v.height;
  const g = c.getContext("2d")!, u = v.width / 520;
  g.drawImage(img, 0, 0, v.width, v.height); g.lineCap = "round";
  const line = (p: string, color: string, w: number, dash: number[] = []) => { g.strokeStyle = color; g.lineWidth = w * u; g.setLineDash(dash.map((d) => d * u)); g.stroke(new Path2D(p)); };
  line(edgePath(v, CONTOURS), "rgba(125,155,255,.95)", 1.3);
  if (view === "front") { const k = guides(report, report.front); line(linePath(k.thirds.map((t) => t.line)), "#9db4ff", 1.4); line(linePath([k.axis]), "#fff", 1.3, [8, 6]); }
  line(dotPath(v), "rgba(255,255,255,.9)", 2);
  return { data: c.toDataURL("image/jpeg", 0.88), ratio: v.height / v.width };
}
