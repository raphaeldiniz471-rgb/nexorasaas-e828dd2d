import { LayoutDashboard, Wallet, Sparkles, TrendingUp, TrendingDown, Bot, Search, Bell, User, ChevronDown } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { GlobalSettingsButton } from "@/components/global-settings-button";
import { NexoraAssistantButton } from "@/components/dashboard/premium-assistant";

export function DashboardHeader({ user }: { user: any }) {
  return (
    <header className="h-16 flex items-center justify-between px-6 border-b border-border/40 bg-background/80 backdrop-blur-md sticky top-0 z-30">
      <div className="flex items-center gap-4 flex-1">
        <div className="relative w-full max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <input 
            type="search" 
            placeholder="Pesquisar..." 
            className="w-full h-10 pl-10 pr-4 rounded-xl bg-muted/40 border border-border/60 focus:border-violet-500/50 outline-none text-sm"
          />
        </div>
      </div>
      <div className="flex items-center gap-3">
        <button className="h-9 w-9 grid place-items-center rounded-full hover:bg-muted/40 text-muted-foreground">
          <Bot className="h-5 w-5" />
        </button>
        <button className="h-9 w-9 grid place-items-center rounded-full hover:bg-muted/40 text-muted-foreground relative">
          <Bell className="h-5 w-5" />
          <span className="absolute top-2 right-2 h-2 w-2 bg-violet-500 rounded-full" />
        </button>
        <GlobalSettingsButton />
        <div className="h-8 w-px bg-border/40 mx-1" />
        <button className="flex items-center gap-2 pl-2">
          <div className="h-8 w-8 rounded-full bg-gradient-to-br from-violet-500 to-blue-500" />
          <span className="text-sm font-medium hidden sm:block">João Silva</span>
          <ChevronDown className="h-4 w-4 text-muted-foreground" />
        </button>
      </div>
    </header>
  );
}
