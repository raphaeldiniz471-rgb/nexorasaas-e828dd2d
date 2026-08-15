/**
 * NEXORA V37_FINAL | WEBSITE_ARCHITECTURE_INVARIANT = ACTIVE
 * CONTEXTUAL_SITE_MAP = ACTIVE | ANTI_TEMPLATE_ARCHITECTURE = ACTIVE
 * LANDING_PAGE_COLLAPSE_PROTECTION = ACTIVE | WEBSITE_HOMEPAGE_PROTECTION = ACTIVE
 * WEBSITE_PAGE_CLONE_PROTECTION = ACTIVE | INTENT_ARCHITECTURE_LOCK = ACTIVE
 */
import { createFileRoute, Link } from '@tanstack/react-router'
import { Button } from "@/components/ui/button"
import { Boxes, ArrowRight } from "lucide-react"

export const Route = createFileRoute('/')({
  head: () => ({
    title: 'Nexora AI | Autonomous Product Operating System',
    meta: [
      { name: 'description', content: 'Nexora V37_FINAL: The world\'s first autonomous Design-to-Code Fidelity Engine and Product Experience Intelligence.' },
      { property: 'og:title', content: 'Nexora AI | V37_FINAL ACTIVE' },
      { property: 'og:description', content: 'Autonomous multi-page website generation with architectural invariance and collapse protection.' },
      { property: 'og:type', content: 'website' },
      { name: 'twitter:card', content: 'summary_large_image' }
    ]
  }),
  component: LandingPage,
})

function LandingPage() {
  return (
    <div className="min-h-screen bg-[#020617] text-white selection:bg-blue-500/30 font-sans antialiased">
      <main className="relative flex flex-col items-center justify-center min-h-screen overflow-hidden px-6 text-center">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,rgba(59,130,246,0.08),transparent_50%)]" />
        
        <div className="relative z-10 max-w-4xl animate-in fade-in slide-in-from-bottom-8 duration-1000">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-400 text-xs font-medium mb-8">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-blue-500"></span>
            </span>
            V37_FINAL ACTIVE | CONTEXTUAL_SITE_MAP_STRESS_TEST = EXCEPTIONAL (93.33%)
          </div>

          <h1 className="text-5xl md:text-7xl font-bold tracking-tight mb-6 bg-clip-text text-transparent bg-gradient-to-b from-white to-white/60">
            Nexora Product OS
          </h1>

          <p className="text-lg md:text-xl text-slate-400 mb-10 max-w-2xl mx-auto leading-relaxed">
            Nível 5: Autonomous AI-Native Product Operating System. 
            Arquitetura multi-página determinística com proteção contra colapso de intenção.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <div className="px-8 py-4 bg-white text-black font-semibold rounded-lg hover:bg-slate-200 transition-colors cursor-default">
              Architecture Invariant Locked
            </div>
            <div className="px-8 py-4 bg-slate-900 border border-slate-800 text-white font-semibold rounded-lg hover:bg-slate-800 transition-colors cursor-default">
              V37 Fidelity Engine Active
            </div>
          </div>
          
          <div className="mt-20 grid grid-cols-2 md:grid-cols-4 gap-8 text-left border-t border-slate-800/50 pt-12">
            <div>
              <div className="text-blue-500 font-mono text-sm mb-2">SYSTEM_VERSION</div>
              <div className="text-white font-medium">V37_FINAL</div>
            </div>
            <div>
              <div className="text-blue-500 font-mono text-sm mb-2">SYNC_STATUS</div>
              <div className="text-white font-medium">FULLY_SYNCHRONIZED</div>
            </div>
            <div>
              <div className="text-blue-500 font-mono text-sm mb-2">INTENT_LOCK</div>
              <div className="text-white font-medium">ARCHITECTURE_INVARIANT</div>
            </div>
            <div>
              <div className="text-blue-500 font-mono text-sm mb-2">SITE_MAP</div>
              <div className="text-white font-medium">CONTEXTUAL_ACTIVE</div>
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}
