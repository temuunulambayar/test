// Dünne WebGL2-Schicht: Programme, Instanz-Batches, Texturen, Framebuffer.
export function createGL(canvas) {
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: 'high-performance', stencil: false, depth: false });
  if (!gl) return null;
  gl.hdr = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
  gl.getExtension('OES_texture_float_linear');
  gl.aniso = gl.getExtension('EXT_texture_filter_anisotropic');
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  return gl;
}

export function program(gl, vs, fs) {
  const p = gl.createProgram();
  const sh = [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].map(([t, src]) => { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); return s; });
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    const log = sh.map((s) => gl.getShaderInfoLog(s)).join('\n') + gl.getProgramInfoLog(p);
    throw new Error('Shader: ' + log);
  }
  const u = {};
  const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name.replace('[0]', '')] = gl.getUniformLocation(p, a.name); }
  return { p, u };
}

/** Instanz-Batch: statisches Gitter + dynamischer Float-Puffer (vec4-Attribute). */
export class Batch {
  constructor(gl, mesh, index, vec4s, cap = 256) {
    this.gl = gl; this.vec4s = vec4s; this.stride = vec4s * 4; this.count = 0;
    this.data = new Float32Array(cap * this.stride);
    this.vao = gl.createVertexArray(); gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, mesh, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW);
    this.n = index.length;
    this.buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.buf); gl.bufferData(gl.ARRAY_BUFFER, this.data.byteLength, gl.DYNAMIC_DRAW);
    for (let i = 0; i < vec4s; i++) { gl.enableVertexAttribArray(i + 1); gl.vertexAttribPointer(i + 1, 4, gl.FLOAT, false, this.stride * 4, i * 16); gl.vertexAttribDivisor(i + 1, 1); }
    gl.bindVertexArray(null);
  }
  /** Liefert den Schreib-Offset für eine neue Instanz. */
  next() {
    if ((this.count + 1) * this.stride > this.data.length) { const d = new Float32Array(this.data.length * 2); d.set(this.data); this.data = d; this.grow = true; }
    return this.count++ * this.stride;
  }
  push(...v) { const o = this.next(); this.data.set(v, o); }
  flush() {
    const { gl } = this; if (!this.count) return;
    gl.bindVertexArray(this.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
    if (this.grow) { gl.bufferData(gl.ARRAY_BUFFER, this.data.byteLength, gl.DYNAMIC_DRAW); this.grow = false; }
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.data, 0, this.count * this.stride);
    gl.drawElementsInstanced(gl.TRIANGLES, this.n, gl.UNSIGNED_SHORT, 0, this.count);
    this.count = 0;
  }
}

export function grid(nx, ny, x0, x1, y0, y1) {
  const v = [], ix = [];
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) v.push(x0 + ((x1 - x0) * i) / nx, y0 + ((y1 - y0) * j) / ny);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1; ix.push(a, b, c, b, d, c); }
  return [new Float32Array(v), new Uint16Array(ix)];
}

export function texArray(gl, w, h, layers) {
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, t);
  const lv = Math.floor(Math.log2(Math.max(w, h))) - 2;
  gl.texStorage3D(gl.TEXTURE_2D_ARRAY, lv, gl.RGBA8, w, h, layers);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  if (gl.aniso) gl.texParameterf(gl.TEXTURE_2D_ARRAY, gl.aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4);
  return t;
}
export function setLayer(gl, tex, w, h, layer, px) {
  gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex);
  gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, layer, w, h, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
}
/** Einzelne Ebene samt Mipmaps nachladen, ohne das ganze Feld neu zu berechnen */
export function setMips(gl, tex, w, h, layer, px) {
  gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex); const lv = Math.floor(Math.log2(Math.max(w, h))) - 2;
  for (let l = 0; l < lv; l++) {
    gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, l, 0, 0, layer, w, h, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); const W = w >> 1, H = h >> 1, q = new Uint8Array(W * H * 4);
    for (let y = 0, o = 0; y < H; y++) for (let x = 0; x < W; x++) { const a = (y * 2 * w + x * 2) * 4, b = a + w * 4; for (let k = 0; k < 4; k++, o++) q[o] = (px[a + k] + px[a + 4 + k] + px[b + k] + px[b + 4 + k] + 2) >> 2; }
    px = q; w = W; h = H;
  }
}
export function tex2d(gl, canvas) {
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return t;
}
export function fbo(gl, w, h, hdr) {
  const mk = (hd) => {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    if (hd) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    return { t, f, w, h, ok: gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE };
  };
  let r = mk(hdr);
  if (!r.ok) { gl.deleteTexture(r.t); gl.deleteFramebuffer(r.f); r = mk(false); }
  return r;
}
export function freeFbo(gl, f) { if (f) { gl.deleteTexture(f.t); gl.deleteFramebuffer(f.f); } }
