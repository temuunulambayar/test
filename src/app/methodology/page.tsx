import type { Metadata } from "next";
import { DocPage, Sec } from "@/components/Prose";
import { CATEGORIES } from "@/lib/content";
import { LIMITS } from "@/lib/engine/analyze";
import { METRICS, REFERENCES } from "@/lib/engine/metrics";
import type { CategoryId } from "@/lib/engine/types";
import { fmt } from "@/lib/format";
export const metadata: Metadata = { title: "Methodology" };

const SRC = { canonical: "Average-face mesh", fixed: "Fixed value", none: "Not scored" };
export default function Page() {
  return (
    <DocPage title="How every number is calculated" lead="The list at the end is generated from the code that measures your photo, so it always matches what the app does.">
      <Sec title="1. Finding the face"><p>MediaPipe Face Landmarker locates 478 points and estimates head rotation. The photo is then cropped around the face and measured again at higher resolution. A second model, Selfie Multiclass Segmentation, labels hair, face skin, clothing and background. The hairline comes from that mask.</p><p>Front photos turned more than {LIMITS.frontYaw}° are rejected. Side photos need at least {LIMITS.profileYaw}°.</p></Sec>
      <Sec title="2. Correcting head position"><p>Landmarks are rotated back so the face looks straight ahead, using the estimated head rotation. Then distances are measured. Side-view values use only the photographed outline along the facial midline.</p></Sec>
      <Sec title="3. Comparing with a reference"><p>Most references are obtained by running <strong>the same calculation on MediaPipe&rsquo;s published average-face mesh</strong>. The rest are fixed values, such as the classical equal-thirds convention or the detector&rsquo;s noise level.</p><p>That mesh is a generic 3D model, not a population study. In our tests on real photos, some values, such as eye width and nose width, were usually higher than on the mesh. Tolerances for those are wider. We chose the tolerances ourselves, and they haven&rsquo;t been clinically validated.</p></Sec>
      <Sec title="4. Scoring"><p>The distance from the reference is divided by the tolerance, which gives a step count <span className="num text-fg">z</span>.</p><pre className="num overflow-x-auto rounded-xl border border-line bg-panel p-4 text-sm text-fg">{`d     = max(0, |z| − 0.5)\nscore = 100 / (1 + (d / 2)²)`}</pre><p>One step away gives 94, two give 64 and three give 39. For differences such as asymmetry, only values above the reference count.</p><p>A category score is the weighted average of its measurements. High confidence counts fully, medium 70% and low 40%. Facial proportions reuses six of the length and width values from Harmony and Structure.</p></Sec>
      <Sec title="5. Confidence"><p>Confidence drops when the head is turned or tilted, when you smile, open your mouth, raise your brows or squint, and when the face is under 200 pixels wide. If a value can&rsquo;t be measured, it&rsquo;s marked unavailable and left out of the score.</p></Sec>
      <Sec title="What scores can't tell you"><p><strong>They don&rsquo;t measure attractiveness, health or character.</strong> No validated scale does that from face geometry. A lower score means a value is more individual than the reference, nothing more.</p><p>Camera distance changes proportions noticeably, and it can&rsquo;t be detected from a photo. Compare reports only if the photos were taken the same way. Accuracy can also differ between age groups, skin tones and face types, because the models weren&rsquo;t trained equally on everyone.</p></Sec>
      <Sec title="Skin and image checks"><p>Every face is scaled to the same width first. Sharpness is edge energy around the eyes relative to contrast. Light is compared between the two cheeks. Texture, colour variation and spots are computed on cheeks and forehead only, and only if the face is at least 180 pixels wide.</p></Sec>
      <div className="border-t border-line pt-10"><h2 className="text-3xl font-semibold">All {METRICS.length} measurements</h2>
        {(["harmony", "symmetry", "structure", "eyes", "nose", "lips"] as CategoryId[]).map((c) => (
          <section key={c} className="mt-10"><h3 className="mb-3 text-lg font-medium">{CATEGORIES[c].name}</h3><div className="card divide-y divide-line">{METRICS.filter((m) => m.category === c).map((m) => (
            <details key={m.id} className="group"><summary className="grid list-none grid-cols-[1fr_auto] items-baseline gap-4 px-5 py-4 transition-colors hover:bg-raise/60 sm:grid-cols-[1.4fr_1fr_6rem_6rem] [&::-webkit-details-marker]:hidden"><span>{m.name}</span><span className="hidden text-sm text-mute sm:block">{SRC[m.source]}{m.view === "profile" && ", side view"}</span><span className="num text-right">{fmt(REFERENCES[m.id], m.unit)}</span><span className="num hidden text-right text-sm text-mute sm:block">{m.tol ? `± ${m.tol}` : "–"}</span></summary><div className="max-w-3xl space-y-2 px-5 pb-5 text-[15px] leading-relaxed text-mute"><p>{m.how}</p><p>{m.limits}</p></div></details>
          ))}</div></section>
        ))}
      </div>
    </DocPage>
  );
}
