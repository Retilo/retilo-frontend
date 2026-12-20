"use client"

// Reusable layout wrapper for all dashboard sub-pages.
// Shell is locked to h-screen / overflow-hidden so the document NEVER scrolls.
// Only the inner content area scrolls — sidebar stays perfectly fixed.

import { useRouter } from "next/navigation"
import { ChevronLeft } from "lucide-react"
import { AppSidebar } from "./sidebar"
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar"

const BG     = "oklch(0.985 0.003 350)"
const BORDER = "oklch(0.91 0.008 350)"

export function DashboardPageLayout({ title, subtitle, actions, children, noPad = false }) {
  const router = useRouter()

  return (
    // Lock the shell to viewport — document scroll is eliminated entirely
    <SidebarProvider
      style={{ height: "100vh", overflow: "hidden" }}
      className="!min-h-0"
    >
      <AppSidebar />

      {/* Everything to the right of the sidebar */}
      <SidebarInset
        style={{ height: "100vh", overflow: "hidden", background: BG }}
        className="flex flex-col"
      >
        {/* Top bar — sticky inside SidebarInset, not the document */}
        <header
          className="flex-shrink-0 flex items-center justify-between px-6 py-3 backdrop-blur-sm"
          style={{
            position: "sticky",
            top: 0,
            zIndex: 20,
            background: `color-mix(in oklch, ${BG} 90%, transparent)`,
            borderBottom: `1px solid ${BORDER}`,
          }}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              onClick={() => router.back()}
              aria-label="Go back"
              className="flex-shrink-0 w-7 h-7 rounded-lg flex items-center justify-center transition-all hover:bg-black/6 active:scale-95"
              style={{ color: "oklch(0.55 0.008 270)" }}
            >
              <ChevronLeft className="w-4 h-4" strokeWidth={2.5} />
            </button>
            <div className="min-w-0">
              <h1 className="text-[15px] font-bold tracking-tight truncate" style={{ color: "oklch(0.14 0.008 270)" }}>
                {title}
              </h1>
              {subtitle && (
                <p className="text-xs mt-0.5 truncate" style={{ color: "oklch(0.55 0.008 270)" }}>
                  {subtitle}
                </p>
              )}
            </div>
          </div>

          {actions && (
            <div className="flex items-center gap-2 flex-shrink-0 ml-4">{actions}</div>
          )}
        </header>

        {/* ONLY this div scrolls */}
        <main className="flex-1 overflow-y-auto" style={{ background: BG }}>
          <div className={noPad ? "" : "px-6 py-6"}>
            {children}
          </div>
        </main>
      </SidebarInset>
    </SidebarProvider>
  )
}
