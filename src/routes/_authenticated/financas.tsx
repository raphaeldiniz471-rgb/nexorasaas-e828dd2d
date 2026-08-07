import { createFileRoute } from "@tanstack/react-router";
import { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { PageShell } from "@/components/page-shell";
import { 
  FileUp, TrendingUp, Wallet, Landmark, AlertTriangle, 
  Sparkles, History, CheckCircle2, XCircle, ArrowRight,
  PieChart, Calendar as CalendarIcon, Clock, ChevronRight,
  ArrowUpRight, ArrowDownRight, CreditCard, Receipt
} from "lucide-react";
import { toast } from "sonner";
import { 
  analyzeFinanceFile, 
  getFinanceUsage, 
  getFinanceHistory,
  type FinanceAnalysisResult 
} from "@/lib/finance-assistant.functions";
import { 
  ResponsiveContainer, PieChart as RePie, Pie, Cell, 
  BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid 
} from "recharts";
import { Progress } from "@/components/ui/progress";
import { 
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger 
} from "@/components/ui/dialog";
import { motion, AnimatePresence } from "framer-motion";

export const Route = createFileRoute("/_authenticated/financas")({
  component: FinanceAssistant,
});

function FinanceAssistant() {
  const [file, setFile] = useState<File | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [analysis, setAnalysis] = useState<any>(null);
  const analyze = useServerFn(analyzeFinanceFile);
  const { data: usage } = useQuery({ 
    queryKey: ["fin-usage"], 
    queryFn: () => getFinanceUsage()
  });
  const handleUpload = async () => {
    if (!file) return;
    setAnalyzing(true);
    try {
      const content = await file.text();
      if (!content.trim()) throw new Error("EMPTY_FILE");
      const res = await analyze({ data: { content, fileName: file.name } });
      setAnalysis(res);
      toast.success(`Análise concluída: ${res.summary.txCount} transações`);
    } catch (e: any) {
      const msg = String(e?.message ?? "");
      toast.error(
        msg.includes("LIMIT_REACHED")
          ? "Limite de análises atingido."
          : msg.includes("NO_TRANSACTIONS") || msg.includes("EMPTY_FILE")
            ? "Não foi possível ler transações. Envie CSV, OFX ou TXT do seu banco."
            : "Erro na análise.",
      );
    } finally {
      setAnalyzing(false);
    }
  };
  const history = useQuery({ queryKey: ["fin-history"], queryFn: () => getFinanceHistory() });

  return (
    <PageShell title="Assistente Financeiro IA" description="Transforme seus extratos em insights inteligentes.">
      <div className="max-w-6xl mx-auto space-y-8">
        {/* Header Stats */}
        <div className="flex justify-between items-center bg-card/60 p-4 rounded-2xl border border-border/60">
          <div className="flex items-center gap-4">
             <div className="h-12 w-12 rounded-full bg-violet-500/10 grid place-items-center text-violet-400">
               <Sparkles className="h-6 w-6" />
             </div>
             <div>
               <h3 className="font-semibold text-lg">Central Financeira</h3>
               <p className="text-sm text-muted-foreground">IA Nexora Pro • {usage?.total_limit === 1 ? "Plano Grátis" : "Plano Pro"}</p>
             </div>
          </div>
          <div className="text-right">
             <p className="text-sm font-medium">Uso Mensal</p>
             <div className="text-2xl font-bold text-violet-400">{usage?.used_count ?? 0} <span className="text-sm font-normal text-muted-foreground">/ {usage?.total_limit ?? 1}</span></div>
          </div>
        </div>

        {/* Main Content */}
        {!analysis ? (
           <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="border-2 border-dashed border-border/60 rounded-3xl p-16 text-center bg-card/40 hover:bg-card/60 transition-colors">
             <div className="h-20 w-20 rounded-full bg-primary/10 grid place-items-center mx-auto mb-6">
                <FileUp className="h-10 w-10 text-primary" />
             </div>
             <h2 className="text-2xl font-bold mb-3">Arraste seu extrato aqui</h2>
             <p className="text-muted-foreground max-w-sm mx-auto mb-8">PDF, OFX, CSV ou imagens. A IA Nexora vai processar e classificar tudo automaticamente.</p>
             <input type="file" onChange={(e) => setFile(e.target.files?.[0] || null)} className="hidden" id="file" />
             <Button size="lg" onClick={() => document.getElementById("file")?.click()}>Selecionar Arquivo</Button>
             
             {file && (
               <div className="mt-8 p-4 bg-background/50 rounded-xl inline-flex items-center gap-4">
                 <div className="text-left">
                   <div className="font-medium text-sm">{file.name}</div>
                   <div className="text-xs text-muted-foreground">{(file.size/1024).toFixed(0)} KB</div>
                 </div>
                 <Button onClick={handleUpload} disabled={analyzing} className="bg-violet-600 hover:bg-violet-700">
                   {analyzing ? "Processando..." : "Analisar Agora"}
                 </Button>
               </div>
             )}
           </motion.div>
        ) : (
          <div className="space-y-8">
             <div className="flex justify-between items-center">
                <h2 className="text-2xl font-bold">Relatório: Agosto 2026</h2>
                <Button variant="outline" onClick={() => setAnalysis(null)}><History className="h-4 w-4 mr-2" /> Nova Análise</Button>
             </div>

             <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
               <StatCard label="Total Gasto" value={analysis.summary.totalSpent} icon={ArrowUpRight} color="text-rose-400" />
               <StatCard label="Receita Total" value={analysis.summary.totalReceived} icon={ArrowDownRight} color="text-emerald-400" />
               <StatCard label="Saldo Final" value={analysis.summary.balance} icon={Wallet} color="text-violet-400" />
             </div>

             <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
               <div className="p-6 bg-card rounded-3xl border border-border/60">
                 <h3 className="font-semibold mb-6 flex items-center gap-2"><PieChart className="h-5 w-5 text-violet-400" /> Distribuição de Gastos</h3>
                 <div className="h-[300px]">
                   <ResponsiveContainer width="100%" height="100%">
                     <RePie>
                       <Pie data={analysis.categories} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={100} label>
                         {analysis.categories.map((entry: any, index: number) => <Cell key={`cell-${index}`} fill={["#8b5cf6", "#10b981", "#ef4444", "#f59e0b", "#3b82f6", "#64748b"][index % 6]} />)}
                       </Pie>
                       <Tooltip />
                     </RePie>
                   </ResponsiveContainer>
                 </div>
               </div>

               <div className="p-6 bg-card rounded-3xl border border-border/60">
                 <h3 className="font-semibold mb-6 flex items-center gap-2"><Sparkles className="h-5 w-5 text-violet-400" /> Insights & Sugestões</h3>
                 <div className="space-y-4">
                    {analysis.insights.suggestions.map((s: string, i: number) => (
                      <div key={i} className="flex gap-3 p-4 bg-background rounded-xl border border-border/40">
                         <div className="h-6 w-6 rounded-full bg-violet-500/10 grid place-items-center text-violet-400 shrink-0"><CheckCircle2 className="h-3 w-3" /></div>
                         <p className="text-sm pt-0.5">{s}</p>
                      </div>
                    ))}
                 </div>
               </div>
             </div>

             <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
               <div className="p-6 bg-card rounded-3xl border border-border/60">
                 <h3 className="font-semibold mb-6 flex items-center gap-2"><PieChart className="h-5 w-5 text-violet-400" /> Estabelecimentos Frequentes</h3>
                 <div className="space-y-4">
                    {analysis.establishments.map((e: any, i: number) => (
                      <div key={i} className="flex justify-between items-center p-3 bg-background/50 rounded-xl">
                        <div className="flex items-center gap-3">
                           <div className="h-8 w-8 rounded-lg bg-muted grid place-items-center text-xs font-bold uppercase">{e.name.substring(0,2)}</div>
                           <div>
                             <div className="text-sm font-medium">{e.name}</div>
                             <div className="text-[10px] text-muted-foreground uppercase">{e.count} transações</div>
                           </div>
                        </div>
                        <div className="text-right">
                           <div className="text-sm font-bold">R$ {e.total.toLocaleString("pt-BR")}</div>
                           <div className="text-[10px] text-muted-foreground">Média: R$ {e.avg.toLocaleString("pt-BR")}</div>
                        </div>
                      </div>
                    ))}
                 </div>
               </div>

               <div className="p-6 bg-card rounded-3xl border border-border/60">
                 <h3 className="font-semibold mb-6 flex items-center gap-2"><CreditCard className="h-5 w-5 text-violet-400" /> Formas de Pagamento</h3>
                 <div className="h-[200px]">
                   <ResponsiveContainer width="100%" height="100%">
                     <RePie>
                       <Pie data={analysis.paymentMethods} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={60} outerRadius={80}>
                         {analysis.paymentMethods.map((entry: any, index: number) => <Cell key={`cell-p-${index}`} fill={["#8b5cf6", "#3b82f6", "#f59e0b"][index % 3]} />)}
                       </Pie>
                       <Tooltip />
                     </RePie>
                   </ResponsiveContainer>
                 </div>
                 <div className="grid grid-cols-3 gap-2 mt-4 text-center">
                    {analysis.paymentMethods.map((p: any, i: number) => (
                      <div key={i}>
                         <div className="text-xs text-muted-foreground">{p.name}</div>
                         <div className="text-sm font-bold">{p.percentage}%</div>
                      </div>
                    ))}
                 </div>
               </div>
             </div>

             <div className="p-6 bg-card rounded-3xl border border-border/60">
                <h3 className="font-semibold mb-6 flex items-center gap-2"><Receipt className="h-5 w-5 text-violet-400" /> Gastos Recorrentes Detectados</h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                   {analysis.gastosRecorrentes.map((g: any, i: number) => (
                     <div key={i} className="p-4 bg-background border border-border/40 rounded-2xl flex justify-between items-center">
                        <div>
                          <div className="text-sm font-bold">{g.name}</div>
                          <div className="text-[10px] text-muted-foreground uppercase">{g.frequency}</div>
                        </div>
                        <div className="text-violet-400 font-bold">R$ {g.value.toLocaleString("pt-BR")}</div>
                     </div>
                   ))}
                </div>
             </div>

             <div className="p-6 bg-card rounded-3xl border border-border/60">
                <div className="flex justify-between items-center mb-6">
                  <h3 className="font-semibold flex items-center gap-2"><History className="h-5 w-5 text-violet-400" /> Maiores Compras</h3>
                  <div className="text-xs text-muted-foreground uppercase tracking-wider">Ordenado por valor</div>
                </div>
                <div className="space-y-2">
                   {analysis.maioresCompras.map((m: any, i: number) => (
                     <div key={i} className="flex justify-between items-center p-3 hover:bg-background/50 rounded-xl transition-colors">
                        <div className="flex items-center gap-4">
                           <div className="text-xs text-muted-foreground font-mono">{new Date(m.date).toLocaleDateString("pt-BR")}</div>
                           <div className="text-sm font-medium">{m.establishment}</div>
                        </div>
                        <div className="text-sm font-bold text-rose-400">R$ {m.value.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}</div>
                     </div>
                   ))}
                </div>
             </div>
          </div>
        )}
      </div>
    </PageShell>
  );
}

function StatCard({ label, value, icon: Icon, color }: { label: string; value: number; icon: any; color: string }) {
  return (
    <div className="p-6 bg-card rounded-3xl border border-border/60">
      <div className="flex items-center gap-2 mb-2 text-muted-foreground"><Icon className={`h-4 w-4 ${color}`} /> {label}</div>
      <div className="text-3xl font-bold tracking-tight">R$ {value.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}</div>
    </div>
  );
}