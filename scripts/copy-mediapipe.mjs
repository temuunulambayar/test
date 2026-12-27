// Self-hosts the MediaPipe WASM runtime so the browser never contacts a third party.
import { cp, mkdir, access } from "node:fs/promises";
const src = "node_modules/@mediapipe/tasks-vision/wasm";
const dst = "public/mediapipe";
await mkdir(dst, { recursive: true });
for (const f of ["vision_wasm_internal.js", "vision_wasm_internal.wasm"]) {
  await cp(`${src}/${f}`, `${dst}/${f}`);
}
for (const m of ["face_landmarker.task", "selfie_multiclass.tflite"]) {
  await access(`public/models/${m}`).catch(() => {
    throw new Error(`Missing public/models/${m} — see README.md`);
  });
}
