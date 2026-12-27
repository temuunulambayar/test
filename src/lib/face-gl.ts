"use client";
import { mean, rotationFromPose } from "./engine/geometry";
import { CANONICAL } from "./engine/landmarks";
import { SAMPLE_POSES, SAMPLE_SIZE, SAMPLE_VERTICES } from "./engine/sample";
import type { Pose } from "./engine/types";

type Mesh = { v: number[][]; f: number[][] };

/** One step of Loop subdivision, with boundary rules so the open edge stays smooth. */
function loop({ v, f }: Mesh): Mesh {
  const edge = new Map<string, { a: number; b: number; opp: number[]; id: number }>();
  const nb = v.map(() => new Set<number>()), rim = v.map(() => [] as number[]);
  const key = (a: number, b: number) => (a < b ? `${a}_${b}` : `${b}_${a}`);
  for (const t of f) for (let i = 0; i < 3; i++) {
    const a = t[i], b = t[(i + 1) % 3], c = t[(i + 2) % 3], k = key(a, b);
    nb[a].add(b); nb[b].add(a);
    const e = edge.get(k); if (e) e.opp.push(c); else edge.set(k, { a, b, opp: [c], id: 0 });
  }
  const out: number[][] = []; const mix = (p: [number, number][]) => [0, 1, 2].map((k) => p.reduce((s, [i, w]) => s + v[i][k] * w, 0));
  for (const e of edge.values()) if (e.opp.length < 2) { rim[e.a].push(e.b); rim[e.b].push(e.a); }
  v.forEach((_, i) => {
    if (rim[i].length === 2) return out.push(mix([[i, 0.75], [rim[i][0], 0.125], [rim[i][1], 0.125]]));
    const n = nb[i].size, b = n > 3 ? 3 / (8 * n) : 3 / 16;
    out.push(mix([[i, 1 - n * b], ...[...nb[i]].map((j) => [j, b] as [number, number])]));
  });
  for (const e of edge.values()) {
    e.id = out.length;
    out.push(e.opp.length === 2 ? mix([[e.a, 0.375], [e.b, 0.375], [e.opp[0], 0.125], [e.opp[1], 0.125]]) : mix([[e.a, 0.5], [e.b, 0.5]]));
  }
  const g = (a: number, b: number) => edge.get(key(a, b))!.id;
  return { v: out, f: f.flatMap(([a, b, c]) => [[a, g(a, b), g(c, a)], [b, g(b, c), g(a, b)], [c, g(c, a), g(b, c)], [g(a, b), g(b, c), g(c, a)]]) };
}

/** Subdivision shrinks the surface. Pushing the input out first keeps it on the landmarks. */
function smoothMesh(verts: number[][]): Mesh {
  const twice = (v: number[][]) => loop(loop({ v, f: CANONICAL.faces }));
  let v = verts;
  for (let i = 0; i < 2; i++) { const s = twice(v).v; v = v.map((p, j) => p.map((c, k) => c + verts[j][k] - s[j][k])); }
  return twice(v);
}

const VS = `attribute vec3 p; attribute vec3 n; attribute float e; uniform mat3 R; uniform vec3 S; uniform vec2 C; varying vec3 N; varying float E; varying vec2 Q;
void main(){ vec3 q=R*p; N=R*n; E=e; Q=vec2(C.x+q.x*S.x, C.y+q.y*S.y); gl_Position=vec4(Q, -q.z*S.z, 1.); }`;
const FS = `precision highp float; varying vec3 N; varying float E; varying vec2 Q; uniform float scan; uniform vec3 key;
void main(){ vec3 n=normalize(N); if(!gl_FrontFacing) discard;
 float k=max(0.,dot(n,normalize(key))), f=max(0.,dot(n,normalize(vec3(.8,.15,.35)))), t=max(0.,dot(n,vec3(0.,.95,.3)));
 float rim=pow(1.-max(0.,n.z),2.6); vec3 h=normalize(normalize(key)+vec3(0.,0.,1.)); float sp=pow(max(0.,dot(n,h)),38.);
 vec3 c=vec3(.018,.021,.030)+vec3(.50,.53,.60)*pow(k,1.35)+vec3(.075,.105,.21)*f+vec3(.05,.06,.09)*t+vec3(.16,.26,.62)*rim*.75+vec3(.30,.33,.38)*sp*.55;
 float d=Q.y-scan; c+=vec3(.20,.36,1.)*(exp(-abs(d)*70.)*.8+(d>0.?exp(-d*9.)*.16:0.));
 float a=smoothstep(0.,1.,E); c=pow(c,vec3(.80)); gl_FragColor=vec4(c*a,a); }`;

export interface FaceRenderer { draw: (o: { rotation: number[]; scale: number; cx: number; cy: number; scan?: number }) => void; dispose: () => void }

