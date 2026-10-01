import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { appUrl } from "@/lib/app-url";
import { PageShell } from "@/components/page-shell";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { ShieldCheck, AlertTriangle, KeyRound, Bell, Trash2, Palette, Check } from "lucide-react";
import { toast } from "sonner";
import { useSettings } from "@/components/settings-provider";
import { LANGUAGES, type ExperienceStyle } from "@/lib/experience";

export const Route = createFileRoute("/_authenticated/configuracoes")({ component: Configuracoes });

const PREF_KEY = "nexora.prefs";
type Prefs = { notifTx: boolean; notifProj: boolean; weeklyReport: boolean };
const DEFAULT_PREFS: Prefs = { notifTx: true, notifProj: true, weeklyReport: false };

export function Configuracoes() {
  const qc = useQueryClient();
  const { experienceStyle, language, setExperienceStyle, setLanguage } = useSettings();
  const [prefs, setPrefs] = useState<Prefs>(DEFAULT_PREFS);
  useEffect(() => { try { const r = localStorage.getItem(PREF_KEY); if (r) setPrefs({ ...DEFAULT_PREFS, ...JSON.parse(r) }); } catch {} }, []);
  const updatePref = (patch: Partial<Prefs>) => setPrefs(p => { const n = { ...p, ...patch }; try { localStorage.setItem(PREF_KEY, JSON.stringify(n)); } catch {}; return n; });

  const sendReset = async () => {
    const { data: u } = await supabase.auth.getUser();
    if (!u.user?.email) return toast.error("Sem e-mail");
    const { error } = await supabase.auth.resetPasswordForEmail(u.user.email, { redirectTo: appUrl("/reset-password") });
    if (error) toast.error(error.message); else toast.success("Enviamos um e-mail para redefinir sua senha");
  };

  const resetData = async (kind: "tx" | "proj" | "appt") => {
    if (!confirm(`Apagar todos os dados de ${kind === "tx" ? "transações" : kind === "proj" ? "projetos" : "agendamentos"}? Esta ação não pode ser desfeita.`)) return;
    const { data: u } = await supabase.auth.getUser(); if (!u.user) return;
    const table = kind === "tx" ? "transactions" : kind === "proj" ? "projects" : "appointments";
    const { error } = await supabase.from(table).delete().eq("user_id", u.user.id);
    if (error) toast.error(error.message);
    else { toast.success("Dados apagados"); qc.invalidateQueries(); }
  };

  return (
    <PageShell title="Configurações" description="Integrações, segurança, notificações e preferências.">
      <Tabs defaultValue="personalizacao">
          <TabsTrigger value="personalizacao">Personalização</TabsTrigger>
        <TabsList className="flex-wrap h-auto">
          <TabsTrigger value="integracoes">Integrações</TabsTrigger>
          <TabsTrigger value="seguranca">Segurança</TabsTrigger>
          <TabsTrigger value="notif">Notificações</TabsTrigger>
          <TabsTrigger value="dados">Dados</TabsTrigger>
        </TabsList>

        <TabsContent value="personalizacao" className="mt-4 space-y-4">
          <div className="rounded-2xl border border-border/60 bg-card/60 p-5">
            <h3 className="mb-1 flex items-center gap-2 font-semibold"><Palette className="h-4 w-4"/>Experiência Nexora</h3>
            <p className="mb-4 text-sm text-muted-foreground">A aparência, densidade e movimentos mudam em toda a plataforma.</p>
            <div className="grid gap-3 sm:grid-cols-3">{([
              ["professional", "Profissional", "Elegante e sofisticada"],
              ["practical", "Prática", "Rápida e objetiva"],
              ["playful", "Lúdica", "Criativa e interativa"],
            ] as const).map(([value, title, description]) => <Button key={value} variant="outline" className={`h-auto min-h-24 flex-col items-start whitespace-normal p-4 text-left ${experienceStyle === value ? "border-primary bg-accent" : ""}`} onClick={() => void setExperienceStyle(value as ExperienceStyle)}><span className="flex w-full justify-between font-semibold">{title}{experienceStyle === value && <Check/>}</span><span className="text-xs text-muted-foreground">{description}</span></Button>)}</div>
          </div>
          <div className="rounded-2xl border border-border/60 bg-card/60 p-5">
            <h3 className="mb-1 font-semibold">Idioma principal</h3>
            <p className="mb-4 text-sm text-muted-foreground">Define a interface, o Assistente e os novos conteúdos gerados.</p>
            <div className="grid gap-2 sm:grid-cols-2">{LANGUAGES.map((item) => <Button key={item.value} variant={language === item.value ? "default" : "outline"} className="justify-between" onClick={() => void setLanguage(item.value)}>{item.label}{language === item.value && <Check/>}</Button>)}</div>
          </div>
        </TabsContent>

        <TabsContent value="integracoes" className="mt-4 space-y-4">
          <div className="rounded-2xl border border-border/60 bg-card/60 p-5">
            <h3 className="font-semibold mb-2 flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-emerald-400" /> Conexão Bancária (Open Finance)</h3>
            <p className="text-sm text-muted-foreground mb-3">
              Conecte sua conta diretamente na página de <strong>Finanças → Conectar banco</strong>. Sincronização automática via Pluggy.
            </p>
            <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/5 p-3 text-xs text-emerald-200/80">
              Credenciais criptografadas. Apenas leitura de transações.
            </div>
          </div>
        </TabsContent>

        <TabsContent value="seguranca" className="mt-4 space-y-4">
          <div className="rounded-2xl border border-border/60 bg-card/60 p-5">
            <h3 className="font-semibold mb-2 flex items-center gap-2"><KeyRound className="h-4 w-4" /> Senha</h3>
            <p className="text-sm text-muted-foreground mb-3">Receba um link no seu e-mail para redefinir a senha.</p>
            <Button variant="outline" onClick={sendReset}>Enviar link de redefinição</Button>
          </div>
        </TabsContent>

        <TabsContent value="notif" className="mt-4 space-y-3">
          <NotifRow label="Avisar sobre novas transações" desc="Mostra alerta quando uma transação é registrada" checked={prefs.notifTx} onChange={v => updatePref({ notifTx: v })} />
          <NotifRow label="Avisar sobre novos projetos" desc="Notifica criação/conclusão de projetos" checked={prefs.notifProj} onChange={v => updatePref({ notifProj: v })} />
          <NotifRow label="Relatório semanal" desc="Resumo automático toda segunda-feira" checked={prefs.weeklyReport} onChange={v => updatePref({ weeklyReport: v })} />
        </TabsContent>

        <TabsContent value="dados" className="mt-4 space-y-3">
          <div className="rounded-2xl border border-rose-500/30 bg-rose-500/5 p-5">
            <div className="flex items-start gap-3">
              <AlertTriangle className="h-5 w-5 text-rose-400 mt-0.5" />
              <div>
                <h3 className="font-semibold">Zona de risco</h3>
                <p className="text-sm text-muted-foreground mt-1">Resetar dados é irreversível.</p>
              </div>
            </div>
            <div className="mt-4 grid gap-2 sm:grid-cols-3">
              <Button variant="outline" onClick={() => resetData("tx")}><Trash2 className="h-4 w-4 mr-1" />Transações</Button>
              <Button variant="outline" onClick={() => resetData("proj")}><Trash2 className="h-4 w-4 mr-1" />Projetos</Button>
              <Button variant="outline" onClick={() => resetData("appt")}><Trash2 className="h-4 w-4 mr-1" />Agendamentos</Button>
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </PageShell>
  );
}

function NotifRow({ label, desc, checked, onChange }: { label: string; desc: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-2xl border border-border/60 bg-card/60 p-4">
      <div className="flex items-start gap-3">
        <Bell className="h-4 w-4 text-violet-400 mt-1" />
        <div><Label className="text-sm">{label}</Label><p className="text-xs text-muted-foreground mt-0.5">{desc}</p></div>
      </div>
      <Switch checked={checked} onCheckedChange={onChange} />
    </div>
  );
}
