import { suitability } from "./analyze";
import type { FaceShape, Report } from "./types";

export type RecGroup = "grooming" | "skincare" | "photography" | "styling";
export interface Recommendation { id: string; group: RecGroup; title: string; body: string; why: string; basis: "measured" | "general"; metrics: string[] }

const HAIR: Record<FaceShape, string> = {
  Oval: "Most lengths and partings work. Choose by hair texture and upkeep rather than by face shape.",
  Round: "Height on top with closer sides, or length past the chin, adds vertical emphasis.",
  Square: "Texture, waves or a side part soften the outline. Short, tight sides emphasise it if you prefer that.",
  Oblong: "Volume at the sides or a fringe adds width. Tall styles make the face read longer.",
  Rectangular: "Medium length with movement at the sides balances the length. A fringe shortens it visually.",
  Heart: "Fullness around the jaw, such as chin-length layers, balances a wider upper face.",
  Triangle: "Volume at the temples and crown balances a wider jaw.",
};
const GLASSES: Record<FaceShape, string> = {
  Oval: "Most frame shapes work. Keep the frame about as wide as your face.",
  Round: "Angular frames, such as rectangular or browline styles, add contrast to soft contours.",
  Square: "Round or oval frames contrast with a strong outline.",
  Oblong: "Taller frames with visible temples break up the length.",
  Rectangular: "Round or tall frames add softness and reduce apparent length.",
  Heart: "Frames that are light on top or slightly wider at the bottom balance the upper face.",
  Triangle: "Frames with a strong brow line, such as browline styles, add width at the top.",
};