/** Renders the sample face. `scale` is CSS pixels per centimetre; cx and cy are the face centre as a fraction of the canvas. */
export function createFaceRenderer(canvas: HTMLCanvasElement, vertices = SAMPLE_VERTICES): FaceRenderer | null {
  const gl = canvas.getContext("webgl", { antialias: true, premultipliedAlpha: true, alpha: true, preserveDrawingBuffer: true });
  if (!gl) return null;
  const { v, f } = smoothMesh(vertices);
  const mz = mean(vertices.map((p) => p[2]).concat(Array(10).fill(3.9))) * 0.5;
  const n = v.map(() => [0, 0, 0]);
  for (const [a, b, c] of f) {
    const u = [0, 1, 2].map((k) => v[b][k] - v[a][k]), w = [0, 1, 2].map((k) => v[c][k] - v[a][k]);
    const x = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    for (const i of [a, b, c]) for (let k = 0; k < 3; k++) n[i][k] += x[k];
  }
  // Rings from the open edge, used to dissolve the mask's border into the background.
  const count = new Map<string, number>(), rings = new Float32Array(v.length).fill(99);
  for (const t of f) for (let i = 0; i < 3; i++) { const a = t[i], b = t[(i + 1) % 3], k = a < b ? `${a}_${b}` : `${b}_${a}`; count.set(k, (count.get(k) ?? 0) + 1); }
  for (const [k, c] of count) if (c === 1) {
    const ab = k.split("_").map(Number);
    if (Math.hypot(v[ab[0]][0], v[ab[0]][1] + 0.5) > 6) for (const i of ab) rings[i] = 0; // outer rim only
  }
  for (let r = 0; r < 7; r++) for (const t of f) { const m = Math.min(rings[t[0]], rings[t[1]], rings[t[2]]); if (m === r) for (const i of t) rings[i] = Math.min(rings[i], r + 1); }

  const sh = (t: number, s: string) => { const o = gl.createShader(t)!; gl.shaderSource(o, s); gl.compileShader(o); return o; };
  const pr = gl.createProgram()!; gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null;
  gl.useProgram(pr);
  const attr = (name: string, data: Float32Array, size: number) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); const l = gl.getAttribLocation(pr, name); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, size, gl.FLOAT, false, 0, 0); };
  attr("p", new Float32Array(v.flatMap(([x, y, z]) => [x, y, z - mz])), 3);
  attr("n", new Float32Array(n.flat()), 3);
  attr("e", rings.map((r) => Math.min(1, r / 7)), 1);
  const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
  const idx = new Uint16Array(f.flat()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
  const U = (s: string) => gl.getUniformLocation(pr, s);
  const [uR, uS, uC, uScan, uKey] = ["R", "S", "C", "scan", "key"].map(U);
  gl.enable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  return {
    draw({ rotation: r, scale, cx, cy, scan = 9 }) {
      const dpr = canvas.width / (canvas.clientWidth || canvas.width), w = canvas.width / dpr, h = canvas.height / dpr;
      gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniformMatrix3fv(uR, false, [r[0], r[3], r[6], r[1], r[4], r[7], r[2], r[5], r[8]]);
      gl.uniform3f(uS, (2 * scale) / w, (2 * scale) / h, 0.04); gl.uniform2f(uC, 2 * cx - 1, 1 - 2 * cy);
      gl.uniform1f(uScan, scan); gl.uniform3f(uKey, -0.62, 0.55, 0.62);
      gl.drawElements(gl.TRIANGLES, idx.length, gl.UNSIGNED_SHORT, 0);
    },
    dispose() { gl.getExtension("WEBGL_lose_context")?.loseContext(); },
  };
}

/** Still images of the sample face that line up exactly with `sampleView` landmarks. */
export function renderSample(): { front: string; profile: string } {
  const { width, height, scale, cy } = SAMPLE_SIZE;
  const gl = document.createElement("canvas"); gl.width = width; gl.height = height;
  const r = createFaceRenderer(gl);
  const shot = (pose: Pose, shift: number) => {
    const c = document.createElement("canvas"); c.width = width; c.height = height;
    const g = c.getContext("2d")!;
    const bg = g.createRadialGradient(width * 0.5, height * 0.42, 60, width * 0.5, height * 0.5, height * 0.75);
    bg.addColorStop(0, "#1b202c"); bg.addColorStop(1, "#090a0e"); g.fillStyle = bg; g.fillRect(0, 0, width, height);
    if (r) { r.draw({ rotation: rotationFromPose(pose), scale, cx: 0.5 + shift, cy }); g.drawImage(gl, 0, 0); }
    return c.toDataURL("image/jpeg", 0.9);
  };
  const out = { front: shot(SAMPLE_POSES.front, 0), profile: shot(SAMPLE_POSES.profile, -0.04) };
  r?.dispose();
  return out;
}
