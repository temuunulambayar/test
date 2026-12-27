// End-to-end check against a production server: node e2e/run.mjs [baseUrl]
// Test photos are fetched on first run and stay in e2e/output, which is git-ignored.
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import assert from "node:assert/strict";
const { chromium } = createRequire(import.meta.url)("playwright");

// An optional second argument runs only the scenarios whose name contains it.
const base = process.argv[2] ?? "http://localhost:3000", only = process.argv[3] ?? "", out = "e2e/output";
await mkdir(out, { recursive: true });
const PHOTOS = { "portrait.jpg": "https://storage.googleapis.com/mediapipe-assets/portrait.jpg", "business.png": "https://storage.googleapis.com/mediapipe-assets/business-person.png" };
for (const [n, u] of Object.entries(PHOTOS)) await stat(`${out}/${n}`).catch(async () => { const r = await fetch(u); if (!r.ok) throw new Error(`${u} ${r.status}`); await writeFile(`${out}/${n}`, Buffer.from(await r.arrayBuffer())); });

const EXPECTED = /INFO: Created TensorFlow|XNNPACK|odml\.pa\.googleapis\.com/;
const browser = await chromium.launch();
const results = await Promise.allSettled([
  test("desktop analysis", { viewport: { width: 1440, height: 900 } }, async (p) => {
    await p.goto(`${base}/analyze`);
    await p.getByRole("button", { name: "Start analysis" }).click();
    assert(await p.getByText("Add a front photo to continue.").isVisible()); assert(await p.getByText("Confirm this to continue.").isVisible());
    await p.getByLabel("Front view file").setInputFiles({ name: "x.jpg", mimeType: "image/jpeg", buffer: Buffer.from("not an image") });
    await p.getByText("Use a JPG, PNG or WEBP image.").waitFor();
    await p.getByLabel("Front view file").setInputFiles(`${out}/business.png`);
    await p.getByRole("button", { name: "Remove front view" }).click();
    const frontZone = p.getByRole("region", { name: "Front view" }); await frontZone.getByText("Drop a photo or browse").waitFor();
    // Real drag and drop event
    const b64 = (await readFile(`${out}/portrait.jpg`)).toString("base64");
    const dt = await p.evaluateHandle((b) => { const d = new DataTransfer(); d.items.add(new File([Uint8Array.from(atob(b), (c) => c.charCodeAt(0))], "portrait.jpg", { type: "image/jpeg" })); return d; }, b64);
    await frontZone.getByText("Drop a photo or browse").dispatchEvent("drop", { dataTransfer: dt });
    await p.getByAltText("Front view preview").waitFor();
    // A front photo in the side slot must be refused, with an explanation.
    await p.getByLabel("Side view file").setInputFiles(`${out}/business.png`);
    await p.getByAltText("Side view preview").waitFor();
    await p.getByLabel("Report name").fill("E2E portrait"); await p.getByRole("checkbox").check();
    await p.getByRole("button", { name: "Start analysis" }).click();
    await p.getByText("This isn't a side view").waitFor({ timeout: 20000 });
    await p.screenshot({ path: `${out}/error.png`, fullPage: true });
    await p.getByRole("button", { name: "Remove side view" }).click();
    await p.getByRole("button", { name: "Start analysis" }).click();
    await p.getByText("Separating hair, skin and background").waitFor(); await p.waitForTimeout(900); await p.screenshot({ path: `${out}/scan.png` });
    await p.waitForURL("**/dashboard", { timeout: 20000 }); await p.waitForTimeout(1600);
    assert(await p.getByRole("heading", { name: "E2E portrait" }).isVisible()); await shot(p, "overview");
    await p.getByRole("button", { name: "Compare" }).click(); await p.getByRole("slider").press("ArrowRight");
    assert.equal(await p.getByRole("slider").getAttribute("aria-valuenow"), "54"); await p.getByRole("button", { name: "Annotated", exact: true }).click();
    const mesh = p.getByRole("button", { name: "Mesh" }); await mesh.click(); assert.equal(await mesh.getAttribute("aria-pressed"), "true");
    const [d] = await Promise.all([p.waitForEvent("download"), p.getByRole("button", { name: "Download PDF" }).click()]);
    await d.saveAs(`${out}/report.pdf`); assert((await stat(`${out}/report.pdf`)).size > 50000);
    await p.goto(`${base}/dashboard/measurements`); await p.getByPlaceholder("Search measurements").fill("zzz"); await p.getByRole("button", { name: "Clear filters" }).click();
    const [c] = await Promise.all([p.waitForEvent("download"), p.getByRole("button", { name: "CSV" }).click()]); await c.saveAs(`${out}/m.csv`);
    const csv = await readFile(`${out}/m.csv`, "utf8"); assert(/Eye spacing,1\.\d{4}/.test(csv)); assert(/Chin projection,,/.test(csv));
    await p.goto(`${base}/dashboard/history`); await p.getByText("E2E portrait").waitFor(); await p.waitForTimeout(500); await shot(p, "history");
    await p.getByRole("button", { name: /Delete report/ }).click(); await p.getByRole("button", { name: "Delete", exact: true }).click(); await p.getByText("Nothing saved yet").waitFor();
    await p.goto(`${base}/dashboard`); await p.getByText("No report open").waitFor(); await p.screenshot({ path: `${out}/empty.png` });
  }),
  test("report pages", { viewport: { width: 1440, height: 900 } }, async (p) => {
    await p.goto(`${base}/analyze`); await p.getByLabel("Front view file").setInputFiles(`${out}/portrait.jpg`); await p.getByAltText("Front view preview").waitFor();
    await p.getByRole("checkbox").check(); await p.getByRole("button", { name: "Start analysis" }).click(); await p.waitForURL("**/dashboard", { timeout: 20000 });
    for (const t of ["Analysis", "Measurements", "Recommendations", "Settings"]) { await p.getByRole("navigation", { name: "Report", exact: true }).getByRole("link", { name: t }).click(); await p.waitForURL(`**/${t.toLowerCase()}`); await p.waitForTimeout(900); await shot(p, t.toLowerCase()); }
    await p.goto(`${base}/dashboard/analysis#skin`); await p.waitForTimeout(1500); await shot(p, "skin");
    await p.goto(`${base}/dashboard/analysis?m=canthal-tilt#eyes`); await p.waitForTimeout(1800); await p.screenshot({ path: `${out}/eyes.png` });
    await p.goto(`${base}/report`); await p.getByRole("button", { name: "Print" }).waitFor(); await p.waitForTimeout(800); await shot(p, "print");
  }),
  test("mobile and sample", { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }, async (p) => {
    await p.goto(base); await p.waitForTimeout(1500); await noOverflow(p, "home"); await p.screenshot({ path: `${out}/m-home.png` });
    await p.getByRole("button", { name: "Open menu" }).click(); await p.getByRole("navigation", { name: "Mobile" }).getByRole("link", { name: "Methodology" }).click(); await p.waitForURL("**/methodology"); await noOverflow(p, "methodology");
    await p.goto(`${base}/analyze`); await p.waitForTimeout(500); await noOverflow(p, "analyze"); await shot(p, "m-analyze");
    await p.goto(base); await p.getByRole("button", { name: "Explore analysis" }).click(); await p.waitForURL("**/dashboard"); await p.waitForTimeout(1800); await noOverflow(p, "overview"); await shot(p, "m-overview");
    for (const t of ["analysis", "measurements", "recommendations", "settings", "history"]) { await p.goto(`${base}/dashboard/${t}`); await p.waitForTimeout(900); await noOverflow(p, t); if (t === "analysis" || t === "measurements") await shot(p, `m-${t}`); }
  }),
  test("unsaved report", {}, async (p) => {
    await p.goto(`${base}/analyze`); await p.getByLabel("Front view file").setInputFiles(`${out}/business.png`); await p.getByAltText("Front view preview").waitFor();
    await p.getByRole("switch").click(); await p.getByRole("checkbox").check(); await p.getByRole("button", { name: "Start analysis" }).click();
    await p.waitForURL("**/dashboard", { timeout: 20000 }); await p.getByText("not saved, disappears on reload").waitFor(); await shot(p, "overview-2");
    await p.reload(); await p.getByText("No report open").waitFor();
  }),
  test("German", { viewport: { width: 1440, height: 900 }, locale: "de-DE" }, async (p) => {
    // The browser language decides on the first visit, and every visible text must have a translation.
    const complete = (n) => german(p, n);
    await p.goto(base); await p.getByRole("heading", { name: "Versteh dein Gesicht." }).waitFor(); await complete("home"); await shot(p, "de-home");
    for (const u of ["/methodology", "/privacy", "/nope"]) { await p.goto(base + u); await p.waitForTimeout(400); await complete(u); }
    await p.goto(`${base}/analyze`); await p.getByLabel("Datei für die Frontansicht").setInputFiles(`${out}/portrait.jpg`); await p.getByAltText("Vorschau der Frontansicht").waitFor();
    await p.getByRole("checkbox").check(); await p.getByRole("button", { name: "Analyse starten" }).click(); await p.waitForURL("**/dashboard", { timeout: 20000 }); await p.waitForTimeout(1500);
    await complete("overview"); await shot(p, "de-overview");
    const [d] = await Promise.all([p.waitForEvent("download"), p.getByRole("button", { name: "PDF herunterladen" }).click()]); await d.saveAs(`${out}/bericht.pdf`); await complete("pdf");
    for (const u of ["analysis#symmetry", "analysis?m=canthal-tilt#eyes", "analysis#skin", "measurements", "recommendations", "settings", "history"]) { await p.goto(`${base}/dashboard/${u}`); await p.waitForTimeout(1000); await complete(u); await shot(p, `de-${u.replace(/\W+/g, "-")}`); }
    await p.goto(`${base}/dashboard/measurements`); await p.getByPlaceholder("Messwerte suchen").fill("Augenabstand"); await p.getByText("Augenabstand", { exact: true }).waitFor(); await p.getByPlaceholder("Messwerte suchen").fill("");
    const [c] = await Promise.all([p.waitForEvent("download"), p.getByRole("button", { name: "CSV" }).click()]); await c.saveAs(`${out}/de.csv`); assert(/Augenabstand;"1,\d{4}"/.test(await readFile(`${out}/de.csv`, "utf8"))); await complete("csv");
    await p.goto(`${base}/report`); await p.getByRole("button", { name: "Drucken" }).waitFor(); await complete("print"); await shot(p, "de-print");
    // Switching is immediate, applies to the same saved report and survives a reload.
    await p.goto(`${base}/dashboard`); await p.getByRole("button", { name: "English" }).click(); await p.getByRole("link", { name: "Overview" }).first().waitFor(); await p.reload(); await p.getByRole("link", { name: "Overview" }).first().waitFor();
  }, [/404/]),
  test("German mobile", { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }, async (p) => {
    // Starts in English here, so this also covers switching by hand.
    await p.goto(base); await p.getByRole("button", { name: "Deutsch" }).click(); await p.getByText("Versteh dein Gesicht.").waitFor(); await german(p, "home"); await p.screenshot({ path: `${out}/de-m-home.png` });
    await p.getByRole("button", { name: "Beispiel ansehen" }).click(); await p.waitForURL("**/dashboard"); await p.waitForTimeout(1500); await german(p, "sample"); await shot(p, "de-m-dashboard");
    for (const u of ["/analyze", "/methodology", "/dashboard/analysis", "/dashboard/measurements", "/dashboard/recommendations", "/dashboard/settings", "/report"]) { await p.goto(base + u); await p.waitForTimeout(700); await german(p, u); if (u === "/dashboard/settings" || u === "/analyze") await shot(p, `de-m${u.replace(/\W/g, "-")}`); }
  }, [/404/]),
  test("links and landing", {}, async (p) => {
    await p.goto(base); const seen = new Set(), queue = ["/"];
    while (queue.length) { const u = queue.pop(); if (seen.has(u)) continue; seen.add(u); const r = await p.goto(base + u); assert.equal(r.status(), 200, u); await p.waitForTimeout(150); for (const h of await p.$$eval("a[href^='/']", (a) => a.map((x) => x.getAttribute("href")))) { const [path, hash] = h.split("#"); if (hash && !h.startsWith("/dashboard") && path === u) assert(await p.$(`#${hash}`), h); queue.push(path || "/"); } }
    assert(seen.size >= 9, [...seen].join()); const r = await p.goto(`${base}/nope`); assert.equal(r.status(), 404);
    await p.setViewportSize({ width: 1440, height: 900 }); await p.goto(base); await p.waitForTimeout(1200); await shot(p, "home");
  }, [/404/]),
]);
await browser.close();
let bad = 0; for (const r of results) { if (r.status === "rejected") { bad++; console.error("FAIL", r.reason?.message ?? r.reason); } else console.log("ok  ", r.value); }
process.exit(bad ? 1 : 0);

