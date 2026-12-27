import type { Metadata } from "next";
import { Measurements } from "@/components/dashboard/Measurements";
export const metadata: Metadata = { title: "Measurements" };
export default function Page() { return <Measurements />; }
