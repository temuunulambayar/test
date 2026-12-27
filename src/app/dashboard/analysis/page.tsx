import type { Metadata } from "next";
import { Analysis } from "@/components/dashboard/Analysis";
export const metadata: Metadata = { title: "Analysis" };
export default function Page() { return <Analysis />; }
