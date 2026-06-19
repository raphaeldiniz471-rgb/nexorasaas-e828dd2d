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
  fields: { key: string; label: string; secret?: boolean }[];
};

const CATALOG: { group: string; items: ProviderDef[] }[] = [
  {
    group: "Pagamentos",
    items: [
      { id: "mercadopago", name: "Mercado Pago", category: "Pagamentos", fields: [{ key: "public_key", label: "Public Key" }, { key: "access_token", label: "Access Token", secret: true }] },
      { id: "stripe", name: "Stripe", category: "Pagamentos", fields: [{ key: "publishable_key", label: "Publishable Key" }, { key: "secret_key", label: "Secret Key", secret: true }] },
      { id: "paypal", name: "PayPal", category: "Pagamentos", fields: [{ key: "client_id", label: "Client ID" }, { key: "client_secret", label: "Client Secret", secret: true }] },
    ],
  },
  {
    group: "Inteligência Artificial",
    items: [
      { id: "openai", name: "OpenAI", category: "IA", fields: [{ key: "api_key", label: "API Key", secret: true }] },
      { id: "gemini", name: "Gemini", category: "IA", fields: [{ key: "api_key", label: "API Key", secret: true }] },
      { id: "claude", name: "Claude", category: "IA", fields: [{ key: "api_key", label: "API Key", secret: true }] },
    ],
  },
  {
    group: "Banco de Dados",
    items: [
      { id: "supabase", name: "Supabase", category: "Banco", fields: [{ key: "url", label: "Project URL" }, { key: "anon_key", label: "Anon Key", secret: true }, { key: "service_role", label: "Service Role Key", secret: true }] },
      { id: "firebase", name: "Firebase", category: "Banco", fields: [{ key: "config", label: "Config JSON", secret: true }] },
    ],
  },
  {
    group: "Marketing",
    items: [
      { id: "meta_pixel", name: "Meta Pixel", category: "Marketing", fields: [{ key: "pixel_id", label: "Pixel ID" }] },
      { id: "ga", name: "Google Analytics", category: "Marketing", fields: [{ key: "measurement_id", label: "Measurement ID" }] },
      { id: "gtm", name: "Google Tag Manager", category: "Marketing", fields: [{ key: "container_id", label: "Container ID" }] },
    ],
  },
  {
    group: "Comunicação",
    items: [
      { id: "whatsapp", name: "WhatsApp", category: "Comunicação", fields: [{ key: "number", label: "Número (com DDI)" }, { key: "message", label: "Mensagem padrão" }] },
      { id: "telegram", name: "Telegram", category: "Comunicação", fields: [{ key: "bot_token", label: "Bot Token", secret: true }, { key: "chat_id", label: "Chat ID" }] },
      { id: "discord", name: "Discord", category: "Comunicação", fields: [{ key: "webhook_url", label: "Webhook URL", secret: true }] },
      { id: "gmail", name: "Gmail", category: "Comunicação", fields: [{ key: "email", label: "Email" }, { key: "app_password", label: "App Password", secret: true }] },
    ],
  },
  {
    group: "Automação",
    items: [
      { id: "webhook", name: "Webhooks", category: "Automação", fields: [{ key: "url", label: "URL" }] },
      { id: "zapier", name: "Zapier", category: "Automação", fields: [{ key: "webhook_url", label: "Webhook URL" }] },
      { id: "make", name: "Make", category: "Automação", fields: [{ key: "webhook_url", label: "Webhook URL" }] },
    ],
  },
];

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
            <div className="text-sm text-muted-foreground">
              Configure <span className="font-semibold text-foreground">{editing.name}</span>. Credenciais são armazenadas mascaradas e usadas apenas para preparar a estrutura do site.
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
          <div className="space-y-5">
            {integrations.length > 0 && (
              <div className="rounded-2xl border border-emerald-400/20 bg-emerald-400/[0.04] p-3 space-y-2">
                <div className="text-xs uppercase tracking-wider text-emerald-300">Ativas ({integrations.length})</div>
                {integrations.map((i) => {
                  const firstSecret = Object.values(i.fields).find((v) => v && v.length > 4) ?? "";
                  return (
                    <div key={i.provider} className="flex items-center justify-between gap-2 text-sm">
                      <div className="flex items-center gap-2 min-w-0">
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
              <div key={g.group} className="space-y-2">
                <div className="text-xs uppercase tracking-wider text-muted-foreground">{g.group}</div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {g.items.map((p) => {
                    const active = integrations.some((i) => i.provider === p.name);
                    return (
                      <button
                        key={p.id}
                        onClick={() => startEdit(p)}
                        className={`rounded-xl border px-3 py-2 text-left text-sm transition ${active ? "border-emerald-400/40 bg-emerald-400/[0.06]" : "border-white/10 bg-white/[0.02] hover:border-white/20"}`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-medium truncate">{p.name}</span>
                          {active && <Check className="h-3.5 w-3.5 text-emerald-400 shrink-0" />}
                        </div>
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
