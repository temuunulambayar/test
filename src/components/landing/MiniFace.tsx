"use client";
import { motion } from "framer-motion";
import { CONTOURS, L, MESH_EDGES, MIRROR } from "@/lib/engine/landmarks";
import { SAMPLE_VERTICES } from "@/lib/engine/sample";

const P = SAMPLE_VERTICES.map(([x, y]) => [x, -y]);
const d = (e: number[][]) => e.map(([a, b]) => `M${P[a][0].toFixed(2)} ${P[a][1].toFixed(2)}L${P[b][0].toFixed(2)} ${P[b][1].toFixed(2)}`).join("");
const base = d(CONTOURS);
const mesh = d(MESH_EDGES);
const right = d(MESH_EDGES.filter(([a, b]) => P[a][0] <= 0.1 && P[b][0] <= 0.1));
const left = d(CONTOURS.filter(([a, b]) => P[a][0] >= -0.1 && P[b][0] >= -0.1));
const JAW = [234, 93, 132, 58, 172, 136, 150, 149, 176, 148, 152];
const jaw = d([...JAW, ...JAW.slice(0, -1).reverse().map((i) => MIRROR[i])].map((v, i, a) => [v, a[i + 1]]).slice(0, -1));
const y = (i: number) => P[i][1];
const nm = { fill: "none", vectorEffect: "non-scaling-stroke" as const };
const A = "#5b82ff", A2 = "#9db4ff", W = "#f0b06a";

export type MiniKind = "harmony" | "symmetry" | "structure" | "proportions" | "features";
const BOX: Record<MiniKind, string> = { harmony: "-15 -9.5 30 20.5", symmetry: "-15 -9.5 30 20.5", structure: "-12 -1.8 24 13", proportions: "-15 -9.5 30 20.5", features: "-8 -7 16 9" };

/** Small technical drawings for the feature cards, drawn from the sample face's landmarks. */
export function MiniFace({ kind, className }: { kind: MiniKind; className?: string }) {
  const h = (v: number) => `M-10 ${v}H10`;
  const v = (i: number) => `M${P[i][0]} -9.200V10.600`;
  const draw = { initial: { pathLength: 0, opacity: 0 }, whileInView: { pathLength: 1, opacity: 1 }, viewport: { once: true }, transition: { duration: 1.4, delay: 0.2 } };
  return (
    <svg viewBox={BOX[kind]} className={className} aria-hidden>
      {kind !== "symmetry" && <path d={base} {...nm} stroke={A2} strokeOpacity={kind === "harmony" || kind === "features" ? 0.75 : 0.38} strokeWidth={1.1} />}
      {kind === "harmony" && <><path d={mesh} {...nm} stroke={A} strokeOpacity={0.2} strokeWidth={0.7} />{[33, 263, 4, 61, 291].map((i, k, a) => <motion.path key={i} d={d([[i, a[(k + 1) % a.length]]])} {...nm} stroke={W} strokeWidth={1.3} {...draw} />)}</>}
      {kind === "symmetry" && <><path d={right} {...nm} stroke={A} strokeOpacity={0.55} strokeWidth={0.8} /><path d={left} {...nm} stroke={W} strokeOpacity={0.9} strokeWidth={1.1} /><path d="M0 -9.500V11" {...nm} stroke="#fff" strokeDasharray="4 4" strokeWidth={1} /></>}
      {kind === "structure" && <><motion.path d={jaw} {...nm} stroke={A} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" {...draw} /><path d={d([[L.jawR, L.jawL], [L.chinR, L.chinL]])} {...nm} stroke={W} strokeWidth={1.2} strokeDasharray="4 4" /></>}
      {kind === "proportions" && <><path d={[y(L.top), y(L.glabella), y(L.subnasale), y(L.chin)].map(h).join("")} {...nm} stroke={A} strokeWidth={1.4} /><path d={[L.cheekR, L.eyeOutR, L.eyeInR, L.eyeInL, L.eyeOutL, L.cheekL].map(v).join("")} {...nm} stroke="#fff" strokeOpacity={0.5} strokeDasharray="2 4" strokeWidth={1} /></>}
      {kind === "features" && <><path d={d([[33, 133], [362, 263], [105, 159], [334, 386]])} {...nm} stroke={W} strokeWidth={1.6} />{[33, 133, 362, 263, 105, 334, 159, 386].map((i) => <circle key={i} cx={P[i][0]} cy={P[i][1]} r={0.14} fill={W} />)}</>}
    </svg>
  );
}
