import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { PageShell } from "@/components/page-shell";
import { FinanceInsightsAuto } from "@/components/finance-insights-auto";
import {
  FileUp,
  TrendingUp,
  Wallet,
  Landmark,
  AlertTriangle,
  Sparkles,
  History,
  CheckCircle2,
  XCircle,
  ArrowRight,
  PieChart,
  Calendar as CalendarIcon,
  Clock,
  ChevronRight,
  ArrowUpRight,
  ArrowDownRight,
  CreditCard,
  Receipt,
  Menu,
  LayoutDashboard,
  FileText,
  BrainCircuit,
  Check,
} from "lucide-react";
import { toast } from "sonner";
import { formatDateBR } from "@/lib/date-only";
import { AdaptiveLabel } from "@/components/finance/adaptive-label";
import {
  analyzeFinanceFile,
  getFinanceUsage,
  getFinanceHistory,
} from "@/lib/finance-assistant.functions";
import { personalImportDocument } from "@/lib/finance/personal.functions";

type PipelineStage =
  | "IDLE"
  | "UPLOADING"
  | "VALIDATING"
  | "EXTRACTING"
  | "OCR_PROCESSING"
  | "NORMALIZING"
  | "VALIDATING_DATA"
  | "CALCULATING"
  | "ANALYZING"
  | "COMPLETED"
  | "PARTIAL"
  | "FAILED"
  | "NEEDS_REVIEW"
  | "NO_VERIFIABLE_DATA";

const STAGE_LABEL: Record<PipelineStage, string> = {
  IDLE: "",
  UPLOADING: "Enviando documento...",
  VALIDATING: "Validando assinatura do arquivo...",
  EXTRACTING: "Extraindo texto real do documento...",
  OCR_PROCESSING: "OCR necessário",
  NORMALIZING: "Normalizando transações...",
  VALIDATING_DATA: "Validando dados financeiros...",
  CALCULATING: "Calculando métricas determinísticas...",
  ANALYZING: "Gerando insights...",
  COMPLETED: "Concluído",
  PARTIAL: "Parcial",
  FAILED: "Falhou",
  NEEDS_REVIEW: "Requer revisão",
  NO_VERIFIABLE_DATA: "Nenhum dado financeiro verificável",
};

async function fileToBase64(file: File): Promise<string> {
  const buf = new Uint8Array(await file.arrayBuffer());
  let bin = "";
  const chunk = 0x8000;
  for (let i = 0; i < buf.length; i += chunk)
    bin += String.fromCharCode(...buf.subarray(i, i + chunk));
  return btoa(bin);
}

