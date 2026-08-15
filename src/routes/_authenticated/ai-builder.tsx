  const ChatPanel = (
    <div className="flex flex-col h-full bg-[#050514] relative overflow-hidden">
      {/* Background Decorative Glows */}
      <div className="absolute top-0 left-1/4 w-64 h-64 bg-violet-600/10 blur-[100px] pointer-events-none" />
      <div className="absolute bottom-0 right-1/4 w-80 h-80 bg-blue-600/5 blur-[120px] pointer-events-none" />

      <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-6 scrollbar-none relative z-10">
        {/* Compact Greeting Card */}
        <div className="flex items-center gap-4 rounded-3xl border border-white/5 bg-white/[0.02] p-5 mb-8 backdrop-blur-md">
          <div className="h-12 w-12 shrink-0 rounded-2xl bg-gradient-to-br from-violet-600 to-indigo-700 grid place-items-center shadow-lg shadow-violet-900/20">
            <Sparkles className="h-6 w-6 text-white" />
          </div>
          <div className="min-w-0">
            <div className="text-xl font-bold text-white tracking-tight leading-none mb-1">
              Olá{greeting.data?.name ? `, ${greeting.data.name}` : ""}! 👋
            </div>
            <p className="text-xs text-white/40 font-medium">
              Construtor Inteligente da Nexora — descreva seu projeto ou peça alterações.
            </p>
          </div>
        </div>

        {/* Messaging Area - Clean Start Enforced */}
        {messages.map((m, i) =>
          m.role === "user" ? (
            <div key={i} className="flex items-start justify-end gap-3 group animate-in fade-in slide-in-from-right-4 duration-500">
              <div className="max-w-[85%] rounded-[22px] rounded-tr-sm bg-violet-600 px-5 py-3.5 text-[15px] leading-relaxed text-white shadow-2xl shadow-violet-900/20 font-medium">
                {m.text}
              </div>
              <div className="mt-1 h-9 w-9 shrink-0 rounded-full bg-white/5 border border-white/10 grid place-items-center">
                <User className="h-4 w-4 text-white/30" />
              </div>
            </div>
          ) : (
            <div key={i} className="flex items-start gap-3 animate-in fade-in slide-in-from-left-4 duration-500">
              <div className="h-9 w-9 shrink-0 rounded-full bg-violet-600/20 border border-violet-500/30 grid place-items-center shadow-inner">
                <Bot className="h-4 w-4 text-violet-400" />
              </div>
              <div className="max-w-[85%] rounded-[22px] rounded-tl-sm border border-white/5 bg-white/[0.04] px-5 py-3.5 text-[15px] leading-relaxed text-white/90 shadow-xl backdrop-blur-sm">
                {m.text}
              </div>
            </div>
          )
        )}

        {/* Repositioned Preview Button - Floating left/mid area */}
        <div className="absolute left-6 bottom-32 z-20 pointer-events-none md:block hidden">
          <Button 
            onClick={() => openPreview("user_click_publish_preview")}
            className="pointer-events-auto h-12 px-6 rounded-2xl bg-blue-600 hover:bg-blue-500 text-white font-bold shadow-2xl shadow-blue-600/40 flex items-center gap-2.5 transition-all active:scale-95 border border-blue-400/20"
          >
            <Eye className="h-5 w-5" /> Ver preview
          </Button>
        </div>
      </div>

      {/* Composer Section */}
      <div className="p-4 md:p-6 space-y-4 relative z-20 bg-gradient-to-t from-[#050514] via-[#050514]/95 to-transparent">
        <form 
          onSubmit={(e) => { e.preventDefault(); send(input); }} 
          className="relative rounded-[32px] border border-white/10 bg-white/[0.03] backdrop-blur-3xl p-4 shadow-2xl transition-all duration-300 focus-within:border-violet-500/40 focus-within:ring-1 focus-within:ring-violet-500/20 group"
        >
          {clarification ? (
            <div className="p-5 rounded-2xl bg-violet-600/10 border border-violet-500/20 mb-4 animate-in fade-in zoom-in-95 duration-400">
              <div className="text-xs font-bold text-violet-300 mb-3 uppercase tracking-wider">{clarification.question}</div>
              <div className="flex flex-wrap gap-2.5">
                {clarification.options.map((opt: any) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={async () => {
                      if (!activeId || sending) return;
                      const choice = opt.value ?? opt.label;
                      setSending(true);
                      setClarification(null);
                      try {
                        const res = await orchestrateEditFn({
                          data: { projectId: activeId, prompt: `Escolhi: ${opt.label}`, context: { choice, lastTargetId } },
                        });
                        if ((res as any).lastTargetId) setLastTargetId((res as any).lastTargetId);
                        toast.success("Escolha aplicada");
                      } catch (e: any) {
                        toast.error(e.message);
                      } finally {
                        setSending(false);
                      }
                    }}
                    className="rounded-full border border-violet-500/30 bg-violet-600/20 px-4 py-2 text-xs font-semibold text-white transition-all hover:bg-violet-600/40 active:scale-95"
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Descreva seu projeto, negócio ou ideia..."
              className="w-full min-h-[70px] max-h-[180px] resize-none bg-transparent px-2 py-1 text-[16px] text-white placeholder:text-white/20 outline-none scrollbar-none transition-all"
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  send(input);
                }
              }}
            />
          )}
          
          <div className="flex items-center justify-between gap-2 pt-3 border-t border-white/5 mt-2">
            <div className="flex items-center gap-2">
              <Button type="button" variant="ghost" size="icon" className="h-10 w-10 text-white/30 hover:text-violet-400 hover:bg-violet-500/10 rounded-2xl transition-colors">
                <Paperclip className="h-5 w-5" />
              </Button>
              <Button
                type="button"
                onClick={() => openPreview("user_click_visualize")}
                variant="ghost"
                className="h-10 gap-2.5 px-4 text-sm font-bold text-white/50 hover:text-white hover:bg-white/5 rounded-2xl transition-all border border-transparent hover:border-white/10"
              >
                <Eye className="h-4 w-4" /> Visualizar
              </Button>
              <div className="h-10 w-10 grid place-items-center text-violet-500/50">
                <Sparkles className="h-5 w-5" />
              </div>
            </div>
            
            <Button 
              disabled={sending || !input.trim()} 
              size="icon" 
              className="h-12 w-12 rounded-[20px] bg-violet-600 hover:bg-violet-500 text-white shadow-xl shadow-violet-600/40 transition-all active:scale-90 disabled:opacity-20 disabled:grayscale"
            >
              {sending ? <Loader2 className="h-6 w-6 animate-spin" /> : <Send className="h-6 w-6" />}
            </Button>
          </div>
        </form>

        {/* Bottom Status / Mobile Actions */}
        <div className="flex flex-col items-center gap-4 pt-2">
          <div className="md:hidden w-full">
            <Button 
              onClick={() => openPreview("user_click_publish_preview")}
              className="w-full h-12 rounded-2xl bg-blue-600 hover:bg-blue-500 text-white font-bold shadow-xl shadow-blue-600/30 flex items-center justify-center gap-2"
            >
              <Eye className="h-5 w-5" /> Ver preview
            </Button>
          </div>
          
          <div className="flex items-center gap-3 py-2 px-5 rounded-full bg-white/[0.02] border border-white/5 backdrop-blur-sm">
            <div className="h-5 w-5 rounded-full bg-violet-500/20 border border-violet-500/30 grid place-items-center">
              <div className="h-2 w-2 rounded-full bg-violet-400 animate-pulse" />
            </div>
            <p className="text-[11px] font-bold text-white/30 uppercase tracking-[0.2em]">
              O arquiteto Nexora mantém o contexto e evolui o que já funciona.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
