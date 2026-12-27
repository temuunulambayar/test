import { openDB, type DBSchema } from "idb";
import type { Report } from "./engine/types";

export interface Stored { id: string; createdAt: number; report: Report; front: Blob; profile: Blob | null }
interface Schema extends DBSchema { reports: { key: string; value: Stored; indexes: { createdAt: number } } }

const db = () => openDB<Schema>("faceframe", 1, { upgrade(d) { d.createObjectStore("reports", { keyPath: "id" }).createIndex("createdAt", "createdAt"); } });

export const saveReport = async (s: Stored) => { await (await db()).put("reports", s); };
export const getReport = async (id: string) => (await db()).get("reports", id);
export const listReports = async () => (await (await db()).getAllFromIndex("reports", "createdAt")).reverse();
export const deleteReport = async (id: string) => { await (await db()).delete("reports", id); };
export const clearReports = async () => { await (await db()).clear("reports"); };

/** Deletes reports older than the retention period. Runs whenever the app opens. */
export async function purge(days: number) {
  if (!days) return;
  const d = await db();
  const tx = d.transaction("reports", "readwrite");
  for (let c = await tx.store.index("createdAt").openCursor(IDBKeyRange.upperBound(Date.now() - days * 864e5)); c; c = await c.continue()) await c.delete();
  await tx.done;
}
