import type { Metadata } from "next";
import { HistoryPanel } from "@/components/dashboard/HistoryPanel";
export const metadata: Metadata = { title: "History" };
export default function Page() { return <HistoryPanel />; }
