import type { Metadata } from "next";
import { Recommendations } from "@/components/dashboard/Recommendations";
export const metadata: Metadata = { title: "Recommendations" };
export default function Page() { return <Recommendations />; }
