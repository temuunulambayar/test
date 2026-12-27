import canonical from "@/data/canonical-face.json";

export const CANONICAL = canonical as { vertices: number[][]; faces: number[][]; mirror: number[] };

/** Mirror partner of every landmark. The mesh is exactly symmetric; irises are appended (468–477). */
export const MIRROR: number[] = [
  ...CANONICAL.mirror,
  473, 476, 475, 474, 477, 468, 471, 470, 469, 472,
];

/** Subject's right side is on the image's left. */
export const L = {
  top: 10, chin: 152, glabella: 9, nasion: 168, tip: 4, tipLow: 1, subnasale: 2,
  lipTop: 0, lipInnerTop: 13, lipInnerBottom: 14, lipBottom: 17, sulcus: 18, pogonion: 199,
  cheekR: 234, cheekL: 454, jawR: 172, jawL: 397, templeR: 54, templeL: 284,
  chinR: 149, chinL: 378, malarR: 123, malarL: 352,
  eyeOutR: 33, eyeInR: 133, eyeInL: 362, eyeOutL: 263,
  lidTopR: 159, lidBotR: 145, lidTopL: 386, lidBotL: 374,
  browInR: 107, browPeakR: 105, browOutR: 70, browInL: 336, browPeakL: 334, browOutL: 300,
  alaR: 129, alaL: 358, mouthR: 61, mouthL: 291, irisR: 468, irisL: 473,
} as const;

export const MIDLINE = [10, 151, 9, 8, 168, 6, 164, 0, 13, 14, 17, 18, 200, 199, 175, 152];

const ring = (a: number[]) => a.map((v, i) => [v, a[(i + 1) % a.length]] as [number, number]);
const path = (a: number[]) => a.slice(1).map((v, i) => [a[i], v] as [number, number]);
const both = (e: [number, number][]) => [...e, ...e.map(([a, b]) => [MIRROR[a], MIRROR[b]] as [number, number])];

const EYE_R = [33, 246, 161, 160, 159, 158, 157, 173, 133, 155, 154, 153, 145, 144, 163, 7];
const BROW_R = [70, 63, 105, 66, 107, 55, 65, 52, 53, 46];
const OVAL_R = [10, 109, 67, 103, 54, 21, 162, 127, 234, 93, 132, 58, 172, 136, 150, 149, 176, 148, 152];
const LIPS_OUT = [61, 185, 40, 39, 37, 0, 267, 269, 270, 409, 291, 375, 321, 405, 314, 17, 84, 181, 91, 146];
const LIPS_IN = [78, 191, 80, 81, 82, 13, 312, 311, 310, 415, 308, 324, 318, 402, 317, 14, 87, 178, 88, 95];

export const CONTOURS: [number, number][] = [
  ...both(ring(EYE_R)), ...both(ring(BROW_R)), ...both(path(OVAL_R)), ...ring(LIPS_OUT), ...ring(LIPS_IN),
  ...path([168, 6, 197, 195, 5, 4, 1, 19, 94, 2]), ...both(path([2, 98, 64, 48, 129])),
];

export const MESH_EDGES: [number, number][] = (() => {
  const seen = new Set<number>();
  const out: [number, number][] = [];
  for (const f of CANONICAL.faces) for (const [a, b] of ring(f)) {
    const k = Math.min(a, b) * 1000 + Math.max(a, b);
    if (!seen.has(k)) { seen.add(k); out.push([a, b]); }
  }
  return out;
})();

const m = (a: number[]) => a.map((i) => MIRROR[i]);
export const POLY = {
  eyeR: EYE_R, eyeL: m(EYE_R), browR: BROW_R, browL: m(BROW_R), lips: LIPS_OUT,
  cheekR: [117, 118, 101, 36, 205, 187, 123, 116], cheekL: m([117, 118, 101, 36, 205, 187, 123, 116]),
  forehead: [67, 109, 10, 338, 297, 333, 299, 337, 151, 108, 69, 104],
  jawR: [234, 93, 132, 58, 172, 136, 150, 149, 176, 148, 152],
};

export const SYMMETRY_REGIONS: { id: string; label: string; points: number[] }[] = [
  { id: "eyes", label: "Eyes", points: EYE_R },
  { id: "brows", label: "Eyebrows", points: BROW_R },
  { id: "nose", label: "Nose", points: [6, 197, 195, 5, 4, 1, 2, 98, 64, 48, 129, 198, 209] },
  { id: "mouth", label: "Mouth", points: LIPS_OUT },
  { id: "cheeks", label: "Cheekbones", points: [116, 123, 50, 117, 118, 101, 147, 187, 205] },
  { id: "jaw", label: "Jaw", points: [132, 58, 172, 136, 150, 149, 176, 148, 152] },
];
