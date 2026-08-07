import { Search, Bell, ChevronDown, Bot } from "lucide-react";
import { GlobalSettingsButton } from "@/components/global-settings-button";

export function DashboardHeader({ user }: { user: any }) {
  return (
    <header className="h-20 flex items-center justify-between gap-3 px-4 sm:px-8 border-b border-white/5 bg-black/40 backdrop-blur-2xl sticky top-0 z-30">
      <div className="flex items-center gap-6 flex-1">
        <div className="relative w-full max-w-xl">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-500" />
          <input 
            type="search" 
            placeholder="O que vamos criar hoje?" 
            className="w-full h-12 pl-12 pr-12 rounded-2xl bg-white/5 border border-white/10 focus:border-violet-500/40 focus:bg-white/10 transition-all outline-none text-sm text-white placeholder:text-gray-500 shadow-inner"
          />
          <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-2">
             <div className="h-8 px-3 rounded-xl bg-violet-600/20 text-violet-400 border border-violet-500/20 flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest shadow-lg">
                <Bot className="h-3 w-3" />
                IA
             </div>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-6">
        <div className="flex items-center gap-3">
           <button className="h-10 px-3 rounded-xl bg-white/5 border border-white/10 text-gray-400 hover:text-white hover:bg-white/10 transition-all text-xs font-bold uppercase tracking-widest">
              PT <ChevronDown className="h-3 w-3 inline ml-1" />
           </button>
           <button className="h-10 w-10 grid place-items-center rounded-xl bg-white/5 border border-white/10 text-gray-400 hover:text-white hover:bg-white/10 transition-all">
              <div className="h-5 w-5 rounded-full border-2 border-gray-400 border-t-transparent animate-spin-slow group-hover:border-white" />
           </button>
           <button className="h-10 w-10 grid place-items-center rounded-xl bg-white/5 border border-white/10 text-gray-400 hover:text-white hover:bg-white/10 transition-all relative">
              <Bell className="h-5 w-5" />
              <span className="absolute top-2 right-2 h-2.5 w-2.5 bg-violet-500 rounded-full border-2 border-[#0f0c1a]" />
           </button>
        </div>

        <div className="h-8 w-px bg-white/10" />

        <button className="flex items-center gap-3 hover:opacity-80 transition-opacity">
          <div className="flex flex-col items-end leading-none">
            <span className="text-sm font-bold text-white">{user?.full_name || user?.email || ""}</span>
            <span className="text-[10px] text-violet-400 font-bold uppercase tracking-widest mt-0.5">{user?.plan === "pro" ? "Pro" : "Free"}</span>
          </div>
          <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-violet-500 to-blue-500 border-2 border-white/10 shadow-lg p-0.5">
             <div className="w-full h-full rounded-lg bg-cover bg-center" style={user?.avatar_url ? { backgroundImage: `url(${user.avatar_url})` } : undefined}>{!user?.avatar_url && <span className="w-full h-full grid place-items-center text-xs font-black text-white">{(user?.full_name || user?.email || "N").slice(0,1).toUpperCase()}</span>}</div>
          </div>
          <ChevronDown className="h-4 w-4 text-gray-500" />
        </button>
      </div>
    </header>
  );
}
