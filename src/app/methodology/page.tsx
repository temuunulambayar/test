import type { Metadata } from "next";
import { Num, T } from "@/lib/i18n";
import { DocPage, Sec } from "@/components/Prose";
import { CATEGORIES } from "@/lib/content";
import { LIMITS } from "@/lib/engine/analyze";
import { METRICS, REFERENCE_PEOPLE, REFERENCES } from "@/lib/engine/metrics";
import type { CategoryId } from "@/lib/engine/types";
export const metadata: Metadata = { title: "Methodology" };

const SRC = { photos: "Photo median", mesh: "Average-face mesh", fixed: "Fixed value", none: "Not scored" };
export default function Page() {
  return (
    <DocPage title="How every number is calculated" lead="The list at the end is generated from the code that measures your photo, so it always matches what the app does.">
      <Sec title="1. Finding the face"><p><T>{`MediaPipe Face Landmarker locates 478 points and estimates head rotation. The photo is then cropped around the face and measured again at higher resolution. A second model, Selfie Multiclass Segmentation, labels hair, face skin, clothing and background. The hairline comes from that mask.`}</T></p><p><T>{`Front photos turned more than ${LIMITS.frontYaw}° are rejected. Side photos need at least ${LIMITS.profileYaw}°.`}</T></p></Sec>
      <Sec title="2. Correcting head position"><p><T>{`Landmarks are rotated back so the face looks straight ahead, using the estimated head rotation. Then distances are measured. Side-view values use only the photographed outline along the facial midline.`}</T></p></Sec>
      <Sec title="3. Comparing with a reference"><p><T>{`Front-view references are the **median of ${REFERENCE_PEOPLE} people in public photos**, measured with this same code. The tolerance is the usual spread between them, equal to about one standard deviation. The photos come from the research collection Labeled Faces in the Wild, one per person, and only those with a frontal view and neutral expression were used. This site contains only the resulting averages.`}</T></p><p><T>{`That collection consists of news photos, mostly of men and mostly of lighter-skinned people. **It doesn’t represent everyone**, so a value further from the reference may only mean that people like you were under-represented.`}</T></p><p><T>{`Side-view references come from MediaPipe’s published average-face mesh, with tolerances we chose ourselves. Symmetry values are compared with the detector’s noise level, and the upper third with the classical equal-thirds convention.`}</T></p></Sec>
      <Sec title="4. Scoring"><p><T>{`The distance from the reference is divided by the tolerance, which gives a step count z.`}</T></p><pre className="num overflow-x-auto rounded-xl border border-line bg-panel p-4 text-sm text-fg">{`d     = max(0, |z| − 0.5)\nscore = 100 / (1 + (d / 2)²)`}</pre><p><T>{`One step away gives 94, two give 64 and three give 39. For differences such as asymmetry, only values above the reference count.`}</T></p><p><T>{`A category score is the weighted average of its measurements. High confidence counts fully, medium 70% and low 40%. Facial proportions reuses six of the length and width values from Harmony and Structure.`}</T></p></Sec>
      <Sec title="5. Confidence"><p><T>{`Confidence drops when the head is turned or tilted, when you smile, open your mouth, raise your brows or squint, and when the face is under 200 pixels wide. If a value can’t be measured, it’s marked unavailable and left out of the score.`}</T></p></Sec>
      <Sec title="What scores can't tell you"><p><T>{`**They don’t measure attractiveness, health or character.** No validated scale does that from face geometry. A lower score means a value is more individual than the reference, nothing more.`}</T></p><p><T>{`Camera distance changes proportions noticeably, and it can’t be detected from a photo. Compare reports only if the photos were taken the same way. Accuracy can also differ between age groups, skin tones and face types, because the models weren’t trained equally on everyone.`}</T></p></Sec>
      <Sec title="Skin and image checks"><p><T>{`Every face is scaled to the same width first. Sharpness is edge energy around the eyes relative to contrast. Light is compared between the two cheeks. Texture, colour variation and spots are computed on cheeks and forehead only, and only if the face is at least 180 pixels wide.`}</T></p></Sec>
      <div className="border-t border-line pt-10"><h2 className="text-3xl font-semibold"><T>{`All ${METRICS.length} measurements`}</T></h2>
        {(["harmony", "symmetry", "structure", "eyes", "nose", "lips"] as CategoryId[]).map((c) => (
          <section key={c} className="mt-10"><h3 className="mb-3 text-lg font-medium"><T>{CATEGORIES[c].name}</T></h3><div className="card divide-y divide-line">{METRICS.filter((m) => m.category === c).map((m) => (
            <details key={m.id} className="group"><summary className="grid list-none grid-cols-[1fr_auto] items-baseline gap-4 px-5 py-4 transition-colors hover:bg-raise/60 sm:grid-cols-[1.4fr_1fr_6rem_6rem] [&::-webkit-details-marker]:hidden"><span><T>{m.name}</T></span><span className="hidden text-sm text-mute sm:block"><T>{SRC[REFERENCES[m.id].source] + (m.view === "profile" ? ", side view" : "")}</T></span><span className="num text-right"><Num v={REFERENCES[m.id].ref} unit={m.unit} /></span><span className="num hidden text-right text-sm text-mute sm:block">{REFERENCES[m.id].tol ? <>± <Num v={REFERENCES[m.id].tol} /></> : "–"}</span></summary><div className="max-w-3xl space-y-2 px-5 pb-5 text-[15px] leading-relaxed text-mute"><p><T>{m.how}</T></p><p><T>{m.limits}</T></p></div></details>
          ))}</div></section>
        ))}
      </div>
    </DocPage>
  );
}