// Model start-up notes, and MediaPipe usage logs being refused by our own policy.
async function test(name, opts, fn, allow = []) {
  if (!name.includes(only)) return `${name} (skipped)`;
  const t = Date.now(), ctx = await browser.newContext(opts), p = (ctx.setDefaultTimeout(8000), await ctx.newPage()), errs = [], ext = [];
  p.on("console", (m) => { if (m.type() === "error" && !EXPECTED.test(m.text()) && !allow.some((a) => a.test(m.text()))) errs.push(m.text().slice(0, 300)); });
  p.on("pageerror", (e) => errs.push(e.message));
  p.on("requestfinished", (r) => { if (!r.url().startsWith(base) && !/^(blob|data):/.test(r.url())) ext.push(r.url()); });
  p.on("request", (r) => { if (r.method() !== "GET" && !EXPECTED.test(r.url())) ext.push(`${r.method()} ${r.url()}`); });
  try { await fn(p); } catch (e) { await p.screenshot({ path: `${out}/fail-${name.replace(/\W+/g, "-")}.png` }); throw new Error(`${name}: ${e.message}\nconsole: ${errs.join("\n")}`); }
  finally { await ctx.close(); }
  assert.deepEqual(ext, [], `${name}: outbound requests`); assert.deepEqual(errs, [], `${name}: console errors`);
  return `${name} (${((Date.now() - t) / 1000).toFixed(1)}s)`;
}
/** Every text shown so far has a translation, and nothing is cut off. */
async function german(p, n) { const m = await p.evaluate(() => [...window.__missing]); assert.deepEqual(m, [], `${n}: untranslated`); assert.equal(await p.evaluate(() => document.documentElement.lang), "de", n); await noOverflow(p, `de ${n}`); }
async function noOverflow(p, n) { const o = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); assert(o <= 0, `${n} overflows by ${o}px`); }
async function shot(p, n) { const H = await p.evaluate(() => document.body.scrollHeight); for (let y = 0; y < H; y += 600) { await p.evaluate((v) => scrollTo({ top: v, behavior: "instant" }), y); await p.waitForTimeout(90); } await p.waitForTimeout(900); await p.evaluate(() => scrollTo({ top: 0, behavior: "instant" })); await p.waitForTimeout(150); await p.screenshot({ path: `${out}/${n}.png`, fullPage: true }); }