function brl(value: number): string {
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}
import {
  ResponsiveContainer,
  PieChart as RePie,
  Pie,
  Cell,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { Progress } from "@/components/ui/progress";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { motion, AnimatePresence } from "framer-motion";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

import { PersonalFinanceApp } from "@/components/finance/personal-finance-app";

export const Route = createFileRoute("/_authenticated/financas")({
  head: () => ({
    meta: [
      { title: "Nexora Finance AI | Central financeira inteligente" },
      {
        name: "description",
        content:
          "Acompanhe sua vida financeira, prioridades e análises inteligentes em uma única experiência Nexora.",
      },
      { property: "og:title", content: "Nexora Finance AI | Central financeira inteligente" },
      {
        property: "og:description",
        content:
          "Acompanhe sua vida financeira, prioridades e análises inteligentes em uma única experiência Nexora.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: FinanceAIPage,
});

function FinanceAIPage() {
  const [view, setView] = useState<"finance" | "documents">("finance");
  return (
    <div className="nx-suite min-h-dvh bg-background">
      <header className="sticky top-0 z-40 border-b border-border/60 bg-background/90 backdrop-blur-xl">
        <div className="mx-auto grid h-16 max-w-5xl grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4">
          <div className="flex min-w-0 items-center gap-3">
            <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground">
              <Wallet className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">Financeiro</p>
              <p className="truncate text-xs text-muted-foreground">
                {view === "finance" ? "Minha conta" : "Documentos"}
              </p>
            </div>
          </div>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="icon" className="h-10 w-10 shrink-0" aria-label="Abrir abas de Finanças">
                <Menu className="h-5 w-5" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-64 p-2">
              <DropdownMenuLabel className="text-xs text-muted-foreground">Abas de Finanças</DropdownMenuLabel>
              <DropdownMenuItem asChild className="min-h-11">
                <Link to="/dashboard"><LayoutDashboard /> Voltar para o dashboard</Link>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem className="min-h-11" onSelect={() => setView("documents")}>
                <FileText /> Documentos
                {view === "documents" && <Check className="ml-auto" />}
              </DropdownMenuItem>
              <DropdownMenuItem className="min-h-11" onSelect={() => setView("finance")}>
                <BrainCircuit /> Nexora Finance AI
                {view === "finance" && <Check className="ml-auto" />}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl px-3 py-4 sm:px-6 sm:py-6">
        {view === "finance" ? <><FinanceInsightsAuto /><PersonalFinanceApp /></> : <FinanceAssistant />}
      </main>
    </div>
  );
}

function FinanceAssistant() {
  const [file, setFile] = useState<File | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [stage, setStage] = useState<PipelineStage>("IDLE");
  const [analysis, setAnalysis] = useState<any>(null);
  const analyze = useServerFn(analyzeFinanceFile);
  const importDoc = useServerFn(personalImportDocument);
  const usageFn = useServerFn(getFinanceUsage);
  const qc = useQueryClient();
  const { data: usage } = useQuery({
    queryKey: ["fin-usage"],
    queryFn: () => usageFn(),
  });
  const handleUpload = async () => {
    if (!file) return;
    setAnalyzing(true);
    setAnalysis(null); // nunca exibir números do documento anterior durante o processamento
    setStage("VALIDATING");
    try {
      setStage("UPLOADING");
      const base64 = await fileToBase64(file);
      setStage("EXTRACTING");
      const res = await analyze({
        data: { base64, fileName: file.name, mimeType: file.type || undefined },
      });
      const duplicated = res?.status === "DOCUMENT_DUPLICATE";
      setStage(
        res?.status === "NEEDS_REVIEW" || res?.summary?.unknownDirection > 0
          ? "NEEDS_REVIEW"
          : "COMPLETED",
      );
      setAnalysis(res);
      toast.success(
        duplicated
          ? "DOCUMENT_DUPLICATE — documento já processado. Reutilizando a análise existente."
          : res?.status === "NEEDS_REVIEW"
            ? `${res.summary.txCount} registros extraídos; há itens que precisam de revisão.`
            : `${res.summary.txCount} ${res?.terminologyLabels?.transactionPlural?.toLowerCase() ?? "transações"} extraídas do documento`,
      );
      qc.invalidateQueries({ queryKey: ["fin-history"] });
      qc.invalidateQueries({ queryKey: ["fin-usage"] });
      if (res?.document_id) {
        try {
          const r = await importDoc({ data: { documentId: res.document_id } });
          qc.invalidateQueries({ queryKey: ["personal-finance"] });
          if (r.imported > 0) toast.success(`Saldo, gastos do mês e quanto sobra atualizados com ${r.imported} lançamentos do documento.`);
        } catch (err: any) {
          if (String(err?.message).includes("NO_ACCOUNT"))
            toast.info("Cadastre sua conta no Financeiro para o documento atualizar seu saldo.");
        }
      }
    } catch (e: any) {
      const msg = String(e?.message ?? "");
      const map: Record<string, string> = {
        LIMIT_REACHED: "Limite de análises atingido.",
        QUOTA_UNAVAILABLE:
          "Não foi possível validar sua cota agora. Nenhum limite foi atingido — tente novamente.",
        OCR_REQUIRED:
          "Este PDF é digitalizado (sem camada de texto). OCR ainda não está disponível — envie o PDF original, OFX ou CSV.",
        NO_VERIFIABLE_DATA:
          "Nenhuma transação verificável foi encontrada no documento. Nada foi inventado.",
        UNSUPPORTED_FORMAT:
          "Formato não suportado. Envie PDF com texto, OFX, XLSX, CSV, TSV ou TXT.",
        DOCUMENT_ANALYSIS_BLOCKED:
          "Não foi possível concluir a leitura de todas as páginas deste documento. A análise foi bloqueada para evitar resultados incompletos.",
        DOCUMENT_INCOMPLETE:
          "A leitura do documento ficou incompleta. A análise foi bloqueada para não apresentar números que não podem ser comprovados.",
        DOCUMENT_LOW_CONFIDENCE:
          "O layout deste documento não pôde ser reconstruído com segurança. A análise foi bloqueada para evitar valores incorretos.",
        DOCUMENT_UNREADABLE:
          "Não foi possível ler este arquivo. Envie um extrato em PDF com texto, OFX, XLSX ou CSV.",
        INVALID_FILE: "Arquivo inválido ou vazio.",
        FILE_TOO_LARGE: "Arquivo maior que 20MB.",
      };
      const key = Object.keys(map).find((k) => msg.includes(k));
      setStage(
        key === "OCR_REQUIRED"
          ? "OCR_PROCESSING"
          : key === "NO_VERIFIABLE_DATA"
            ? "NO_VERIFIABLE_DATA"
            : "FAILED",
      );
      toast.error(key ? map[key]! : "Erro no processamento do documento.");
    } finally {
      setAnalyzing(false);
    }
  };
  // ADAPTIVE TERMINOLOGY — o documento define a linguagem; a Nexora, a interpretação.
  const t = useMemo(() => {
    const L = analysis?.terminologyLabels ?? {};
    return {
      incomeTotal: L.incomeTotal ?? "Total de Entradas",
      expenseTotal: L.expenseTotal ?? "Total de Saídas",
      balance: L.balance ?? "Saldo do Período",
      transactionsTitle: L.transactionsTitle ?? "Transações",
      transactionSingular: (L.transactionSingular ?? "Transação").toLowerCase(),
      transactionPlural: (L.transactionPlural ?? "Transações").toLowerCase(),
      transfersTitle: L.transfersTitle ?? "Transferências internas",
      paymentMethodsTitle: L.paymentMethodsTitle ?? "Formas de Pagamento",
      categoriesTitle: L.categoriesTitle ?? "Categorias",
      distributionTitle: L.distributionTitle ?? "Distribuição de Saídas",
      recurringTitle: L.recurringTitle ?? "Saídas recorrentes confirmadas",
      emptyDistribution: L.emptyDistribution ?? "Nenhum registro válido no documento.",
      adaptive: !!L.adaptive,
      confidence: L.confidence ?? "NONE",
      count: (n: number) =>
        `${n} ${n === 1 ? (L.transactionSingular ?? "transação").toLowerCase() : (L.transactionPlural ?? "transações").toLowerCase()}`,
    };
  }, [analysis]);

  const history = useQuery({ queryKey: ["fin-history"], queryFn: () => getFinanceHistory() });

  const historyItems = (history.data ?? []) as any[];

  return (
    <PageShell
      title="Assistente Financeiro IA"
      description="Transforme seus extratos em insights inteligentes."
    >
      <div className="max-w-6xl mx-auto space-y-6 pb-28 sm:pb-8">
        {/* Header */}
        <div className="rounded-2xl border border-border/60 bg-card/60 p-4 sm:p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="h-11 w-11 shrink-0 rounded-xl bg-violet-500/10 grid place-items-center text-violet-400">
                <Sparkles className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <h3 className="font-semibold text-base sm:text-lg leading-tight truncate">
                  Central Financeira
                </h3>
                <p className="text-xs sm:text-sm text-muted-foreground truncate">
                  IA Nexora Pro •{" "}
                  {usage?.unlimited
                    ? "Conta Dono • Ilimitado"
                    : usage?.total_limit === 1
                      ? "Plano Grátis"
                      : "Plano Pro"}
                </p>
              </div>
            </div>
            <HistoryDialog
              items={historyItems}
              onOpen={(h) => {
                setStage("COMPLETED");
                setAnalysis({
                  ...(h.analysis_result ?? {}),
                  analysis_id: h.id,
                  document_id: h.document_id,
                });
              }}
            />
          </div>

          <div className="mt-4 flex items-center justify-between gap-4 rounded-xl border border-border/50 bg-background/40 px-3 py-2">
            <span className="text-xs uppercase tracking-wider text-muted-foreground">
              Uso mensal
            </span>
            <span className="text-lg font-bold text-violet-400">
              {usage?.used_count ?? 0}
              <span className="text-xs font-normal text-muted-foreground">
                {" "}
                / {usage?.total_limit ?? 1}
              </span>
            </span>
          </div>
        </div>

        {/* Main Content */}
        {!analysis ? (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-2xl border border-dashed border-border/60 bg-card/40 p-6 sm:p-10 text-center"
          >
            <div className="h-14 w-14 sm:h-16 sm:w-16 rounded-2xl bg-primary/10 grid place-items-center mx-auto mb-4">
              <FileUp className="h-7 w-7 text-primary" />
            </div>
            <h2 className="text-lg sm:text-2xl font-bold mb-2 text-balance">
              Arraste seu extrato aqui
            </h2>
            <p className="text-xs sm:text-sm text-muted-foreground max-w-md mx-auto mb-6 text-pretty">
              PDF com texto, OFX, CSV, TSV ou TXT. PDFs digitalizados (imagem) ainda não são
              suportados — OCR indisponível.
            </p>
            <input
              type="file"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
              className="hidden"
              id="file"
            />
            <Button
              variant="outline"
              size="lg"
              className="w-full sm:w-auto"
              onClick={() => document.getElementById("file")?.click()}
            >
              Selecionar arquivo
            </Button>

            {file && (
              <div className="mt-5 mx-auto flex max-w-md items-center justify-between gap-3 rounded-xl border border-border/50 bg-background/60 p-3 text-left">
                <div className="min-w-0">
                  <div className="text-sm font-medium truncate">{file.name}</div>
                  <div className="text-[11px] text-muted-foreground">
                    {(file.size / 1024).toFixed(0)} KB
                  </div>
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setFile(null)}
                  disabled={analyzing}
                >
                  <XCircle className="h-4 w-4" />
                </Button>
              </div>
            )}

            {analyzing && (
              <p className="mt-4 text-xs text-violet-300">
                {STAGE_LABEL[stage] || "Processando..."}
              </p>
            )}

            {/* Ação principal: sempre visível */}
            <div className="mt-6 hidden sm:block">
              <Button
                size="lg"
                onClick={handleUpload}
                disabled={!file || analyzing}
                className="w-full sm:w-auto bg-violet-600 hover:bg-violet-700"
              >
                <Sparkles className="h-4 w-4 mr-2" />
                {analyzing ? STAGE_LABEL[stage] || "Processando..." : "Realizar avaliação"}
              </Button>
            </div>
          </motion.div>
        ) : (
          <div className="space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="text-lg sm:text-2xl font-bold text-balance">
                  {analysis.statement?.institution ?? "Instituição não identificada"}
                </h2>
                <p className="text-xs sm:text-sm text-muted-foreground">
                  Período: {analysis.period} · {t.count(analysis.summary.txCount)} · doc{" "}
                  {String(analysis.document_id ?? "-").slice(0, 8)}
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setAnalysis(null);
                  setFile(null);
                  setStage("IDLE");
                }}
              >
                <FileUp className="h-4 w-4 mr-2" /> Nova avaliação
              </Button>
            </div>

            {(analysis.warnings?.length ||
              analysis.status === "NEEDS_REVIEW" ||
              analysis.reconciliation?.reason === "RECONCILIATION_WARNING" ||
              analysis.summary.unknownDirection > 0 ||
              analysis.summary.internalTransfersIn > 0 ||
              analysis.summary.internalTransfersOut > 0 ||
              analysis.status === "DOCUMENT_DUPLICATE") && (
              <div className="p-4 rounded-2xl border border-amber-500/30 bg-amber-500/5 text-sm space-y-1">
                <div className="flex items-center gap-2 font-medium text-amber-400">
                  <AlertTriangle className="h-4 w-4" /> Integridade dos dados
                </div>
                {analysis.reconciliation?.reason === "RECONCILIATION_WARNING" && (
                  <p>
                    RECONCILIATION_WARNING: saldo declarado não fecha com créditos/débitos extraídos
                    (diferença {brl(analysis.reconciliation.difference)}).
                  </p>
                )}
                {analysis.summary.unknownDirection > 0 && (
                  <p>
                    {t.count(analysis.summary.unknownDirection)} sem direção comprovável
                    (NEEDS_REVIEW) — não foram somadas como receita nem despesa.
                  </p>
                )}
                {(analysis.summary.internalTransfersIn > 0 ||
                  analysis.summary.internalTransfersOut > 0) && (
                  <p>
                    Movimentação entre contas próprias detectada (entradas{" "}
                    {brl(analysis.summary.internalTransfersIn)} · saídas{" "}
                    {brl(analysis.summary.internalTransfersOut)}) — excluída de receita e despesa
                    reais.
                  </p>
                )}
                {analysis.status === "DOCUMENT_DUPLICATE" && (
                  <p>DOCUMENT_DUPLICATE: análise reaproveitada; nenhuma transação foi duplicada.</p>
                )}
                {analysis.status === "NEEDS_REVIEW" && (
                  <p>
                    A avaliação não foi marcada como concluída porque a leitura integral ou a
                    reconciliação precisa de revisão.
                  </p>
                )}
                {(analysis.documentRead?.unparsed_rows ?? [])
                  .slice(0, 5)
                  .map((row: any, i: number) => (
                    <p key={`unparsed-${i}`}>
                      Página {row.page}: registro não interpretado — “{row.text}”.
                    </p>
                  ))}
                {(analysis.warnings ?? []).map((w: string, i: number) => (
                  <p key={i}>{w}</p>
                ))}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <StatCard
                label={t.expenseTotal}
                value={analysis.summary.totalSpent}
                icon={ArrowDownRight}
                color="text-rose-400"
              />
              <StatCard
                label={t.incomeTotal}
                value={analysis.summary.totalReceived}
                icon={ArrowUpRight}
                color="text-emerald-400"
              />
              <StatCard
                label={t.balance}
                value={analysis.summary.balance}
                icon={Wallet}
                color="text-violet-400"
              />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              <DistributionChart
                slices={analysis.chart ?? []}
                title={t.distributionTitle}
                empty={t.emptyDistribution}
                countLabel={t.count}
              />

              <div className="p-6 bg-card rounded-3xl border border-border/60">
                <h3 className="font-semibold mb-6 flex items-center gap-2">
                  <Sparkles className="h-5 w-5 text-violet-400" /> Insights & Sugestões
                </h3>
                <div className="space-y-4">
                  {analysis.insights.suggestions.map((s: string, i: number) => (
                    <div
                      key={i}
                      className="flex gap-3 p-4 bg-background rounded-xl border border-border/40"
                    >
                      <div className="h-6 w-6 rounded-full bg-violet-500/10 grid place-items-center text-violet-400 shrink-0">
                        <CheckCircle2 className="h-3 w-3" />
                      </div>
                      <p className="text-sm pt-0.5">{s}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {analysis.outputs?.length > 0 && (
              <div className="p-6 bg-card rounded-3xl border border-border/60">
                <h3 className="font-semibold mb-2 flex items-center gap-2">
                  <CheckCircle2 className="h-5 w-5 text-sky-400" /> Leitura do documento
                </h3>
                <p className="text-[11px] text-muted-foreground mb-5">
                  {analysis.documentRead?.processed_pages ?? 0}/
                  {analysis.documentRead?.total_pages ?? 0} páginas lidas ·{" "}
                  {analysis.documentRead?.extracted_transactions ?? 0} registros com origem no
                  arquivo · terminologia{" "}
                  {analysis.documentRead?.terminology_profile?.adaptive ? "do documento" : "neutra"}
                </p>
                <div className="grid gap-3 md:grid-cols-3">
                  {(["FACT", "OBSERVATION", "OPPORTUNITY"] as const).map((kind) => (
                    <div key={kind} className="space-y-2">
                      <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
                        {kind === "FACT"
                          ? "Fatos"
                          : kind === "OBSERVATION"
                            ? "Observações"
                            : "Oportunidades"}
                      </div>
                      {analysis.outputs
                        .filter((o: any) => o.kind === kind)
                        .slice(0, 6)
                        .map((o: any, i: number) => (
                          <div
                            key={i}
                            className="p-3 rounded-xl border border-border/40 bg-background/60 text-xs"
                          >
                            <p>{o.text}</p>
                            {o.saving_label && (
                              <div className="mt-1 text-[10px] text-muted-foreground">
                                {o.saving_label}
                              </div>
                            )}
                          </div>
                        ))}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {analysis.opportunities?.length > 0 && (
              <div className="p-6 bg-card rounded-3xl border border-border/60">
                <h3 className="font-semibold mb-6 flex items-center gap-2">
                  <Sparkles className="h-5 w-5 text-emerald-400" /> Oportunidades de economia
                </h3>
                <div className="grid gap-4 md:grid-cols-2">
                  {analysis.opportunities.map((o: any, i: number) => (
                    <div
                      key={i}
                      className="p-4 rounded-2xl border border-border/40 bg-background/60 space-y-1"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-sm font-semibold min-w-0">
                          <AdaptiveLabel text={o.category} />
                        </span>
                        <span
                          className={`text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-full ${o.potential === "alto" ? "bg-emerald-500/15 text-emerald-400" : o.potential === "moderado" ? "bg-amber-500/15 text-amber-400" : "bg-muted text-muted-foreground"}`}
                        >
                          potencial {o.potential}
                        </span>
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {t.count(o.transactions)} · R${" "}
                        {o.total.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                      </div>
                      <p className="text-sm pt-1">{o.recommendation}</p>
                      <div className="text-[11px] text-muted-foreground">{o.saving_label}</div>
                      {o.reason && (
                        <div className="text-[11px] text-muted-foreground/80">{o.reason}</div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              <div className="p-6 bg-card rounded-3xl border border-border/60">
                <h3 className="font-semibold mb-6 flex items-center gap-2">
                  <PieChart className="h-5 w-5 text-violet-400" /> Estabelecimentos Frequentes
                </h3>
                <div className="space-y-4">
                  {analysis.establishments.map((e: any, i: number) => (
                    <div
                      key={i}
                      className="flex justify-between items-center p-3 bg-background/50 rounded-xl"
                    >
                      <div className="flex items-center gap-3">
                        <div className="h-8 w-8 rounded-lg bg-muted grid place-items-center text-xs font-bold uppercase">
                          {e.name.substring(0, 2)}
                        </div>
                        <div>
                          <div className="text-sm font-medium min-w-0">
                            <AdaptiveLabel text={e.name} />
                          </div>
                          <div className="text-[10px] text-muted-foreground uppercase">
                            {t.count(e.count)}
                          </div>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-sm font-bold">
                          R$ {e.total.toLocaleString("pt-BR")}
                        </div>
                        <div className="text-[10px] text-muted-foreground">
                          Média: R$ {e.avg.toLocaleString("pt-BR")}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="p-6 bg-card rounded-3xl border border-border/60">
                <h3 className="font-semibold mb-6 flex items-center gap-2">
                  <CreditCard className="h-5 w-5 text-violet-400" /> {t.paymentMethodsTitle}
                </h3>
                <div className="h-[200px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <RePie>
                      <Pie
                        data={analysis.paymentMethods}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={60}
                        outerRadius={80}
                      >
                        {analysis.paymentMethods.map((entry: any, index: number) => (
                          <Cell
                            key={`cell-p-${index}`}
                            fill={["#8b5cf6", "#3b82f6", "#f59e0b"][index % 3]}
                          />
                        ))}
                      </Pie>
                      <Tooltip />
                    </RePie>
                  </ResponsiveContainer>
                </div>
                <div className="grid grid-cols-3 gap-2 mt-4 text-center">
                  {analysis.paymentMethods.map((p: any, i: number) => (
                    <div key={i}>
                      <div className="text-xs text-muted-foreground">
                        <AdaptiveLabel text={p.name} />
                      </div>
                      <div className="text-sm font-bold">{p.percentage}%</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {analysis.gastosRecorrentes?.length > 0 && (
              <div className="p-6 bg-card rounded-3xl border border-border/60">
                <h3 className="font-semibold mb-6 flex items-center gap-2">
                  <Receipt className="h-5 w-5 text-violet-400" /> {t.recurringTitle}
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {analysis.gastosRecorrentes.map((g: any, i: number) => (
                    <div
                      key={i}
                      className="p-4 bg-background border border-border/40 rounded-2xl flex justify-between items-center"
                    >
                      <div>
                        <div className="text-sm font-bold min-w-0">
                          <AdaptiveLabel text={g.name} />
                        </div>
                        <div className="text-[10px] text-muted-foreground uppercase">
                          {g.frequency} · {g.occurrences}x
                        </div>
                      </div>
                      <div className="text-violet-400 font-bold">
                        R$ {g.value.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {analysis.internalTransfers?.length > 0 && (
              <div className="p-6 bg-card rounded-3xl border border-border/60">
                <h3 className="font-semibold mb-4 flex items-center gap-2">
                  <Receipt className="h-5 w-5 text-sky-400" /> {t.transfersTitle}
                </h3>
                <p className="text-xs text-muted-foreground mb-4">
                  Movimentações entre contas próprias — não contam como receita nem despesa.
                </p>
                <div className="space-y-2">
                  {analysis.internalTransfers.map((t: any, i: number) => (
                    <div
                      key={i}
                      className="flex justify-between items-center p-3 bg-background/50 rounded-xl"
                    >
                      <div className="flex items-center gap-4">
                        <span className="text-xs font-mono text-muted-foreground">
                          {formatDateBR(t.date)}
                        </span>
                        <span className="text-sm">{t.description}</span>
                      </div>
                      <span className="text-sm font-bold text-sky-400">
                        R$ {t.value.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="p-6 bg-card rounded-3xl border border-border/60">
              <div className="flex justify-between items-center mb-6">
                <h3 className="font-semibold flex items-center gap-2">
                  <History className="h-5 w-5 text-violet-400" /> Maiores Compras
                </h3>
                <div className="text-xs text-muted-foreground uppercase tracking-wider">
                  Ordenado por valor
                </div>
              </div>
              <div className="space-y-2">
                {analysis.maioresCompras.map((m: any, i: number) => (
                  <div
                    key={i}
                    className="flex justify-between items-center p-3 hover:bg-background/50 rounded-xl transition-colors"
                  >
                    <div className="flex items-center gap-4">
                      <div className="text-xs text-muted-foreground font-mono">
                        {formatDateBR(m.date)}
                      </div>
                      <div>
                        <div className="text-sm font-medium">{m.establishment}</div>
                        <div className="text-[10px] text-muted-foreground">
                          Origem: página {m.source_page ?? "?"} · “
                          {(m.source_text ?? "").slice(0, 60)}”
                        </div>
                      </div>
                    </div>
                    <div className="text-sm font-bold text-rose-400">
                      R$ {m.value.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="p-6 bg-card rounded-3xl border border-border/60">
              <h3 className="font-semibold mb-4 flex items-center gap-2">
                <History className="h-5 w-5 text-muted-foreground" /> Histórico (outros documentos)
              </h3>
              <div className="space-y-2">
                {(history.data ?? [])
                  .filter((h: any) => h.document_id !== analysis.document_id)
                  .slice(0, 8)
                  .map((h: any) => (
                    <button
                      key={h.id}
                      type="button"
                      disabled={!h.analysis_result}
                      onClick={() =>
                        setAnalysis({
                          ...(h.analysis_result ?? {}),
                          analysis_id: h.id,
                          document_id: h.document_id,
                        })
                      }
                      className="w-full flex justify-between items-center p-3 bg-background/50 rounded-xl text-sm text-left hover:bg-background disabled:opacity-50"
                    >
                      <div>
                        <div className="font-medium">{h.file_name}</div>
                        <div className="text-[10px] text-muted-foreground uppercase">
                          {h.period ?? "Período não identificado"} · {h.tx_count ?? 0}{" "}
                          {(
                            h.analysis_result?.terminologyLabels?.transactionPlural ?? "transações"
                          ).toLowerCase()}
                        </div>
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {new Date(h.created_at).toLocaleDateString("pt-BR")}
                      </div>
                    </button>
                  ))}
                {!(history.data ?? []).filter((h: any) => h.document_id !== analysis.document_id)
                  .length && (
                  <p className="text-sm text-muted-foreground">Nenhuma análise anterior.</p>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Barra de ação fixa (mobile) */}
      {!analysis && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border/60 bg-background/95 backdrop-blur p-3 sm:hidden">
          <Button
            size="lg"
            onClick={handleUpload}
            disabled={!file || analyzing}
            className="w-full bg-violet-600 hover:bg-violet-700"
          >
            <Sparkles className="h-4 w-4 mr-2" />
            {analyzing ? STAGE_LABEL[stage] || "Processando..." : "Realizar avaliação"}
          </Button>
        </div>
      )}
    </PageShell>
  );
}

function HistoryDialog({ items, onOpen }: { items: any[]; onOpen: (h: any) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="shrink-0">
          <History className="h-4 w-4 sm:mr-2" />
          <span className="hidden sm:inline">Histórico</span>
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Histórico de avaliações</DialogTitle>
        </DialogHeader>
        <div className="max-h-[60vh] space-y-2 overflow-y-auto pr-1">
          {items.length === 0 && (
            <p className="text-sm text-muted-foreground">Nenhuma avaliação ainda.</p>
          )}
          {items.map((h: any) => (
            <button
              key={h.id}
              type="button"
              disabled={!h.analysis_result}
              onClick={() => {
                onOpen(h);
                setOpen(false);
              }}
              className="w-full flex items-center justify-between gap-3 rounded-xl border border-border/50 bg-background/50 p-3 text-left transition-colors hover:bg-background disabled:opacity-50"
            >
              <div className="min-w-0">
                <div className="text-sm font-medium truncate">{h.file_name}</div>
                <div className="text-[10px] uppercase text-muted-foreground truncate">
                  {h.period ?? "Período não identificado"} · {h.tx_count ?? 0} transações
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0 text-xs text-muted-foreground">
                {new Date(h.created_at).toLocaleDateString("pt-BR")}
                <ChevronRight className="h-4 w-4" />
              </div>
            </button>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function DistributionChart({
  slices,
  title = "Distribuição de Saídas",
  empty = "Nenhum registro válido no documento.",
  countLabel = (n: number) => `${n} ${n === 1 ? "transação" : "transações"}`,
}: {
  slices: any[];
  title?: string;
  empty?: string;
  countLabel?: (n: number) => string;
}) {
  const [selected, setSelected] = useState<number | null>(null);
  const active = selected !== null ? slices[selected] : null;
  const colors = ["#8b5cf6", "#10b981", "#ef4444", "#f59e0b", "#3b82f6", "#ec4899", "#64748b"];
  return (
    <div className="p-6 bg-card rounded-3xl border border-border/60">
      <h3 className="font-semibold mb-6 flex items-center gap-2">
        <PieChart className="h-5 w-5 text-violet-400" /> {title}
      </h3>
      {slices.length === 0 ? (
        <p className="text-sm text-muted-foreground">{empty}</p>
      ) : (
        <>
          <div className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <RePie>
                <Pie
                  data={slices}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={62}
                  outerRadius={100}
                  paddingAngle={2}
                  onClick={(_: any, index: number) =>
                    setSelected(index === selected ? null : index)
                  }
                >
                  {slices.map((_s, i) => (
                    <Cell
                      key={i}
                      fill={colors[i % colors.length]}
                      opacity={selected === null || selected === i ? 1 : 0.35}
                    />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(v: any) =>
                    `R$ ${Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`
                  }
                />
              </RePie>
            </ResponsiveContainer>
          </div>
          <div className="mt-4 space-y-1">
            {slices.map((s, i) => (
              <button
                key={i}
                type="button"
                onClick={() => setSelected(i === selected ? null : i)}
                className={`w-full flex items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-sm transition-colors ${selected === i ? "bg-background" : "hover:bg-background/60"}`}
              >
                <span className="flex items-center gap-2 min-w-0">
                  <span
                    className="h-2.5 w-2.5 rounded-full shrink-0"
                    style={{ background: colors[i % colors.length] }}
                  />
                  <AdaptiveLabel text={s.name} className="text-left" expandOnClick={false} />
                </span>
                <span className="shrink-0 text-muted-foreground">
                  R$ {s.value.toLocaleString("pt-BR", { minimumFractionDigits: 2 })} ·{" "}
                  {s.percentage}%
                </span>
              </button>
            ))}
          </div>
          {active && (
            <div className="mt-3 rounded-xl border border-border/50 bg-background/60 p-3 text-sm">
              <div className="font-semibold">
                <AdaptiveLabel text={active.name} />
              </div>
              <div className="text-muted-foreground text-xs mt-1">
                R$ {active.value.toLocaleString("pt-BR", { minimumFractionDigits: 2 })} ·{" "}
                {active.percentage}% · {countLabel(active.transactions)}
              </div>
              {active.merchants?.length > 0 && (
                <div className="text-xs mt-1">Principais: {active.merchants.join(", ")}</div>
              )}
              {active.grouped && (
                <div className="text-[11px] text-muted-foreground mt-1">
                  Agrupamento determinístico de categorias menores.
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}

function StatCard({
  label,
  value,
  icon: Icon,
  color,
}: {
  label: string;
  value: number;
  icon: any;
  color: string;
}) {
  return (
    <div className="p-6 bg-card rounded-3xl border border-border/60">
      <div className="flex items-center gap-2 mb-2 text-muted-foreground">
        <Icon className={`h-4 w-4 ${color}`} /> {label}
      </div>
      <div className="text-3xl font-bold tracking-tight">
        R$ {value.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
      </div>
    </div>
  );
}
