"use client";
import { create } from "zustand";
import * as db from "./db";
import { sampleReport } from "./engine/sample";
import type { Report } from "./engine/types";

export type OverlayId = "points" | "mesh" | "contours" | "horizontal" | "vertical" | "thirds" | "axis" | "spots";
export interface Settings { keepHistory: boolean; retentionDays: number; overlays: Record<OverlayId, boolean> }

export const DEFAULTS: Settings = {
  keepHistory: true, retentionDays: 0,
  overlays: { points: true, mesh: false, contours: true, horizontal: false, vertical: false, thirds: true, axis: true, spots: false },
};
const KEY = "faceframe:settings", LAST = "faceframe:last";
const ls = { get: (k: string) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k: string, v: string | null) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { /* storage blocked */ } } };

function readSettings(): Settings {
  try {
    const s = JSON.parse(ls.get(KEY) ?? "{}");
    return { keepHistory: typeof s.keepHistory === "boolean" ? s.keepHistory : DEFAULTS.keepHistory, retentionDays: [0, 7, 30, 90].includes(s.retentionDays) ? s.retentionDays : 0, overlays: { ...DEFAULTS.overlays, ...s.overlays } };
  } catch { return DEFAULTS; }
}

interface State {
  status: "loading" | "empty" | "ready";
  report: Report | null;
  front: string | null;
  profile: string | null;
  /** True when the open report exists only in memory. */
  unsaved: boolean;
  settings: Settings;
  overlays: Record<OverlayId, boolean>;
  hydrate: () => Promise<void>;
  open: (report: Report, front: Blob, profile: Blob | null, keep: boolean) => Promise<void>;
  openStored: (id: string) => Promise<boolean>;
  openSample: () => Promise<void>;
  rename: (label: string) => Promise<void>;
  remove: (id: string) => Promise<void>;
  clearAll: () => Promise<void>;
  setSettings: (s: Partial<Settings>) => void;
  toggle: (id: OverlayId) => void;
}

let hydrating: Promise<void> | null = null;

export const useApp = create<State>((set, get) => {
  const release = () => { for (const u of [get().front, get().profile]) if (u?.startsWith("blob:")) URL.revokeObjectURL(u); };
  const show = (report: Report, front: string, profile: string | null, unsaved: boolean) => { release(); set({ status: "ready", report, front, profile, unsaved }); };
  const close = () => { release(); ls.set(LAST, null); set({ status: "empty", report: null, front: null, profile: null, unsaved: false }); };
  return {
    status: "loading", report: null, front: null, profile: null, unsaved: false, settings: DEFAULTS, overlays: DEFAULTS.overlays,
    hydrate: () => (hydrating ??= (async () => {
      const settings = readSettings();
      set({ settings, overlays: { ...settings.overlays } });
      await db.purge(settings.retentionDays).catch(() => {});
      if (get().report) return;
      const last = ls.get(LAST);
      if (last === "sample") return get().openSample();
      if (last && (await get().openStored(last))) return;
      if (!get().report) set({ status: "empty" });
    })()),
    open: async (report, front, profile, keep) => {
      let saved = false;
      if (keep) try { await db.saveReport({ id: report.id, createdAt: report.createdAt, report, front, profile }); saved = true; } catch { /* private mode or full disk: stay in memory */ }
      ls.set(LAST, saved ? report.id : null);
      show(report, URL.createObjectURL(front), profile && URL.createObjectURL(profile), !saved);
    },
    openStored: async (id) => {
      const s = await db.getReport(id).catch(() => undefined);
      if (!s) return false;
      ls.set(LAST, id);
      show(s.report, URL.createObjectURL(s.front), s.profile && URL.createObjectURL(s.profile), false);
      return true;
    },
    openSample: async () => {
      const { renderSample } = await import("./face-gl");
      const img = renderSample();
      ls.set(LAST, "sample");
      show(sampleReport(), img.front, img.profile, false);
    },
    rename: async (label) => {
      const r = get().report; if (!r || r.sample) return;
      const report = { ...r, label }; set({ report });
      const s = await db.getReport(r.id).catch(() => undefined);
      if (s) await db.saveReport({ ...s, report });
    },
    remove: async (id) => { await db.deleteReport(id); if (get().report?.id === id) close(); },
    clearAll: async () => { await db.clearReports(); close(); },
    setSettings: (s) => { const settings = { ...get().settings, ...s }; ls.set(KEY, JSON.stringify(settings)); set({ settings, ...(s.overlays ? { overlays: { ...s.overlays } } : {}) }); },
    toggle: (id) => set({ overlays: { ...get().overlays, [id]: !get().overlays[id] } }),
  };
});
