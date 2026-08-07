import { FOX_ICON_URL, FOX_URL } from "@/lib/brand";
import { useState, useRef, useEffect, lazy, Suspense } from "react";
import { Bot, X, Loader2, Send, User, Sparkles } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

export function NexoraAssistantButton() {
  const [open, setOpen] = useState(false);
  
  return (
    <div className="fixed bottom-6 right-6 z-50">
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 20 }}
            className="absolute bottom-16 right-0 w-[380px] h-[520px] rounded-3xl border border-violet-500/20 bg-background/90 backdrop-blur-xl shadow-2xl shadow-violet-900/40 flex flex-col overflow-hidden"
          >
            <header className="p-4 border-b border-border/40 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="relative">
                  <NexoraFox className="h-10 w-10" />
                  <span className="absolute bottom-0 right-0 h-2.5 w-2.5 bg-emerald-500 rounded-full border-2 border-background" />
                </div>
                <div>
                  <div className="font-bold text-sm">Nexora IA</div>
                  <div className="text-[10px] text-emerald-400 font-medium">Online</div>
                </div>
              </div>
              <button onClick={() => setOpen(false)} className="h-8 w-8 grid place-items-center rounded-full hover:bg-muted/40 transition">
                <X className="h-4 w-4" />
              </button>
            </header>
            <div className="flex-1 p-4 overflow-y-auto space-y-4">
              <div className="flex gap-2">
                <div className="h-8 w-8 rounded-lg bg-violet-500/10 grid place-items-center shrink-0">
                  <NexoraFox className="h-6 w-6" />
                </div>
                <div className="bg-muted/40 rounded-2xl rounded-tl-none p-3 text-sm leading-relaxed">
                  Olá! Sou a IA da Nexora. Como posso ajudar você hoje?
                </div>
              </div>
            </div>
            <div className="p-4 border-t border-border/40 bg-background/50">
              <div className="relative">
                <input 
                  type="text" 
                  placeholder="Digite sua mensagem..." 
                  className="w-full h-11 pl-4 pr-12 rounded-xl bg-muted/40 border border-border/60 focus:border-violet-500/50 outline-none text-sm transition-all"
                />
                <button className="absolute right-1.5 top-1/2 -translate-y-1/2 h-8 w-8 rounded-lg bg-violet-600 text-white grid place-items-center hover:scale-105 transition active:scale-95">
                  <Send className="h-4 w-4" />
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <motion.button
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        onClick={() => setOpen(!open)}
        className="relative h-16 w-16 rounded-2xl bg-gradient-to-br from-violet-600 to-blue-600 shadow-xl shadow-violet-900/40 grid place-items-center overflow-hidden"
      >
        <NexoraFox className="h-12 w-12" />
        {/* Animated glow */}
        <motion.div 
          animate={{ opacity: [0.3, 0.6, 0.3] }}
          transition={{ duration: 3, repeat: Infinity }}
          className="absolute inset-0 bg-gradient-to-t from-violet-400/20 to-transparent pointer-events-none" 
        />
      </motion.button>
    </div>
  );
}

function NexoraFox({ className }: { className?: string }) {
  return (
    <motion.div 
      animate={{ y: [0, -2, 0] }}
      transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
      className={className}
    >
      <img src={FOX_ICON_URL} alt="Fox" className="w-full h-full object-contain" onError={(e) => {
        // Fallback to emoji if asset missing
        e.currentTarget.style.display = 'none';
        e.currentTarget.parentElement!.innerHTML = '<span class="text-2xl">🦊</span>';
      }} />
    </motion.div>
  );
}
