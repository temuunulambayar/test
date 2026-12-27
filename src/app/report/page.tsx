import type { Metadata } from "next";
import { PrintReport } from "@/components/PrintReport";
export const metadata: Metadata = { title: "Print report" };
export default function Page() { return <PrintReport />; }
