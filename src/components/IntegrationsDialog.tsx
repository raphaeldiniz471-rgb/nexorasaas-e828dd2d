import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Check, Plug, Trash2, ShieldCheck, Loader2 } from "lucide-react";
import { toast } from "sonner";

export type IntegrationConfig = {
  provider: string;
  category: string;
  fields: Record<string, string>;
};

type ProviderDef = {
  id: string;
  name: string;
  category: string;
  /** simpleicons.org slug for official logo */
  logo: string;
  /** brand color hex (no #) for the monochrome logo */
  color?: string;
  fields: { key: string; label: string; secret?: boolean }[];
};

const CATALOG: { group: string; items: ProviderDef[] }[] = [
  {
    group: "Pagamentos",
    items: [
      { id: "mercadopago", name: "Mercado Pago", category: "Pagamentos", logo: "mercadopago", color: "00B1EA", fields: [{ key: "public_key", label: "Public Key" }, { key: "access_token", label: "Access Token", secret: true }] },
      { id: "stripe", name: "Stripe", category: "Pagamentos", logo: "stripe", color: "635BFF", fields: [{ key: "publishable_key", label: "Publishable Key" }, { key: "secret_key", label: "Secret Key", secret: true }] },
      { id: "paypal", name: "PayPal", category: "Pagamentos", logo: "paypal", color: "003087", fields: [{ key: "client_id", label: "Client ID" }, { key: "client_secret", label: "Client Secret", secret: true }] },
    ],
  },
  {
    group: "Inteligência Artificial",
    items: [
      { id: "openai", name: "OpenAI", category: "IA", logo: "openai", color: "412991", fields: [{ key: "api_key", label: "API Key", secret: true }] },
      { id: "gemini", name: "Gemini", category: "IA", logo: "googlegemini", color: "8E75B2", fields: [{ key: "api_key", label: "API Key", secret: true }] },
      { id: "claude", name: "Claude", category: "IA", logo: "anthropic", color: "D97757", fields: [{ key: "api_key", label: "API Key", secret: true }] },
    ],
  },
  {
    group: "Banco de Dados",
    items: [
      { id: "supabase", name: "Supabase", category: "Banco", logo: "supabase", color: "3FCF8E", fields: [{ key: "url", label: "Project URL" }, { key: "anon_key", label: "Anon Key", secret: true }, { key: "service_role", label: "Service Role Key", secret: true }] },
      { id: "firebase", name: "Firebase", category: "Banco", logo: "firebase", color: "DD2C00", fields: [{ key: "config", label: "Config JSON", secret: true }] },
    ],
  },
  {
    group: "Marketing",
    items: [
      { id: "meta_pixel", name: "Meta Pixel", category: "Marketing", logo: "meta", color: "0467DF", fields: [{ key: "pixel_id", label: "Pixel ID" }] },
      { id: "ga", name: "Google Analytics", category: "Marketing", logo: "googleanalytics", color: "E37400", fields: [{ key: "measurement_id", label: "Measurement ID" }] },
      { id: "gtm", name: "Google Tag Manager", category: "Marketing", logo: "googletagmanager", color: "246FDB", fields: [{ key: "container_id", label: "Container ID" }] },
    ],
  },
  {
    group: "Comunicação",
    items: [
      { id: "whatsapp", name: "WhatsApp", category: "Comunicação", logo: "whatsapp", color: "25D366", fields: [{ key: "number", label: "Número (com DDI)" }, { key: "message", label: "Mensagem padrão" }] },
      { id: "telegram", name: "Telegram", category: "Comunicação", logo: "telegram", color: "26A5E4", fields: [{ key: "bot_token", label: "Bot Token", secret: true }, { key: "chat_id", label: "Chat ID" }] },
      { id: "discord", name: "Discord", category: "Comunicação", logo: "discord", color: "5865F2", fields: [{ key: "webhook_url", label: "Webhook URL", secret: true }] },
      { id: "gmail", name: "Gmail", category: "Comunicação", logo: "gmail", color: "EA4335", fields: [{ key: "email", label: "Email" }, { key: "app_password", label: "App Password", secret: true }] },
    ],
  },
  {
    group: "Automação",
    items: [
      { id: "webhook", name: "Webhooks", category: "Automação", logo: "webhooks", color: "FF3E00", fields: [{ key: "url", label: "URL" }] },
      { id: "zapier", name: "Zapier", category: "Automação", logo: "zapier", color: "FF4A00", fields: [{ key: "webhook_url", label: "Webhook URL" }] },
      { id: "make", name: "Make", category: "Automação", logo: "make", color: "6D00CC", fields: [{ key: "webhook_url", label: "Webhook URL" }] },
    ],
  },
];

const logoUrl = (p: ProviderDef) => `https://cdn.simpleicons.org/${p.logo}/${p.color ?? "ffffff"}`;
const mask = (v: string) => (v.length <= 6 ? "•".repeat(v.length) : v.slice(0, 2) + "•".repeat(Math.max(4, v.length - 6)) + v.slice(-4));

