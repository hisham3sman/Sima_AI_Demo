import React from "react"
import { Button } from "@/components/ui/button"

export default function Multilingual({ onGoHome }) {
  return (
    <main dir="ltr" className="min-h-dvh bg-[radial-gradient(70%_60%_at_100%_0%,rgba(34,101,86,0.08),transparent),radial-gradient(60%_50%_at_0%_100%,rgba(206,120,132,0.08),transparent)]">
      <div className="mx-auto max-w-[1000px] px-4 py-6">
        <div className="flex items-center justify-between mb-4">
          <h1 className="text-xl font-semibold">Sima AI — English Preview</h1>
          <Button variant="outline" className="rounded-xl" onClick={onGoHome}>Back</Button>
        </div>
        <div className="grid gap-3">
          <div className="rounded-2xl border bg-white/70 p-4">
            <div className="text-sm text-muted-foreground">Language</div>
            <div className="text-base">English</div>
          </div>
          <div className="rounded-2xl border bg-white/70 p-4">
            <div className="text-sm text-muted-foreground">Status</div>
            <div className="text-base">This is a functional English route. Replace content with your real multilingual UI.</div>
          </div>
        </div>
      </div>
    </main>
  )
}