/**
 * NEXORA — MEUS DOMÍNIOS.
 * Centro oficial de gerenciamento de domínios da conta: buscar, registrar,
 * conectar, apontar para sites, DNS, SSL, renovação, transferência e histórico.
 */
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import {
  Activity, AlertTriangle, ArrowLeftRight, CheckCircle2, Clock, Copy, Globe, Link2, Loader2,
  Plus, RefreshCw, Search, ShieldCheck, Star, Trash2,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { brl } from "@/lib/domains/tld-catalog";
import {
  claimPlanDomain, connectExternalDomain, createDomainOrder, deleteDnsRecord, getDomainsOverview, listDnsRecords,
  removeDomain, renewDomain, searchDomainAvailability, startDomainTransfer, updateDomainSettings,
  upsertDnsRecord, verifyDomainNow, quoteDomainPrice, getDomainCatalog,
} from "@/lib/domains.functions";
import { CheckoutDialog } from "@/components/billing/checkout-dialog";

export const Route = createFileRoute("/_authenticated/dominios")({
  component: DomainsPage,
  head: () => ({
    meta: [
      { title: "Domínios · Nexora" },
      { name: "description", content: "Veja todos os domínios que a Nexora oferece, registre com preço final e conecte ao seu site." },
      { property: "og:title", content: "Domínios · Nexora" },
      { property: "og:description", content: "Catálogo completo de domínios da Nexora com preços de registro e renovação." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});


const NEXORA_A = "185.158.133.1";

const STATUS: Record<string, { label: string; cls: string }> = {
  active: { label: "Conectado", cls: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30" },
  pending: { label: "Aguardando DNS", cls: "bg-amber-500/15 text-amber-300 border-amber-500/30" },
  verifying: { label: "Verificando", cls: "bg-sky-500/15 text-sky-300 border-sky-500/30" },
  propagating: { label: "Propagando", cls: "bg-sky-500/15 text-sky-300 border-sky-500/30" },
  failed: { label: "Erro de configuração", cls: "bg-rose-500/15 text-rose-300 border-rose-500/30" },
};
const statusOf = (s?: string) => STATUS[s ?? "pending"] ?? STATUS["pending"]!;

const daysLeft = (iso?: string | null) => (iso ? Math.ceil((new Date(iso).getTime() - Date.now()) / 864e5) : null);
const newKey = () => (globalThis.crypto?.randomUUID?.() ?? `k-${Date.now()}-${Math.random().toString(36).slice(2)}`);

function copy(text: string) {
  navigator.clipboard.writeText(text).then(() => toast.success("Copiado"));
}

function DomainsPage() {
  const qc = useQueryClient();
  const overviewFn = useServerFn(getDomainsOverview);
  const overview = useQuery({ queryKey: ["domains-overview"], queryFn: () => overviewFn({ data: {} } as never) });
  const refresh = () => qc.invalidateQueries({ queryKey: ["domains-overview"] });

  const data = overview.data as any;
  const summary = data?.summary ?? { active: 0, expiring: 0, pending: 0, ssl: 0 };
  const [tab, setTab] = useState("catalogo");
  const [prefill, setPrefill] = useState("");
  const [siteId, setSiteId] = useState("");

  const pickTld = (tld: string) => {
    setPrefill(tld);
    setTab("registrar");
  };


  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 p-4 md:p-8">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">Domínios</h1>
        <p className="text-sm text-muted-foreground">
          Todos os domínios que a Nexora oferece, com preço final de registro e renovação — compre e conecte ao seu site.
        </p>
      </header>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Metric icon={CheckCircle2} label="Conectados" value={summary.active} tone="text-emerald-300" />
        <Metric icon={Clock} label="Expirando em breve" value={summary.expiring} tone="text-amber-300" />
        <Metric icon={Loader2} label="Em configuração" value={summary.pending} tone="text-sky-300" />
        <Metric icon={ShieldCheck} label="SSL ativo" value={summary.ssl} tone="text-emerald-300" />
      </div>

      {data && !data.isPro && (
        <Card className="flex items-center gap-3 border-amber-500/30 bg-amber-500/5 p-4 text-sm">
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-300" />
          <span>Domínios personalizados fazem parte do Plano Pro. Faça o teste grátis para liberar o registro e a conexão de domínios.</span>
        </Card>
      )}

      {data?.isPro && (
        <Card className="flex flex-col gap-2 border-sky-500/30 bg-sky-500/5 p-4 text-sm sm:flex-row sm:items-center sm:gap-3">
          <ShieldCheck className="h-4 w-4 shrink-0 text-sky-300" />
          <div className="space-y-1">
            <p className="font-medium">
              {data.plan === "pro_plus"
                ? "Escolha até 3 domínios personalizados da sua escolha para os projetos que você quiser."
                : "Escolha um domínio personalizado da sua escolha para o projeto que você quiser."}
            </p>
            <p className="text-xs text-muted-foreground">
              {`Seu plano inclui ${data.domainAllowance === 1 ? "1 domínio personalizado" : `${data.domainAllowance} domínios personalizados`} por conta — ${Math.max(0, (data.domainAllowance ?? 0) - (data.domainsUsed ?? 0))} disponível(is) agora.`}
            </p>
          </div>
        </Card>
      )}

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="flex w-full flex-wrap justify-start">
          <TabsTrigger value="catalogo">Catálogo</TabsTrigger>
          <TabsTrigger value="meus">Meus domínios</TabsTrigger>
          <TabsTrigger value="registrar">Registrar novo</TabsTrigger>
          <TabsTrigger value="conectar">Conectar existente</TabsTrigger>
          <TabsTrigger value="transferir">Transferir</TabsTrigger>
          <TabsTrigger value="atividade">Atividade</TabsTrigger>
        </TabsList>

        <TabsContent value="catalogo" className="mt-4">
          <CatalogTab
            onPick={pickTld}
            sites={data?.sites ?? []}
            siteId={siteId}
            onSiteChange={setSiteId}
            planInfo={data ? { isPro: data.isPro, plan: data.plan, domainAllowance: data.domainAllowance, domainsUsed: data.domainsUsed } : null}
          />
        </TabsContent>


        <TabsContent value="meus" className="mt-4">
          {overview.isLoading ? (
            <Card className="p-6 text-sm text-muted-foreground">Carregando seus domínios…</Card>
          ) : !data?.domains?.length ? (
            <Card className="space-y-2 p-8 text-center">
              <Globe className="mx-auto h-8 w-8 text-muted-foreground" />
              <p className="text-sm font-medium">Você ainda não tem domínios</p>
              <p className="text-sm text-muted-foreground">Registre um novo domínio ou conecte um que você já possui.</p>
            </Card>
          ) : (
            <div className="space-y-3">
              {data.domains.map((d: any) => (
                <DomainCard key={d.id} domain={d} sites={data.sites ?? []} onChanged={refresh} />
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="registrar" className="mt-4">
          <RegisterTab sites={data?.sites ?? []} onChanged={refresh} prefill={prefill} defaultProjectId={siteId} />
        </TabsContent>


        <TabsContent value="conectar" className="mt-4">
          <ConnectTab sites={data?.sites ?? []} onChanged={refresh} />
        </TabsContent>

        <TabsContent value="transferir" className="mt-4">
          <TransferTab onChanged={refresh} />
        </TabsContent>

        <TabsContent value="atividade" className="mt-4">
          <Card className="p-4">
            <h2 className="mb-3 flex items-center gap-2 text-sm font-medium"><Activity className="h-4 w-4" /> Histórico da conta</h2>
            {!data?.events?.length ? (
              <p className="text-sm text-muted-foreground">Nenhuma atividade registrada ainda.</p>
            ) : (
              <ul className="space-y-2 text-sm">
                {data.events.map((e: any) => (
                  <li key={e.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-border/40 pb-2">
                    <span className="font-medium">{e.domain}</span>
                    <span className="text-muted-foreground">{e.event}</span>
                    <span className="text-xs text-muted-foreground">{new Date(e.created_at).toLocaleString("pt-BR")}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

function Metric({ icon: Icon, label, value, tone }: { icon: any; label: string; value: number; tone: string }) {
  return (
    <Card className="flex items-center gap-3 p-4">
      <Icon className={`h-5 w-5 ${tone}`} />
      <div>
        <div className="text-xl font-semibold">{value}</div>
        <div className="text-xs text-muted-foreground">{label}</div>
      </div>
    </Card>
  );
}

/* ── Catálogo de domínios oferecidos ───────────────────────────────────── */

type PlanInfo = { isPro: boolean; plan: string; domainAllowance: number; domainsUsed: number } | null;

function CatalogTab({
  onPick, sites, siteId, onSiteChange, planInfo,
}: {
  onPick: (tld: string) => void;
  sites: Array<{ id: string; name: string }>;
  siteId: string;
  onSiteChange: (v: string) => void;
  planInfo: PlanInfo;
}) {
  const catalogFn = useServerFn(getDomainCatalog);
  const catalog = useQuery({ queryKey: ["domain-catalog"], queryFn: () => catalogFn({ data: {} } as never) as Promise<any> });
  const [filter, setFilter] = useState("");
  const [category, setCategory] = useState("all");
  const [compose, setCompose] = useState<any>(null);


  const items = (catalog.data?.items ?? []) as any[];
  const categories = (catalog.data?.categories ?? []) as string[];

  const visible = useMemo(() => {
    const q = filter.trim().toLowerCase().replace(/^\./, "");
    return items
      .filter((i) => (category === "all" ? true : i.category === category))
      .filter((i) => (q ? String(i.tld).toLowerCase().includes(q) : true))
      .sort((a, b) => Number(!!b.featured) - Number(!!a.featured) || String(a.tld).localeCompare(String(b.tld)));
  }, [items, filter, category]);

  const chosen = sites.find((s) => s.id === siteId);

  const picker = (
    <Card className="space-y-2 p-4">
      <div className="flex items-center gap-2 text-sm font-medium"><Globe className="h-4 w-4" /> Escolher o site</div>
      <p className="text-xs text-muted-foreground">Escolha o site que vai usar o domínio. As opções de domínio aparecem logo abaixo.</p>
      <Select value={siteId} onValueChange={onSiteChange}>
        <SelectTrigger className="md:w-80"><SelectValue placeholder="Escolher site" /></SelectTrigger>
        <SelectContent>
          {sites.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
          <SelectItem value="none">Decidir depois</SelectItem>
        </SelectContent>
      </Select>
    </Card>
  );

  if (catalog.isLoading) return <div className="space-y-4">{picker}<Card className="p-6 text-sm text-muted-foreground">Carregando catálogo de domínios…</Card></div>;
  if (catalog.isError) return <div className="space-y-4">{picker}<Card className="p-6 text-sm text-muted-foreground">Não foi possível carregar o catálogo agora.</Card></div>;

  return (
    <div className="space-y-4">
      {picker}

      {!siteId && sites.length > 0 ? (
        <Card className="p-6 text-sm text-muted-foreground">
          Escolha um site acima para ver os domínios disponíveis — ou selecione “Decidir depois” para navegar sem conectar agora.
        </Card>
      ) : (
      <>
      <Card className="flex flex-col gap-2 p-4 md:flex-row">
        <Input placeholder="Filtrar extensão (.com, .br, .app…)" value={filter} onChange={(e) => setFilter(e.target.value)} />
        <Select value={category} onValueChange={setCategory}>
          <SelectTrigger className="md:w-56"><SelectValue placeholder="Categoria" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todas as categorias</SelectItem>
            {categories.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
          </SelectContent>
        </Select>
      </Card>

      <p className="text-xs text-muted-foreground">
        {visible.length} extensões disponíveis para compra na Nexora{chosen ? ` · conectando a “${chosen.name}”` : ""}.
      </p>


      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
        {visible.map((i) => (
          <Card key={i.tld} className="flex flex-col gap-2 p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-lg font-semibold">.{String(i.tld).replace(/^\./, "")}</span>
              {i.featured ? <Badge variant="secondary" className="text-[10px]">destaque</Badge> : null}
            </div>
            <div className="text-xs text-muted-foreground">{i.category}{i.requiresDocument ? " · exige documento" : ""}</div>
            <div className="text-sm">
              {i.priceCents === null ? (
                <span className="text-muted-foreground">Preço sob consulta</span>
              ) : (
                <>
                  <span className="font-medium">{brl(i.priceCents)}</span>
                  <span className="text-muted-foreground"> / ano</span>
                  {i.renewalCents ? <div className="text-xs text-muted-foreground">renova por {brl(i.renewalCents)}/ano</div> : null}
                </>
              )}
            </div>
            {i.promotion ? <div className="text-xs text-emerald-500">{i.promotion}</div> : null}
            <div className="mt-auto flex gap-2">
              <Button size="sm" className="flex-1 gap-1" onClick={() => setCompose(i)}>
                <Search className="h-4 w-4" /> Verificar e comprar
              </Button>
              <Button size="sm" variant="ghost" onClick={() => onPick(String(i.tld))}>Buscar</Button>
            </div>
          </Card>
        ))}
      </div>
      </>
      )}

      {compose && (
        <ComposeDomainDialog
          entry={compose}
          sites={sites}
          defaultProjectId={siteId}
          onClose={() => setCompose(null)}
          planInfo={planInfo}
        />
      )}
    </div>

  );
}

/* ── Painel de composição do domínio ───────────────────────────────────── */

function ComposeDomainDialog({
  entry,
  sites,
  defaultProjectId,
  onClose,
  planInfo,
}: {
  entry: any;
  sites: Array<{ id: string; name: string }>;
  defaultProjectId?: string;
  onClose: () => void;
  planInfo: PlanInfo;
}) {
  const searchFn = useServerFn(searchDomainAvailability);
  const tld = String(entry.tld).replace(/^\./, "");
  const [label, setLabel] = useState("");
  const [target, setTarget] = useState<any>(null);

  const clean = label.trim().toLowerCase().replace(/[^a-z0-9-]/g, "").replace(/^-+|-+$/g, "");
  const freeRemaining = planInfo?.isPro ? Math.max(0, (planInfo.domainAllowance ?? 0) - (planInfo.domainsUsed ?? 0)) : 0;
  const canClaimFree = freeRemaining > 0;

  const check = useMutation({
    mutationFn: () => searchFn({ data: { query: `${clean}.${tld}` } }) as Promise<any>,
    onError: (e: Error) => toast.error(e.message || "Não foi possível verificar agora."),
  });
  const result = (check.data?.results ?? []).find((r: any) => r.domain === `${clean}.${tld}`) ?? check.data?.results?.[0];

  if (target) {
    return (
      <RegisterDialog
        target={target}
        sites={sites}
        defaultProjectId={defaultProjectId}
        onClose={() => { setTarget(null); onClose(); }}
        onChanged={() => {}}
      />
    );
  }

  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Como vai ficar seu domínio</DialogTitle>
          <DialogDescription>Edite o nome como quiser — a extensão .{tld} escolhida permanece a mesma.</DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <div className="rounded-lg border border-border/60 bg-muted/20 p-4 text-center">
            <div className="text-xs text-muted-foreground">Seu domínio ficará assim</div>
            <div className="mt-1 break-all text-xl font-semibold">
              <span className="text-primary">{clean || "seunome"}</span>
              <span className="text-muted-foreground">.{tld}</span>
            </div>
          </div>

          <div>
            <Label className="text-xs">Nome do domínio</Label>
            <div className="flex items-center gap-2">
              <Input
                autoFocus
                placeholder="minhaempresa"
                value={label}
                onChange={(e) => { setLabel(e.target.value); check.reset(); }}
              />
              <span className="shrink-0 rounded-md border border-border/60 bg-muted/30 px-2 py-2 text-sm text-muted-foreground">.{tld}</span>
            </div>
          </div>

          <div className="rounded-md border border-border/60 bg-muted/20 p-3 text-xs">
            <div>Registro: {entry.priceCents === null ? "sob consulta" : `${brl(entry.priceCents)} / ano`}</div>
            {entry.renewalCents ? <div className="text-muted-foreground">Renova por {brl(entry.renewalCents)}/ano</div> : null}
            {entry.requiresDocument ? <div className="text-muted-foreground">Exige CPF/CNPJ válido.</div> : null}
          </div>

          {check.isSuccess && result && (
            <div className={`rounded-md border p-3 text-xs ${result.available !== false ? "border-emerald-500/30 bg-emerald-500/5 text-emerald-400" : "border-amber-500/30 bg-amber-500/5 text-amber-300"}`}>
              {result.available === false
                ? `${result.domain} já está registrado. Tente outro nome.`
                : `${result.domain} está disponível para registro.`}
            </div>
          )}
        </div>

        <DialogFooter className="flex-col gap-2 sm:flex-col">
          {check.isSuccess && result && result.available !== false ? (
            <Button className="w-full gap-1" onClick={() => setTarget({ ...result, freeClaim: canClaimFree })}>
              {canClaimFree ? (
                <><Globe className="h-4 w-4" /> Confirmar e conectar o domínio</>
              ) : (
                <><Copy className="h-4 w-4" /> Confirmar e gerar QR Code Pix</>
              )}
            </Button>
          ) : (
            <Button className="w-full gap-1" disabled={clean.length < 2 || check.isPending} onClick={() => check.mutate()}>
              {check.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />} Confirmar domínio
            </Button>
          )}
          <Button variant="ghost" className="w-full" onClick={onClose}>Cancelar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}



/* ── Meus domínios ─────────────────────────────────────────────────────── */

function DomainCard({ domain: d, sites, onChanged }: { domain: any; sites: Array<{ id: string; name: string }>; onChanged: () => void }) {
  const verifyFn = useServerFn(verifyDomainNow);
  const updateFn = useServerFn(updateDomainSettings);
  const renewFn = useServerFn(renewDomain);
  const removeFn = useServerFn(removeDomain);
  const [dnsOpen, setDnsOpen] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [diag, setDiag] = useState<any>(null);
  const st = statusOf(d.status);
  const left = daysLeft(d.expires_at);

  const run = async (fn: () => Promise<unknown>, ok: string) => {
    try {
      await fn();
      toast.success(ok);
      onChanged();
    } catch (e) {
      toast.error((e as Error).message || "Não foi possível concluir a ação.");
    }
  };

  const verify = useMutation({
    mutationFn: () => verifyFn({ data: { id: d.id } }) as Promise<any>,
    onSuccess: (res) => { setDiag(res); onChanged(); },
    onError: (e: Error) => toast.error(e.message || "Não foi possível verificar agora."),
  });

  return (
    <Card className="space-y-3 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Globe className="h-4 w-4 text-muted-foreground" />
          <span className="font-medium">{d.domain}</span>
          {d.is_primary && <Badge variant="outline" className="gap-1 border-amber-500/30 text-amber-300"><Star className="h-3 w-3" /> Principal</Badge>}
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="outline" className={st.cls}>{st.label}</Badge>
          <Badge variant="outline" className={d.ssl_status === "issued" ? "border-emerald-500/30 text-emerald-300" : "border-border text-muted-foreground"}>
            SSL {d.ssl_status === "issued" ? "ativo" : "pendente"}
          </Badge>
        </div>
      </div>

      <div className="grid gap-3 text-xs text-muted-foreground md:grid-cols-3">
        <div>Registro: {d.registered_at ? new Date(d.registered_at).toLocaleDateString("pt-BR") : "—"}</div>
        <div className={left !== null && left < 30 ? "text-amber-300" : ""}>
          Expira: {d.expires_at ? `${new Date(d.expires_at).toLocaleDateString("pt-BR")} (${left} dias)` : "—"}
        </div>
        <div>DNS: {d.dns_mode === "nexora" ? "gerenciado pela Nexora" : "externo"}</div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Select
          value={d.project_id ?? "none"}
          onValueChange={(v) => run(() => updateFn({ data: { id: d.id, projectId: v === "none" ? null : v } }) as Promise<unknown>, "Site atualizado")}
        >
          <SelectTrigger className="h-9 w-56 text-xs"><SelectValue placeholder="Conectar a um site" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="none">Nenhum site conectado</SelectItem>
            {sites.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
          </SelectContent>
        </Select>

        <Button size="sm" variant="outline" className="gap-1" disabled={verify.isPending} onClick={() => verify.mutate()}>
          {verify.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />} Verificar agora
        </Button>
        <Button size="sm" variant="outline" className="gap-1" onClick={() => setDnsOpen(true)}><Link2 className="h-3.5 w-3.5" /> DNS</Button>
        {!d.is_primary && (
          <Button size="sm" variant="outline" className="gap-1" onClick={() => run(() => updateFn({ data: { id: d.id, isPrimary: true } }) as Promise<unknown>, "Definido como principal")}>
            <Star className="h-3.5 w-3.5" /> Tornar principal
          </Button>
        )}
        <Button
          size="sm"
          variant="outline"
          className="gap-1"
          onClick={() => run(() => renewFn({ data: { id: d.id, years: 1, idempotencyKey: newKey() } }) as Promise<unknown>, "Renovação solicitada")}
        >
          <RefreshCw className="h-3.5 w-3.5" /> Renovar
        </Button>
        <label className="ml-auto flex items-center gap-2 text-xs text-muted-foreground">
          Renovação automática
          <Switch checked={!!d.auto_renew} onCheckedChange={(v) => run(() => updateFn({ data: { id: d.id, autoRenew: v } }) as Promise<unknown>, v ? "Renovação automática ativada" : "Renovação automática desativada")} />
        </label>
        <Button size="sm" variant="ghost" className="gap-1 text-rose-300" onClick={() => setConfirmRemove(true)}><Trash2 className="h-3.5 w-3.5" /> Remover</Button>
      </div>

      {(d.status !== "active" || diag) && (
        <div className="space-y-2 rounded-md border border-border/60 bg-muted/20 p-3 text-xs">
          <p className="font-medium">Como apontar seu domínio</p>
          {[
            { type: "A", name: "@", value: NEXORA_A },
            { type: "A", name: "www", value: NEXORA_A },
            { type: "TXT", name: "_nexora", value: `nexora-verify=${d.verification_token ?? ""}` },
          ].map((r) => (
            <div key={r.type + r.name} className="flex flex-wrap items-center gap-2">
              <span className="w-12 text-muted-foreground">{r.type}</span>
              <span className="w-16 text-muted-foreground">{r.name}</span>
              <code className="rounded bg-background px-2 py-1">{r.value}</code>
              <Button size="icon" variant="ghost" className="h-6 w-6" onClick={() => copy(r.value)}><Copy className="h-3 w-3" /></Button>
            </div>
          ))}
          {diag?.checks?.length ? (
            <ul className="mt-2 space-y-1">
              {diag.checks.map((c: any, i: number) => (
                <li key={i} className={c.ok ? "text-emerald-300" : "text-amber-300"}>
                  {c.ok ? "✓" : "•"} {c.area}{c.detail ? ` — ${c.detail}` : ""}
                </li>
              ))}
            </ul>
          ) : null}
          <p className="text-muted-foreground">A propagação de DNS pode levar até 24 horas.</p>
        </div>
      )}

      <DnsDialog open={dnsOpen} onOpenChange={setDnsOpen} domain={d} />

      <AlertDialog open={confirmRemove} onOpenChange={setConfirmRemove}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remover {d.domain}?</AlertDialogTitle>
            <AlertDialogDescription>
              O domínio deixará de apontar para o seu site na Nexora. O registro no registrador não é cancelado.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={() => run(() => removeFn({ data: { id: d.id } }) as Promise<unknown>, "Domínio removido")}>Remover</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}

/* ── DNS ───────────────────────────────────────────────────────────────── */

const DNS_TYPES = ["A", "AAAA", "CNAME", "MX", "TXT", "NS", "CAA", "SRV"];

function DnsDialog({ open, onOpenChange, domain }: { open: boolean; onOpenChange: (v: boolean) => void; domain: any }) {
  const listFn = useServerFn(listDnsRecords);
  const saveFn = useServerFn(upsertDnsRecord);
  const delFn = useServerFn(deleteDnsRecord);
  const qc = useQueryClient();
  const key = ["dns", domain.id];
  const records = useQuery({ queryKey: key, queryFn: () => listFn({ data: { domainId: domain.id } }) as Promise<any[]>, enabled: open });
  const [form, setForm] = useState({ type: "A", name: "@", value: "", ttl: 3600, priority: "" });

  const save = useMutation({
    mutationFn: () =>
      saveFn({
        data: {
          domainId: domain.id,
          type: form.type as any,
          name: form.name || "@",
          value: form.value.trim(),
          ttl: Number(form.ttl) || 3600,
          priority: form.priority === "" ? null : Number(form.priority),
        },
      }) as Promise<unknown>,
    onSuccess: () => { toast.success("Registro salvo"); setForm({ type: "A", name: "@", value: "", ttl: 3600, priority: "" }); qc.invalidateQueries({ queryKey: key }); },
    onError: (e: Error) => toast.error(e.message || "Não foi possível salvar o registro."),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>DNS de {domain.domain}</DialogTitle>
          <DialogDescription>Gerencie os registros DNS e os nameservers deste domínio.</DialogDescription>
        </DialogHeader>

        <div className="space-y-2 rounded-md border border-border/60 p-3 text-xs">
          <p className="font-medium">Nameservers</p>
          {(Array.isArray(domain.nameservers) && domain.nameservers.length ? domain.nameservers : ["ns1.mynexora.org", "ns2.mynexora.org"]).map((ns: string) => (
            <div key={ns} className="flex items-center gap-2">
              <code className="rounded bg-muted px-2 py-1">{ns}</code>
              <Button size="icon" variant="ghost" className="h-6 w-6" onClick={() => copy(ns)}><Copy className="h-3 w-3" /></Button>
            </div>
          ))}
        </div>

        <div className="max-h-64 space-y-2 overflow-y-auto">
          {records.isLoading ? (
            <p className="text-sm text-muted-foreground">Carregando registros…</p>
          ) : !records.data?.length ? (
            <p className="text-sm text-muted-foreground">Nenhum registro personalizado ainda.</p>
          ) : (
            records.data.map((r: any) => (
              <div key={r.id} className="flex flex-wrap items-center gap-2 rounded-md border border-border/50 px-3 py-2 text-xs">
                <Badge variant="outline">{r.type}</Badge>
                <span className="w-20 truncate">{r.name}</span>
                <code className="flex-1 truncate">{r.value}</code>
                <span className="text-muted-foreground">TTL {r.ttl}</span>
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-6 w-6 text-rose-300"
                  onClick={async () => { await (delFn({ data: { id: r.id } }) as Promise<unknown>); qc.invalidateQueries({ queryKey: key }); }}
                >
                  <Trash2 className="h-3 w-3" />
                </Button>
              </div>
            ))
          )}
        </div>

        <div className="grid gap-2 md:grid-cols-6">
          <Select value={form.type} onValueChange={(v) => setForm({ ...form, type: v })}>
            <SelectTrigger className="md:col-span-1"><SelectValue /></SelectTrigger>
            <SelectContent>{DNS_TYPES.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
          </Select>
          <Input className="md:col-span-1" placeholder="nome" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <Input className="md:col-span-2" placeholder="valor" value={form.value} onChange={(e) => setForm({ ...form, value: e.target.value })} />
          <Input className="md:col-span-1" type="number" placeholder="TTL" value={form.ttl} onChange={(e) => setForm({ ...form, ttl: Number(e.target.value) })} />
          <Input className="md:col-span-1" type="number" placeholder="prio" value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })} />
        </div>

        <DialogFooter>
          <Button disabled={!form.value.trim() || save.isPending} onClick={() => save.mutate()} className="gap-1">
            {save.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />} Adicionar registro
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ── Registrar ─────────────────────────────────────────────────────────── */

function RegisterTab({ sites, onChanged, prefill, defaultProjectId }: { sites: Array<{ id: string; name: string }>; onChanged: () => void; prefill?: string; defaultProjectId?: string }) {
  const searchFn = useServerFn(searchDomainAvailability);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<any[]>([]);
  const [target, setTarget] = useState<any>(null);
  const suffix = prefill ? `.${prefill.replace(/^\./, "")}` : "";
  useEffect(() => {
    if (!suffix) return;
    setQuery((q) => {
      const base = q.replace(/\.[a-z.]+$/i, "").trim();
      return base ? `${base}${suffix}` : suffix;
    });
  }, [suffix]);

  const searching = useMutation({
    mutationFn: (q: string) => searchFn({ data: { query: q } }) as Promise<any>,
    onSuccess: (r) => setResults(r.results ?? []),
    onError: (e: Error) => toast.error(e.message || "Busca indisponível no momento."),
  });

  return (
    <div className="space-y-4">
      <Card className="p-4">
        <form
          className="flex flex-col gap-2 md:flex-row"
          onSubmit={(e) => { e.preventDefault(); if (query.trim().length >= 2) searching.mutate(query); }}
        >
          <Input placeholder="minhaempresa ou minhaempresa.com.br" value={query} onChange={(e) => setQuery(e.target.value)} />
          <Button type="submit" disabled={searching.isPending || query.trim().length < 2} className="gap-1">
            {searching.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />} Pesquisar
          </Button>
        </form>
      </Card>

      {results.map((r) => (
        <Card key={r.domain} className="flex flex-wrap items-center justify-between gap-3 p-4">
          <div>
            <div className="font-medium">
              {r.domain}
              {r.priority === "CRITICAL" && <span className="ml-2 rounded bg-primary/10 px-1.5 py-0.5 text-[10px] text-primary">mais procurado</span>}
              {r.promotion && <span className="ml-2 rounded bg-emerald-500/10 px-1.5 py-0.5 text-[10px] text-emerald-500">{r.promotion}</span>}
            </div>
            <div className="text-xs text-muted-foreground">
              {r.available === false ? "Indisponível" : "Disponível"}
              {r.note ? ` · ${r.note}` : ""}
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="text-right text-xs">
              {r.available === false || r.priceCents === null ? (
                <div className="text-muted-foreground">{r.available === false ? "Indisponível" : "Preço sob consulta"}</div>
              ) : (
                <>
                  <div className="font-medium">
                    {r.discountCents > 0 && r.basePriceCents ? <span className="mr-1 text-muted-foreground line-through">{brl(r.basePriceCents)}</span> : null}
                    {brl(r.priceCents)}<span className="text-muted-foreground"> / ano</span>
                  </div>
                  {r.renewalCents ? <div className="text-muted-foreground">renova por {brl(r.renewalCents)}/ano</div> : null}
                </>
              )}
            </div>
            <Button size="sm" disabled={r.available === false || r.priceCents === null} onClick={() => setTarget(r)}>Registrar</Button>
          </div>
        </Card>
      ))}


      {target && <RegisterDialog target={target} sites={sites} defaultProjectId={defaultProjectId} onClose={() => setTarget(null)} onChanged={onChanged} />}
    </div>
  );
}

function RegisterDialog({ target, sites, onClose, onChanged, defaultProjectId }: { target: any; sites: Array<{ id: string; name: string }>; onClose: () => void; onChanged: () => void; defaultProjectId?: string }) {
  const freeClaim = !!target.freeClaim;
  const orderFn = useServerFn(createDomainOrder);
  const claimFn = useServerFn(claimPlanDomain);
  const quoteFn = useServerFn(quoteDomainPrice);
  const idem = useRef(newKey());
  const [f, setF] = useState({ type: "pf", name: "", document: "", company: "", email: "", phone: "", country: "BR", state: "", city: "", address: "", zip: "" });
  const [years, setYears] = useState(1);
  const [accepted, setAccepted] = useState(false);
  const [projectId, setProjectId] = useState(defaultProjectId && defaultProjectId !== "none" ? defaultProjectId : "none");
  const [checkout, setCheckout] = useState<{ orderId: string; domain: string; amount: number } | null>(null);

  // Preço SEMPRE recalculado pelo Pricing Engine antes do checkout.
  const quote = useQuery({
    queryKey: ["domain-quote", target.domain, years],
    queryFn: () => quoteFn({ data: { domain: target.domain, years, kind: "registration" } }) as Promise<any>,
    enabled: !freeClaim,
  });
  const price = quote.data;
  const total = price?.totalPrice ?? (target.priceCents ?? 0) * years;

  const registrant = {
    type: f.type as "pf" | "pj",
    name: f.name.trim(),
    document: f.document.replace(/\D/g, ""),
    ...(f.company.trim() ? { company: f.company.trim() } : {}),
    email: f.email.trim(),
    phone: f.phone.trim(),
    country: f.country,
    ...(f.state ? { state: f.state } : {}),
    ...(f.city ? { city: f.city } : {}),
    ...(f.address ? { address: f.address } : {}),
    ...(f.zip ? { zip: f.zip } : {}),
  };

  const create = useMutation({
    mutationFn: () =>
      orderFn({
        data: {
          domain: target.domain,
          years,
          idempotencyKey: idem.current,
          projectId: projectId === "none" ? null : projectId,
          registrant,
        },
      }) as Promise<any>,
    onSuccess: (res) => {
      const order = res.order;
      if (order?.payment_status === "paid") {
        toast.success("Este pedido já foi pago.");
        onChanged();
        onClose();
        return;
      }
      setCheckout({ orderId: order.id, domain: order.domain, amount: Number(order.amount_cents) / 100 });
    },
    onError: (e: Error) => toast.error(e.message || "Não foi possível iniciar a compra. Nenhuma cobrança foi feita."),
  });

  const claim = useMutation({
    mutationFn: () =>
      claimFn({
        data: {
          domain: target.domain,
          idempotencyKey: idem.current,
          projectId: projectId === "none" ? null : projectId,
          registrant,
        },
      }) as Promise<any>,
    onSuccess: () => {
      toast.success("Domínio conectado com sucesso usando o benefício do seu plano.");
      onChanged();
      onClose();
    },
    onError: (e: Error) => toast.error(e.message || "Não foi possível resgatar o domínio do plano."),
  });

  const valid = f.name.trim().length > 2 && f.document.replace(/\D/g, "").length >= 11 && /.+@.+\..+/.test(f.email) && f.phone.trim().length >= 8 && accepted;

  if (checkout) {
    return (
      <CheckoutDialog
        open
        onOpenChange={(v) => { if (!v) { setCheckout(null); onChanged(); onClose(); } }}
        onPaid={() => { onChanged(); onClose(); }}
        domainOrder={checkout}
      />
    );
  }

  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{freeClaim ? `Conectar ${target.domain}` : `Comprar ${target.domain}`}</DialogTitle>
          <DialogDescription>
            {freeClaim
              ? "Este domínio está incluído no seu plano. Escolha o site e confirme os dados do titular para conectar."
              : "Escolha o site, confirme os dados do titular e pague. O domínio é conectado automaticamente após a confirmação."}
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-3">
          <div>
            <Label className="text-xs">Site que vai usar este domínio</Label>
            <Select value={projectId} onValueChange={setProjectId}>
              <SelectTrigger><SelectValue placeholder="Escolher site" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Decidir depois</SelectItem>
                {sites.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-xs">Titular</Label>
              <Select value={f.type} onValueChange={(v) => setF({ ...f, type: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="pf">Pessoa física (CPF)</SelectItem>
                  <SelectItem value="pj">Empresa (CNPJ)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {!freeClaim && (
              <div>
                <Label className="text-xs">Período</Label>
                <Select value={String(years)} onValueChange={(v) => setYears(Number(v))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{[1, 2, 3, 5].map((y) => <SelectItem key={y} value={String(y)}>{y} ano{y > 1 ? "s" : ""}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            )}
          </div>
          <Input placeholder="Nome completo do titular" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
          {f.type === "pj" && <Input placeholder="Razão social" value={f.company} onChange={(e) => setF({ ...f, company: e.target.value })} />}
          <Input placeholder={f.type === "pj" ? "CNPJ" : "CPF"} value={f.document} onChange={(e) => setF({ ...f, document: e.target.value })} />
          <div className="grid grid-cols-2 gap-3">
            <Input placeholder="E-mail" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
            <Input placeholder="Telefone" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input placeholder="Cidade" value={f.city} onChange={(e) => setF({ ...f, city: e.target.value })} />
            <Input placeholder="Estado" value={f.state} onChange={(e) => setF({ ...f, state: e.target.value })} />
          </div>

          <div className="rounded-md border border-border/60 bg-muted/20 p-3 text-xs">
            <div>Seu domínio: <strong>{target.domain}</strong> · {freeClaim ? "1 ano (incluído no plano)" : `${years} ano(s)`}</div>
            {!freeClaim && (
              <>
                <div>Registro: {price ? brl(price.finalPrice) : "—"} / ano</div>
                {price?.discount ? <div className="text-emerald-500">Desconto: -{brl(price.discount)}{price.promotionName ? ` (${price.promotionName})` : ""}</div> : null}
                <div>Total: <strong>{brl(total)}</strong></div>
                <div>Renovação: {price ? brl(price.renewalPrice) : "—"} / ano. A renovação automática vem ativada e pode ser desligada quando quiser.</div>
              </>
            )}
            {freeClaim && (
              <div className="text-emerald-400">Domínio personalizado gratuito incluído no seu plano. Renovação anual cobrada conforme preço de mercado.</div>
            )}
            <div className="mt-1 text-muted-foreground">
              {projectId === "none"
                ? "Você poderá conectar o domínio a um site depois."
                : `Após confirmar, o domínio será conectado a "${sites.find((s) => s.id === projectId)?.name ?? "seu site"}" automaticamente.`}
            </div>
          </div>
          <label className="flex items-start gap-2 text-xs">
            <Checkbox checked={accepted} onCheckedChange={(v) => setAccepted(v === true)} />
            <span>Confirmo que os dados do titular estão corretos e aceito os termos de registro e a política de renovação.</span>
          </label>
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>Cancelar</Button>
          {freeClaim ? (
            <Button disabled={!valid || claim.isPending} onClick={() => claim.mutate()} className="gap-1">
              {claim.isPending && <Loader2 className="h-4 w-4 animate-spin" />} Conectar domínio
            </Button>
          ) : (
            <Button disabled={!valid || create.isPending} onClick={() => create.mutate()} className="gap-1">
              {create.isPending && <Loader2 className="h-4 w-4 animate-spin" />} Gerar QR Code Pix
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}


/* ── Conectar / Transferir ─────────────────────────────────────────────── */

function ConnectTab({ sites, onChanged }: { sites: Array<{ id: string; name: string }>; onChanged: () => void }) {
  const connectFn = useServerFn(connectExternalDomain);
  const [domain, setDomain] = useState("");
  const [projectId, setProjectId] = useState("none");
  const [dnsMode, setDnsMode] = useState<"nexora" | "external">("external");
  const [instructions, setInstructions] = useState<any[]>([]);

  const connect = useMutation({
    mutationFn: () => connectFn({ data: { domain: domain.trim(), projectId: projectId === "none" ? null : projectId, dnsMode } }) as Promise<any>,
    onSuccess: (res) => { toast.success("Domínio conectado. Configure os registros abaixo."); setInstructions(res.instructions ?? []); setDomain(""); onChanged(); },
    onError: (e: Error) => toast.error(e.message || "Não foi possível conectar o domínio."),
  });

  return (
    <Card className="space-y-3 p-4">
      <p className="text-sm text-muted-foreground">Já tem um domínio em outro registrador? Conecte-o à Nexora sem precisar transferi-lo.</p>
      <div className="grid gap-2 md:grid-cols-3">
        <Input placeholder="meusite.com.br" value={domain} onChange={(e) => setDomain(e.target.value)} />
        <Select value={projectId} onValueChange={setProjectId}>
          <SelectTrigger><SelectValue placeholder="Site" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="none">Conectar depois</SelectItem>
            {sites.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={dnsMode} onValueChange={(v) => setDnsMode(v as "nexora" | "external")}>
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="external">Manter DNS no meu registrador</SelectItem>
            <SelectItem value="nexora">Usar DNS da Nexora</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <Button disabled={domain.trim().length < 4 || connect.isPending} onClick={() => connect.mutate()} className="gap-1">
        {connect.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />} Conectar domínio
      </Button>
      {instructions.length > 0 && (
        <div className="space-y-1 rounded-md border border-border/60 bg-muted/20 p-3 text-xs">
          {instructions.map((r: any, i: number) => (
            <div key={i} className="flex items-center gap-2">
              <span className="w-12 text-muted-foreground">{r.type}</span>
              <span className="w-16 text-muted-foreground">{r.name}</span>
              <code className="rounded bg-background px-2 py-1">{r.value}</code>
              <Button size="icon" variant="ghost" className="h-6 w-6" onClick={() => copy(r.value)}><Copy className="h-3 w-3" /></Button>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

function TransferTab({ onChanged }: { onChanged: () => void }) {
  const transferFn = useServerFn(startDomainTransfer);
  const [domain, setDomain] = useState("");
  const [authCode, setAuthCode] = useState("");
  const idem = useRef(newKey());

  const start = useMutation({
    mutationFn: () => transferFn({ data: { domain: domain.trim(), authCode: authCode.trim(), idempotencyKey: idem.current } }) as Promise<any>,
    onSuccess: (res) => { toast.success("Transferência iniciada. Acompanhe o status na lista de domínios."); if (res.message) toast.info(res.message); idem.current = newKey(); onChanged(); },
    onError: (e: Error) => toast.error(e.message || "Não foi possível iniciar a transferência."),
  });

  return (
    <Card className="space-y-3 p-4">
      <p className="flex items-center gap-2 text-sm text-muted-foreground">
        <ArrowLeftRight className="h-4 w-4" /> Traga um domínio de outro registrador. Domínios .br não permitem transferência por aqui.
      </p>
      <div className="grid gap-2 md:grid-cols-2">
        <Input placeholder="meusite.com" value={domain} onChange={(e) => setDomain(e.target.value)} />
        <Input placeholder="Código de autorização (EPP)" value={authCode} onChange={(e) => setAuthCode(e.target.value)} />
      </div>
      <Button disabled={domain.trim().length < 4 || authCode.trim().length < 4 || start.isPending} onClick={() => start.mutate()} className="gap-1">
        {start.isPending && <Loader2 className="h-4 w-4 animate-spin" />} Iniciar transferência
      </Button>
    </Card>
  );
}