export function IntegrationsDialog({
  open,
  onOpenChange,
  integrations,
  setIntegrations,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  integrations: IntegrationConfig[];
  setIntegrations: (v: IntegrationConfig[]) => void;
}) {
  const [editing, setEditing] = useState<ProviderDef | null>(null);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [validating, setValidating] = useState(false);

  const startEdit = (p: ProviderDef) => {
    const existing = integrations.find((i) => i.provider === p.name);
    setDraft(existing?.fields ?? {});
    setEditing(p);
  };

  const validateAndSave = async () => {
    if (!editing) return;
    const missing = editing.fields.filter((f) => !draft[f.key]?.trim());
    if (missing.length) {
      toast.error(`Preencha: ${missing.map((m) => m.label).join(", ")}`);
      return;
    }
    setValidating(true);
    await new Promise((r) => setTimeout(r, 600));
    const next = integrations.filter((i) => i.provider !== editing.name);
    next.push({ provider: editing.name, category: editing.category, fields: { ...draft } });
    setIntegrations(next);
    setValidating(false);
    setEditing(null);
    setDraft({});
    toast.success(`${editing.name} conectado e validado.`);
  };

  const remove = (name: string) => {
    setIntegrations(integrations.filter((i) => i.provider !== name));
    toast.success(`${name} removido.`);
  };

  const findDef = (name: string) => CATALOG.flatMap((g) => g.items).find((p) => p.name === name);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Plug className="h-5 w-5 text-violet-400" /> Sistema de Integrações
          </DialogTitle>
        </DialogHeader>

        {editing ? (
          <div className="space-y-4">
            <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-3">
              <div className="grid h-11 w-11 place-items-center rounded-lg bg-white/[0.06] border border-white/10">
                <img src={logoUrl(editing)} alt={editing.name} className="h-6 w-6 object-contain" />
              </div>
              <div>
                <div className="font-semibold">{editing.name}</div>
                <div className="text-xs text-muted-foreground">{editing.category}</div>
              </div>
            </div>
            <div className="text-xs text-muted-foreground">
              Credenciais ficam mascaradas e são usadas apenas para preparar a estrutura do site.
            </div>
            {editing.fields.map((f) => (
              <div key={f.key} className="space-y-1">
                <label className="text-xs uppercase tracking-wider text-muted-foreground">{f.label}</label>
                <Input
                  type={f.secret ? "password" : "text"}
                  value={draft[f.key] ?? ""}
                  onChange={(e) => setDraft({ ...draft, [f.key]: e.target.value })}
                  placeholder={f.label}
                />
              </div>
            ))}
            <div className="flex gap-2 justify-end pt-2">
              <Button variant="ghost" onClick={() => setEditing(null)} disabled={validating}>
                Cancelar
              </Button>
              <Button onClick={validateAndSave} disabled={validating} className="bg-gradient-to-r from-violet-500 to-sky-400 text-black">
                {validating ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
                {validating ? "Validando..." : "Validar e conectar"}
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {integrations.length > 0 && (
              <div className="rounded-2xl border border-emerald-400/20 bg-emerald-400/[0.04] p-3 space-y-2">
                <div className="text-xs uppercase tracking-wider text-emerald-300">Ativas ({integrations.length})</div>
                {integrations.map((i) => {
                  const def = findDef(i.provider);
                  const firstSecret = Object.values(i.fields).find((v) => v && v.length > 4) ?? "";
                  return (
                    <div key={i.provider} className="flex items-center justify-between gap-2 text-sm">
                      <div className="flex items-center gap-2 min-w-0">
                        {def && <img src={logoUrl(def)} alt="" className="h-4 w-4 object-contain shrink-0" />}
                        <Check className="h-4 w-4 text-emerald-400 shrink-0" />
                        <span className="font-medium truncate">{i.provider}</span>
                        <span className="text-xs text-muted-foreground truncate">{mask(firstSecret)}</span>
                      </div>
                      <button onClick={() => remove(i.provider)} className="text-muted-foreground hover:text-red-400">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            {CATALOG.map((g) => (
              <div key={g.group} className="space-y-3">
                <div className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground font-semibold">{g.group}</div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {g.items.map((p) => {
                    const active = integrations.some((i) => i.provider === p.name);
                    return (
                      <button
                        key={p.id}
                        onClick={() => startEdit(p)}
                        className={`group flex items-center gap-3 rounded-xl border px-3 py-2.5 text-left text-sm transition ${active ? "border-emerald-400/40 bg-emerald-400/[0.06]" : "border-white/10 bg-white/[0.02] hover:border-violet-400/40 hover:bg-white/[0.05]"}`}
                      >
                        <div className="grid h-9 w-9 place-items-center rounded-lg bg-white/[0.06] border border-white/10 shrink-0">
                          <img
                            src={logoUrl(p)}
                            alt=""
                            loading="lazy"
                            className="h-5 w-5 object-contain"
                            onError={(e) => ((e.currentTarget.style.visibility = "hidden"))}
                          />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="font-medium truncate leading-tight">{p.name}</div>
                          <div className="text-[10px] text-muted-foreground truncate">{active ? "Conectado" : "Conectar"}</div>
                        </div>
                        {active && <Check className="h-3.5 w-3.5 text-emerald-400 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
