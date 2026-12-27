# FACEFRAME AI

Facial analysis that runs entirely in the browser. It detects 478 landmarks, takes 44 documented measurements, and shows them on the photo, in a dashboard and in a PDF.

## Run it

Needs Node 20 or newer.

```bash
npm install
npm run dev        # http://localhost:3000
npm run build && npm start
```

| Check | Command |
| --- | --- |
| Types | `npm run typecheck` |
| Engine tests | `npm test` |
| End-to-end (needs Playwright, and `npm start` running) | `npm run test:e2e` |

## How it works

| Part | Where |
| --- | --- |
| Detection pipeline: decode, landmarks, crop, segmentation | `src/lib/engine/detect.ts` |
| Measurement definitions, also used for the Methodology page | `src/lib/engine/metrics.ts` |
| Scoring, confidence, hairline, photo quality | `src/lib/engine/analyze.ts` |
| Light, sharpness and skin statistics | `src/lib/engine/image-stats.ts` |
| Recommendation rules | `src/lib/engine/recommendations.ts` |
| Computer-generated sample face | `src/lib/engine/sample.ts`, `src/lib/face-gl.ts` |
| Report history (IndexedDB) | `src/lib/db.ts` |

`analyze()` is a pure function, so the same input always gives the same report. To add a measurement, add one entry to `METRICS`. It then appears in the dashboard, PDF, CSV and Methodology page.

## Privacy

There is no backend. Photos never leave the device. `next.config.ts` sets a content security policy with `connect-src 'self'`, and `layout.tsx` repeats that rule as a meta tag. **Don't remove it:** `@mediapipe/tasks-vision` tries to send usage logs to `odml.pa.googleapis.com`, and this rule is what stops it. The blocked attempt shows up as a browser console message, which is expected.

If you add analytics or an external API, update the Privacy page as well.

## Limits

- Scores show closeness to a reference, not attractiveness. Front-view references are medians from Labeled Faces in the Wild (LFW), which is mostly news photos of men with lighter skin, so they don't represent everyone. Side-view references come from MediaPipe's average-face mesh with hand-chosen tolerances. Before commercial use, replace LFW with a licensed, balanced set.
- Camera distance changes proportions and can't be detected.
- Side views work best when the detector sees a turn of 60° or more. An exact 90° profile sometimes isn't detected.

## Recalibrating

`src/data/reference.json` holds only medians and spreads. To rebuild it from another photo set (one folder per person, needs Playwright):

```bash
node scripts/calibrate.mjs path/to/photos 5000
```

## Models

`public/models` holds two MediaPipe models from Google: Face Landmarker (float16, v1) and Selfie Multiclass Segmentation (256×256, float32, v1). The mesh in `src/data/canonical-face.json` is derived from MediaPipe's `canonical_face_model.obj`. MediaPipe is licensed under Apache 2.0. Check the model cards before commercial use.

## Languages

The app is available in German and English. The browser language decides on the first visit, and the DE/EN switch in the header or in Settings changes it at any time. The choice is stored in local storage.

English source text is the key: write `t("English text")` in client components (with `useLang()` so they update) or `<T>English text</T>` in server components, and add the German text to `src/lib/de.ts`. `{}` in a key stands for an inserted value. Reports are stored in English and translated when shown, so saved reports switch language too. The unit tests and the end-to-end tests fail if a translation is missing.
