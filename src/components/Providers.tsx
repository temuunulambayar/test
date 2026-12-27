"use client";
import { MotionConfig } from "framer-motion";
import { useEffect } from "react";
import { useApp } from "@/lib/store";

export function Providers({ children }: { children: React.ReactNode }) {
  const hydrate = useApp((s) => s.hydrate);
  useEffect(() => { void hydrate(); }, [hydrate]);
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}
