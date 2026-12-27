"use client";
import { Button, ButtonLink } from "@/components/ui";
export default function ErrorPage({ reset }: { error: Error; reset: () => void }) { return <main className="wrap grid min-h-dvh content-center justify-items-center text-center"><h1 className="text-3xl font-semibold">This page stopped working</h1><p className="mt-3 max-w-md text-mute">Your saved reports aren&rsquo;t affected. Try again, or go back to the start page.</p><div className="mt-7 flex gap-3"><Button look="primary" onClick={reset}>Try again</Button><ButtonLink href="/">Start page</ButtonLink></div></main>; }
