import { clamp, mean } from "./geometry";
import { L, POLY } from "./landmarks";
import type { ImageStats, Pt3 } from "./types";

/** Class indices of the selfie multiclass model. */
export const SEG = { background: 0, hair: 1, body: 2, face: 3, clothes: 4, other: 5 } as const;
export interface Mask { width: number; height: number; data: Uint8Array }

/** Working face width. Statistics are comparable between photos because every face is measured at this size. */
const WORK_W = 320;

function boxBlur(src: Float32Array, w: number, h: number, r: number, passes = 2): Float32Array {
  let a = Float32Array.from(src), b = new Float32Array(src.length);
  for (let k = 0; k < passes; k++) {
    for (let axis = 0; axis < 2; axis++) {
      const [n, m, step, line] = axis ? [w, h, w, 1] : [h, w, 1, w];
      for (let i = 0; i < n; i++) {
        const o = i * line;
        let s = 0;
        for (let j = -r; j <= r; j++) s += a[o + clamp(j, 0, m - 1) * step];
        for (let j = 0; j < m; j++) {
          b[o + j * step] = s / (2 * r + 1);
          s += a[o + Math.min(m - 1, j + r + 1) * step] - a[o + Math.max(0, j - r) * step];
        }
      }
      [a, b] = [b, a];
    }
  }
  return a;
}