export function recommend(r: Report): Recommendation[] {
  const out: Recommendation[] = [];
  const m = (id: string) => { const k = r.metrics.find((q) => q.id === id); return k && k.value != null && k.confidence !== "low" ? k : null; };
  const add = (id: string, group: RecGroup, title: string, body: string, why: string, metrics: string[] = [], basis: Recommendation["basis"] = "measured") => out.push({ id, group, title, body, why, metrics, basis });

  // Grooming
  const lw = m("length-width");
  const shapeWhy = `Your proportions are closest to the “${r.shape.name.toLowerCase()}” description. ${r.shape.reason}`;
  const brow = m("sym-brows"), bh = m("brow-height");
  if (brow && brow.value! > 1.6) add("brow-even", "grooming", "Even out brow shape gradually", "Tidy the brows a few hairs at a time and compare both sides at arm's length. Brow gel can align direction without removing hair.", `The two brows differ by an average of ${brow.value!.toFixed(1)}% of face width in this photo. That is common, and optional to change.`, ["sym-brows"]);
  if (bh && bh.z! < -1) add("brow-under", "grooming", "Tidy below the brow, not above", "Removing only stray hairs under the arch keeps the natural line and opens the space above the eye.", `Your brow-to-eye distance is ${bh.value!.toFixed(2)} eye widths, compared with ${bh.ref!.toFixed(2)} in the reference.`, ["brow-height"]);
  else if (bh && bh.z! > 1) add("brow-fill", "grooming", "Keep fullness along the lower brow edge", "Avoid plucking underneath. A fuller lower edge visually shortens the space above the eye.", `Your brow-to-eye distance is ${bh.value!.toFixed(2)} eye widths, compared with ${bh.ref!.toFixed(2)} in the reference.`, ["brow-height"]);
  const jaw = m("jaw-width"), chin = m("chin-height");
  if (jaw && Math.abs(jaw.z!) > 0.8) add("beard", "grooming", "If you wear facial hair, use it to shape the outline", jaw.z! < 0 ? "Slightly more length along the jaw corners adds width. Keep the chin shorter." : "Keep the sides close and leave a little more length at the chin.", `Your jaw is ${(jaw.value! * 100).toFixed(0)}% of your cheekbone width, compared with ${(jaw.ref! * 100).toFixed(0)}% in the reference.`, ["jaw-width"]);
  else if (chin && Math.abs(chin.z!) > 1) add("beard-chin", "grooming", "If you wear facial hair, adjust the chin length", chin.z! < 0 ? "A little extra length below the chin extends the lower face." : "Keep the chin area short and even with the sides.", `Your chin makes up ${chin.value!.toFixed(0)}% of the lower face, compared with ${chin.ref!.toFixed(0)}% in the reference.`, ["chin-height"]);
  add("groom-basics", "grooming", "Keep a simple, regular routine", "Regular haircuts, tidy neck and hairline edges, and clean brows make more visible difference than any single technique.", "General advice that applies to everyone. It isn't derived from your photo.", [], "general");

  // Skincare
  const s = r.image;
  if (s && s.texture != null && s.lightingDifference < 12) {
    if (s.spots.length >= 6) add("spots", "skincare", "Use a gentle routine for visible spots", "Cleanse once or twice a day with a mild product, avoid picking, and introduce one new product at a time. If something changes, hurts or worries you, see a doctor or dermatologist.", `${s.spots.length} small areas in this photo stand out from the skin around them. They may be freckles, moles, stubble, blemishes or shadows. The software can't tell which.`);
    if (s.colorVariation != null && s.colorVariation > 4.5) add("tone", "skincare", "Protect against uneven tone", "Daily broad-spectrum sunscreen is the best-supported step for keeping skin tone even.", `Visible colour varies by ${s.colorVariation.toFixed(1)} units (CIELAB) across cheeks and forehead. Coloured light can contribute to this.`);
    if (s.texture > 2.2) add("texture", "skincare", "Moisturise regularly", "A plain, fragrance-free moisturiser smooths the look of dry surface texture.", `Fine visible texture measures ${s.texture.toFixed(1)} L* in this photo. Side light and camera sharpening also raise this value.`);
  }
  add("sunscreen", "skincare", "Wear sunscreen daily", "Use SPF 30 or higher on face, ears and neck. Reapply about every two hours outdoors.", "General advice that applies to everyone. It isn't derived from your photo.", [], "general");
  add("routine", "skincare", "Keep the routine to three steps", "Mild cleanser, moisturiser, and sunscreen in the morning. Give any product several weeks before judging it.", "General advice that applies to everyone. It isn't derived from your photo.", [], "general");

  // Photography
  const TITLES: Record<string, string> = { resolution: "Use a larger image of your face", sharpness: "Get a sharper photo", exposure: "Fix the exposure", lighting: "Even out the light", pose: "Bring the camera to eye level", expression: "Use a neutral expression for analysis" };
  for (const q of suitability(r)) if (q.score < 70) add(`photo-${q.id}`, "photography", TITLES[q.id], q.tip, `${q.label} scored ${Math.round(q.score)} of 100. ${q.detail}.`);
  if (!r.profile) add("photo-profile", "photography", "Add a side-profile photo", "Turn your head fully to one side and keep the camera level with your ear. This unlocks chin, nose and profile measurements.", "This report has no side view, so depth measurements are marked unavailable.");
  add("photo-distance", "photography", "Step back and zoom in", "Take portraits from about 1.5 m and crop, instead of holding the phone at arm's length. Short distances enlarge the nose and narrow the face.", "Camera distance can't be measured from a photo, so this is general advice.", [], "general");

  // Styling
  if (lw) {
    add("hair", "styling", `Hairstyles for ${r.shape.name === "Oval" || r.shape.name === "Oblong" ? "an" : "a"} ${r.shape.name.toLowerCase()} outline`, HAIR[r.shape.name], shapeWhy, ["length-width", "jaw-width", "cheek-temple"]);
    add("glasses-shape", "styling", "Frame shape for glasses", GLASSES[r.shape.name], shapeWhy, ["length-width", "jaw-width"]);
  }
  const ut = m("upper-third");
  if (ut && Math.abs(ut.z!) > 1) add("fringe", "styling", ut.z! > 0 ? "Consider a fringe or forward texture" : "Consider styling hair off the forehead", ut.z! > 0 ? "Hair falling onto the forehead shortens the upper third visually." : "Lifting hair at the front shows more forehead and lengthens the upper third.", `Your upper third is ${ut.value!.toFixed(2)}× your middle third. The classical drawing convention is 1.0.`, ["upper-third"]);
  const es = m("eye-spacing"), ipd = m("ipd");
  if (es && Math.abs(es.z!) > 1) add("bridge", "styling", es.z! > 0 ? "Choose a darker or thicker frame bridge" : "Choose a clear or thin frame bridge", es.z! > 0 ? "A visible bridge brings wide-set eyes together visually." : "A light bridge adds visual space between the eyes.", `Your eye gap is ${es.value!.toFixed(2)} eye widths, compared with ${es.ref!.toFixed(2)} in the reference.`, ["eye-spacing"]);
  if (ipd) add("ipd", "styling", "Check frame width against pupil distance", "Your pupils should sit near the centre of each lens. Ask an optician for an exact measurement before ordering.", `Estimated pupil distance is about ${ipd.value!.toFixed(0)} mm, with an error of several millimetres.`, ["ipd"]);
  return out;
}
