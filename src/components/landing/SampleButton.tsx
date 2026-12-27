"use client";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { useApp } from "@/lib/store";
import { Button } from "../ui";

export function SampleButton({ children, s = "lg", look = "secondary" }: { children: ReactNode; s?: "md" | "lg"; look?: "secondary" | "ghost" }) {
  const router = useRouter(); const open = useApp((x) => x.openSample); const [busy, set] = useState(false);
  return <Button s={s} look={look} disabled={busy} onClick={async () => { set(true); try { await open(); router.push("/dashboard"); } finally { set(false); } }}>{children}</Button>;
}