const lin = Float32Array.from({ length: 256 }, (_, i) => { const c = i / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
function toLab(r: number, g: number, b: number) {
  const R = lin[r], G = lin[g], B = lin[b];
  const X = f((0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.9505), Y = f(0.2126 * R + 0.7152 * G + 0.0722 * B), Z = f((0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.089);
  return [116 * Y - 16, 500 * (X - Y), 200 * (Y - Z)];
}

function polygonMask(polys: number[][][], w: number, h: number): Uint8Array {
  const out = new Uint8Array(w * h);
  for (const poly of polys) {
    const ys = poly.map((p) => p[1]);
    for (let y = Math.max(0, Math.floor(Math.min(...ys))); y <= Math.min(h - 1, Math.ceil(Math.max(...ys))); y++) {
      const xs: number[] = [];
      poly.forEach((a, i) => {
        const b = poly[(i + 1) % poly.length];
        if (a[1] > y !== b[1] > y) xs.push(a[0] + ((y - a[1]) / (b[1] - a[1])) * (b[0] - a[0]));
      });
      xs.sort((p, q) => p - q);
      for (let i = 0; i + 1 < xs.length; i += 2) for (let x = Math.max(0, Math.ceil(xs[i])); x <= Math.min(w - 1, xs[i + 1]); x++) out[y * w + x] = 1;
    }
  }
  return out;
}

export function scaleForStats(landmarks: Pt3[], width: number) {
  const faceW = Math.abs(landmarks[L.cheekL][0] - landmarks[L.cheekR][0]) * width;
  return { faceW, scale: Math.min(1, WORK_W / faceW) };
}

/** `img` is the crop scaled by `scaleForStats`; landmarks are normalised to it. */
export function imageStats(img: { data: Uint8ClampedArray; width: number; height: number }, lm: Pt3[], mask: Mask | null, faceWidthPx: number): ImageStats {
  const { width: w, height: h, data } = img;
  const n = w * h;
  const lum = new Float32Array(n), A = new Float32Array(n), B = new Float32Array(n), Ls = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const r = data[i * 4], g = data[i * 4 + 1], b = data[i * 4 + 2];
    lum[i] = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    const l = toLab(r, g, b); Ls[i] = l[0]; A[i] = l[1]; B[i] = l[2];
  }
  const px = (idx: number[]) => idx.map((i) => [lm[i][0] * w, lm[i][1] * h]);
  const isSkin = (i: number) => {
    if (!mask) return true;
    const mx = Math.min(mask.width - 1, Math.floor(((i % w) / w) * mask.width)), my = Math.min(mask.height - 1, Math.floor((Math.floor(i / w) / h) * mask.height));
    return mask.data[my * mask.width + mx] === SEG.face;
  };
  const collect = (polys: number[][]) => {
    const m = polygonMask(polys.map(px), w, h); const out: number[] = []; let total = 0;
    for (let i = 0; i < n; i++) if (m[i]) { total++; if (isSkin(i)) out.push(i); }
    return { idx: out, total };
  };
  const cR = collect([POLY.cheekR]), cL = collect([POLY.cheekL]), fh = collect([POLY.forehead]);
  const skin = [...cR.idx, ...cL.idx, ...fh.idx];
  const total = cR.total + cL.total + fh.total;

  // Sharpness: Laplacian energy around the eyes, where every in-focus photo has fine detail, relative to local contrast.
  const em = polygonMask([POLY.eyeR, POLY.eyeL, POLY.browR, POLY.browL].map(px), w, h);
  let le = 0, lv = 0, ln = 0; const mu = mean(Array.from(em).flatMap((v, i) => (v ? [lum[i]] : [])));
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x; if (!em[i]) continue;
    le += (4 * lum[i] - lum[i - 1] - lum[i + 1] - lum[i - w] - lum[i + w]) ** 2; lv += (lum[i] - mu) ** 2; ln++;
  }
  const sharpness = ln && lv ? (100 * Math.sqrt(le / ln)) / Math.sqrt(lv / ln) : 0;

  const avg = (idx: number[], a: Float32Array) => mean(idx.map((i) => a[i]));
  const brightness = skin.length ? avg(skin, Ls) : avg(Array.from({ length: n }, (_, i) => i), Ls);
  const clipped = skin.length ? (100 * skin.filter((i) => Math.max(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]) >= 254 || lum[i] < 6).length) / skin.length : 0;
  const lightingDifference = cR.idx.length > 50 && cL.idx.length > 50 ? Math.abs(avg(cR.idx, Ls) - avg(cL.idx, Ls)) : 0;
  const skinCoverage = total ? skin.length / total : 0;

  let texture: number | null = null, colorVariation: number | null = null;
  const spots: ImageStats["spots"] = [];
  // Below roughly this size, pores and blemishes are smaller than a pixel.
  if (faceWidthPx >= 180 && skinCoverage > 0.5) {
    const fine = boxBlur(Ls, w, h, 1, 1), coarse = boxBlur(Ls, w, h, 4);
    texture = Math.sqrt(mean(skin.map((i) => (fine[i] - coarse[i]) ** 2)));
    const la = boxBlur(A, w, h, 7), lb = boxBlur(B, w, h, 7);
    const ma = avg(skin, la), mb = avg(skin, lb);
    colorVariation = Math.sqrt(mean(skin.map((i) => (la[i] - ma) ** 2 + (lb[i] - mb) ** 2)));

    // Spots: small areas clearly redder or darker than the skin right around them.
    const inSkin = new Uint8Array(n); skin.forEach((i) => (inSkin[i] = 1));
    const a1 = boxBlur(A, w, h, 1), a2 = boxBlur(A, w, h, 7), l1 = boxBlur(Ls, w, h, 1), l2 = boxBlur(Ls, w, h, 7);
    const s = new Float32Array(n);
    for (const i of skin) s[i] = Math.max((a1[i] - a2[i]) / 3.2, (l2[i] - l1[i]) / 6);
    for (const i of skin) {
      if (s[i] < 1) continue;
      const x = i % w, y = Math.floor(i / w); let peak = true, edge = false;
      for (let dy = -6; dy <= 6 && peak; dy++) for (let dx = -6; dx <= 6; dx++) {
        const j = i + dy * w + dx; if (j < 0 || j >= n) continue;
        if (!inSkin[j] && Math.abs(dx) < 4 && Math.abs(dy) < 4) edge = true;
        if (s[j] > s[i] || (s[j] === s[i] && j < i)) { peak = false; break; }
      }
      if (peak && !edge) spots.push({ x: x / w, y: y / h, r: 7 / w });
    }
  }
  return { faceWidthPx: Math.round(faceWidthPx), sharpness, brightness, clipped, lightingDifference, texture, colorVariation, skinCoverage, spots };
}
