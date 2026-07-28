import { type ReactNode, useEffect, useMemo, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Loader2, ArrowLeft, ArrowRight, Check, Sparkles } from "lucide-react";
import { extractAnswersFromPrompt, ORIGIN_LABEL, type FieldOrigin } from "@/lib/prompt-prefill";

/** Bloco de rastreabilidade: quais campos vieram do Prompt Inicial. */
function buildOriginBlock(origins: Record<string, FieldOrigin>, replaced: string[]): string {
  const fromPrompt = Object.entries(origins).filter(([, v]) => v === "prompt").map(([k]) => k);
  if (!fromPrompt.length && !replaced.length) return "";
  const lines = ["\n===== ORIGEM DAS INFORMAÇÕES ====="];
  if (fromPrompt.length) lines.push(`- ${ORIGIN_LABEL.prompt}: ${fromPrompt.join(", ")}`);
  if (replaced.length) lines.push(`- Substituídos na entrevista (prevalece o mais recente): ${replaced.join(", ")}`);
  lines.push("===== FIM DA ORIGEM =====\n");
  return lines.join("\n");
}

// ---------------------------------------------------------------------------
// Tipos
// ---------------------------------------------------------------------------

type Answers = {
  // 1 Identidade
  name: string;
  sloganMode: "existing" | "ai" | "none" | "";
  slogan: string;
  description: string;
  problem: string;
  goal: string;
  audience: string;
  countries: string[];
  languages: string[];
  business: "gratuito" | "pago" | "freemium" | "";
  aiIdentity: boolean | null;

  // 2 Tipo
  systemType: string;
  systemTypeCustom: string;

  // 3 Funcionalidades
  modules: string[];
  customModules: string;

  // 4 Usuários
  roles: string[];
  rolePerms: Record<string, string[]>;

  // 5 Dashboards
  dashboards: string[];
  dashboardKpis: Record<string, string[]>;

  // 6 Login
  logins: string[];
  loginFeatures: string[];

  // 7 Landing
  hasLanding: boolean | null;
  landingPages: string[];
  landingExtras: string[];

  // 8 Design
  designStyles: string[];
  palette: string;
  typography: string;
  designExtras: string[];

  // 9 Automações
  automations: string[];

  // 10 Banco
  dbFeatures: string[];

  // 11 IA
  aiFeatures: string[];

  // 12 Integrações
  integrations: string[];

  // Configuração condicional por integração
  integrationConfigs: Record<string, { mode: "now" | "later" | ""; fields: Record<string, string> }>;

  // Configuração condicional por perfil de acesso
  roleAuthConfigs: Record<string, {
    method: string;
    email: string;
    initialPassword: string;
    aiPassword: boolean;
    changeOnFirst: boolean | null;
    recovery: boolean | null;
    twofa: boolean | null;
  }>;
};

const EMPTY: Answers = {
  name: "",
  sloganMode: "",
  slogan: "",
  description: "",
  problem: "",
  goal: "",
  audience: "",
  countries: [],
  languages: [],
  business: "",
  aiIdentity: null,
  systemType: "",
  systemTypeCustom: "",
  modules: [],
  customModules: "",
  roles: [],
  rolePerms: {},
  dashboards: [],
  dashboardKpis: {},
  logins: [],
  loginFeatures: [],
  hasLanding: null,
  landingPages: [],
  landingExtras: [],
  designStyles: [],
  palette: "",
  typography: "",
  designExtras: [],
  automations: [],
  dbFeatures: [],
  aiFeatures: [],
  integrations: [],
  integrationConfigs: {},
  roleAuthConfigs: {},
};

// ---------------------------------------------------------------------------
// Constantes de opções (base de conhecimento visual)
// ---------------------------------------------------------------------------

const COUNTRIES = ["Brasil", "Portugal", "EUA", "México", "Argentina", "Espanha", "Global"];
const LANGUAGES = ["Português", "Inglês", "Espanhol", "Francês"];
const SYSTEM_TYPES = [
  "CRM", "ERP", "Marketplace", "Academia", "Odontologia", "Veterinária",
  "Clínica", "Financeiro", "Estoque", "Delivery", "Agendamento", "Cursos",
  "Imobiliário", "Restaurante", "Hotel", "Pet Shop", "Escola", "Outro",
];
const MODULES = [
  "Dashboard", "CRM", "Financeiro", "Agenda", "Usuários", "Funcionários",
  "Clientes", "Relatórios", "Notificações", "Chat", "IA", "API",
  "Integrações", "Pagamentos", "Assinaturas", "Upload", "Automações", "Auditoria",
];
const ROLES = [
  "Administrador Geral", "Proprietário", "Gerente", "Funcionário", "Cliente",
  "Aluno", "Professor", "Paciente", "Médico", "Vendedor", "Financeiro", "Suporte",
];
const PERMISSIONS = ["Visualizar", "Cadastrar", "Editar", "Excluir", "Aprovar"];
const DASHBOARDS = [
  "Administrador", "Proprietário", "Cliente", "Funcionário", "Financeiro",
  "Executivo", "Operacional", "Analítico", "Mobile",
];
const KPI_LIBRARY = [
  "Receita", "Ticket médio", "MRR", "Churn", "Leads", "Conversão",
  "Clientes ativos", "Agendamentos", "Vendas", "Custo", "Lucro", "NPS",
];
const LOGINS = [
  "Administrador", "Proprietário", "Cliente", "Funcionário", "Parceiro",
  "Franquia", "Aluno", "Professor", "Médico", "Paciente", "Público",
];
const LOGIN_FEATURES = [
  "Recuperação de senha", "Login social (Google)", "2FA", "Aprovação manual",
  "Aprovação automática", "Convite por e-mail",
];
const LANDING_PAGES = ["Início", "Preços", "Contato", "FAQ", "Blog", "Sobre"];
const LANDING_EXTRAS = [
  "Integração WhatsApp", "Formulários", "Vídeos", "Depoimentos", "CTA forte", "Planos",
];
const DESIGN_STYLES = [
  "Minimalista", "Apple", "Stripe", "Linear", "Dark", "Light",
  "Premium", "Corporativo", "Luxuoso", "Editorial", "Tecnológico", "Futurista", "Clean",
];
const PALETTES = [
  { id: "indigo", label: "Índigo & Violeta", colors: ["#4f46e5", "#7c3aed", "#0f172a"] },
  { id: "emerald", label: "Esmeralda", colors: ["#10b981", "#065f46", "#0f172a"] },
  { id: "sunset", label: "Sunset", colors: ["#f97316", "#ef4444", "#111827"] },
  { id: "ocean", label: "Oceano", colors: ["#0ea5e9", "#2563eb", "#0b1220"] },
  { id: "monochrome", label: "Monocromático", colors: ["#111827", "#4b5563", "#e5e7eb"] },
  { id: "gold", label: "Ouro & Preto", colors: ["#f5c26b", "#111111", "#1f1f1f"] },
];
const TYPOGRAPHIES = ["Inter", "Manrope", "Space Grotesk", "Sora", "Instrument Serif + Work Sans"];
const DESIGN_EXTRAS = [
  "Ícones minimalistas", "Animações suaves", "Sombras profundas",
  "Cards elevados", "Gráficos ricos", "Layout amplo",
];
const AUTOMATIONS = [
  "E-mail", "WhatsApp", "SMS", "Push", "Webhooks", "Agendamentos", "IA",
  "Relatórios automáticos", "Integrações externas",
];
const DB_FEATURES = [
  "Tabelas", "Relacionamentos", "RLS", "Policies", "Triggers", "Storage",
  "Logs", "Auditoria", "Escalabilidade", "Índices",
];
const AI_FEATURES = [
  "Chat IA", "Assistente IA", "Relatórios IA", "Análises IA",
  "Geração de imagens", "Geração de textos", "Automações IA", "Recomendações IA",
];
const INTEGRATIONS = [
  "Stripe", "Mercado Pago", "Asaas", "WhatsApp", "Google", "Meta",
  "OpenAI", "Supabase", "Firebase", "N8N", "Zapier", "Make",
];
const INTEGRATION_FIELDS: Record<string, string[]> = {
  Stripe: ["Publishable Key", "Secret Key", "Webhook Secret", "Ambiente (Teste/Produção)"],
  "Mercado Pago": ["Access Token", "Public Key", "Webhook URL", "Ambiente (Teste/Produção)"],
  Asaas: ["API Key", "Webhook URL", "Ambiente (Teste/Produção)"],
  WhatsApp: ["Phone Number ID", "Access Token", "Verify Token", "Webhook URL"],
  Google: ["Client ID", "Client Secret", "Redirect URI"],
  Meta: ["App ID", "App Secret", "Access Token"],
  OpenAI: ["API Key", "Organization ID (opcional)"],
  Supabase: ["Project URL", "Anon Key", "Service Role Key"],
  Firebase: ["API Key", "Project ID", "App ID"],
  N8N: ["Base URL", "API Key", "Webhook URL"],
  Zapier: ["Webhook URL", "API Key"],
  Make: ["Webhook URL", "API Key"],
};

const LOGIN_METHODS = [
  "E-mail e Senha",
  "Usuário e Senha",
  "CPF e Senha",
  "CNPJ e Senha",
  "Telefone e Código",
  "Login Social",
  "Outro",
];

// ---------------------------------------------------------------------------

type StepDef = {
  id: string;
  title: string;
  hint?: string;
  render: (a: Answers, set: (patch: Partial<Answers>) => void) => ReactNode;
  valid: (a: Answers) => boolean;
};

const STEPS: StepDef[] = [
  {
    id: "identity",
    title: "Identidade do projeto",
    hint: "Vamos entender o que é o SaaS antes de qualquer tela.",
    render: (a, set) => (
      <div className="space-y-4">
        <Field label="Nome do SaaS *">
          <Input value={a.name} onChange={(e) => set({ name: e.target.value })} placeholder="Ex.: Clinicare" />
        </Field>
        <Field label="Slogan">
          <div className="grid grid-cols-3 gap-2">
            <ChoiceCard active={a.sloganMode === "existing"} onClick={() => set({ sloganMode: "existing" })}>Tenho o meu</ChoiceCard>
            <ChoiceCard active={a.sloganMode === "ai"} onClick={() => set({ sloganMode: "ai", slogan: "" })}>Deixe a IA criar</ChoiceCard>
            <ChoiceCard active={a.sloganMode === "none"} onClick={() => set({ sloganMode: "none", slogan: "" })}>Sem slogan</ChoiceCard>
          </div>
          {a.sloganMode === "existing" && (
            <Input className="mt-2" value={a.slogan} onChange={(e) => set({ slogan: e.target.value })} placeholder="Ex.: A gestão inteligente da sua clínica" />
          )}
        </Field>
        <Field label="O que este SaaS faz? *">
          <Textarea rows={2} value={a.description} onChange={(e) => set({ description: e.target.value })} placeholder="Descreva a proposta central em uma frase" />
        </Field>
        <Field label="Qual problema resolve? *">
          <Textarea rows={2} value={a.problem} onChange={(e) => set({ problem: e.target.value })} />
        </Field>
        <Field label="Objetivo principal *">
          <Input value={a.goal} onChange={(e) => set({ goal: e.target.value })} placeholder="Ex.: reduzir faltas em consultas em 40%" />
        </Field>
        <Field label="Público-alvo *">
          <Input value={a.audience} onChange={(e) => set({ audience: e.target.value })} placeholder="Ex.: clínicas de médio porte" />
        </Field>
        <Field label="Países">
          <ChipMulti values={COUNTRIES} selected={a.countries} onChange={(v) => set({ countries: v })} />
        </Field>
        <Field label="Idiomas">
          <ChipMulti values={LANGUAGES} selected={a.languages} onChange={(v) => set({ languages: v })} />
        </Field>
        <Field label="Modelo de negócio *">
          <div className="grid grid-cols-3 gap-2">
            {(["gratuito", "pago", "freemium"] as const).map((v) => (
              <ChoiceCard key={v} active={a.business === v} onClick={() => set({ business: v })}>
                {v[0].toUpperCase() + v.slice(1)}
              </ChoiceCard>
            ))}
          </div>
        </Field>
        <Field label="Deseja que a IA crie toda a identidade visual?">
          <YesNo value={a.aiIdentity} onChange={(v) => set({ aiIdentity: v })} />
        </Field>
      </div>
    ),
    valid: (a) => !!(a.name && a.description && a.problem && a.goal && a.audience && a.business),
  },
  {
    id: "type",
    title: "Tipo do sistema",
    hint: "Escolha o tipo principal (isto guia módulos e banco de dados).",
    render: (a, set) => (
      <div className="space-y-3">
        <CardGrid
          items={SYSTEM_TYPES}
          selected={a.systemType ? [a.systemType] : []}
          onToggle={(v) => set({ systemType: v })}
          columns={3}
        />
        {a.systemType === "Outro" && (
          <Field label="Descreva o tipo">
            <Input value={a.systemTypeCustom} onChange={(e) => set({ systemTypeCustom: e.target.value })} />
          </Field>
        )}
      </div>
    ),
    valid: (a) => !!a.systemType && (a.systemType !== "Outro" || !!a.systemTypeCustom.trim()),
  },
  {
    id: "modules",
    title: "Funcionalidades",
    hint: "Marque os módulos que o sistema precisa.",
    render: (a, set) => (
      <div className="space-y-3">
        <CheckGrid items={MODULES} selected={a.modules} onChange={(v) => set({ modules: v })} />
        <Field label="Alguma funcionalidade exclusiva?">
          <Textarea rows={2} value={a.customModules} onChange={(e) => set({ customModules: e.target.value })} placeholder="Opcional — descreva funcionalidades específicas do seu negócio" />
        </Field>
      </div>
    ),
    valid: (a) => a.modules.length > 0,
  },
  {
    id: "roles",
    title: "Tipos de usuários",
    hint: "Cada perfil terá permissões automaticamente derivadas do que você marcar.",
    render: (a, set) => (
      <div className="space-y-4">
        <CheckGrid items={ROLES} selected={a.roles} onChange={(v) => {
          const perms = { ...a.rolePerms };
          for (const k of Object.keys(perms)) if (!v.includes(k)) delete perms[k];
          for (const r of v) if (!perms[r]) perms[r] = ["Visualizar"];
          set({ roles: v, rolePerms: perms });
        }} />
        {a.roles.length > 0 && (
          <div className="rounded-lg border border-border p-3 space-y-3">
            <div className="text-xs text-muted-foreground">Permissões por perfil</div>
            {a.roles.map((r) => (
              <div key={r} className="space-y-1.5">
                <div className="text-sm font-medium">{r}</div>
                <ChipMulti
                  values={PERMISSIONS}
                  selected={a.rolePerms[r] ?? []}
                  onChange={(v) => set({ rolePerms: { ...a.rolePerms, [r]: v } })}
                />
              </div>
            ))}
          </div>
        )}
      </div>
    ),
    valid: (a) => a.roles.length > 0,
  },
  {
    id: "dashboards",
    title: "Dashboards",
    hint: "Escolha quais painéis existirão e os KPIs que aparecerão em cada um.",
    render: (a, set) => (
      <div className="space-y-4">
        <CheckGrid items={DASHBOARDS} selected={a.dashboards} onChange={(v) => {
          const kp = { ...a.dashboardKpis };
          for (const k of Object.keys(kp)) if (!v.includes(k)) delete kp[k];
          set({ dashboards: v, dashboardKpis: kp });
        }} />
        {a.dashboards.map((d) => (
          <div key={d} className="rounded-lg border border-border p-3">
            <div className="text-sm font-medium mb-2">KPIs do dashboard "{d}"</div>
            <ChipMulti
              values={KPI_LIBRARY}
              selected={a.dashboardKpis[d] ?? []}
              onChange={(v) => set({ dashboardKpis: { ...a.dashboardKpis, [d]: v } })}
            />
          </div>
        ))}
      </div>
    ),
    valid: (a) => a.dashboards.length > 0,
  },
  {
    id: "login",
    title: "Áreas de login",
    hint: "Quais áreas privadas o sistema terá?",
    render: (a, set) => (
      <div className="space-y-4">
        <CheckGrid items={LOGINS} selected={a.logins} onChange={(v) => set({ logins: v })} />
        <Field label="Recursos de autenticação">
          <CheckGrid items={LOGIN_FEATURES} selected={a.loginFeatures} onChange={(v) => set({ loginFeatures: v })} columns={2} />
        </Field>
      </div>
    ),
    valid: (a) => a.logins.length > 0,
  },
  {
    id: "landing",
    title: "Página de apresentação",
    hint: "Deseja uma landing page pública?",
    render: (a, set) => (
      <div className="space-y-4">
        <YesNo value={a.hasLanding} onChange={(v) => set({ hasLanding: v })} />
        {a.hasLanding === true && (
          <>
            <Field label="Páginas da landing">
              <CheckGrid items={LANDING_PAGES} selected={a.landingPages} onChange={(v) => set({ landingPages: v })} columns={3} />
            </Field>
            <Field label="Elementos extras">
              <CheckGrid items={LANDING_EXTRAS} selected={a.landingExtras} onChange={(v) => set({ landingExtras: v })} columns={2} />
            </Field>
          </>
        )}
      </div>
    ),
    valid: (a) => a.hasLanding !== null,
  },
  {
    id: "design",
    title: "Design",
    hint: "Escolha o estilo visual, paleta e tipografia.",
    render: (a, set) => (
      <div className="space-y-4">
        <Field label="Estilo visual">
          <CheckGrid items={DESIGN_STYLES} selected={a.designStyles} onChange={(v) => set({ designStyles: v })} columns={3} />
        </Field>
        <Field label="Paleta">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {PALETTES.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => set({ palette: p.id })}
                className={`rounded-lg border p-3 text-left transition ${a.palette === p.id ? "border-primary ring-2 ring-primary/40" : "border-border hover:border-primary/40"}`}
              >
                <div className="flex gap-1 mb-2">
                  {p.colors.map((c) => (
                    <span key={c} className="h-6 w-6 rounded-md" style={{ backgroundColor: c }} />
                  ))}
                </div>
                <div className="text-xs font-medium">{p.label}</div>
              </button>
            ))}
          </div>
        </Field>
        <Field label="Tipografia">
          <CardGrid items={TYPOGRAPHIES} selected={a.typography ? [a.typography] : []} onToggle={(v) => set({ typography: v })} columns={3} />
        </Field>
        <Field label="Detalhes extras">
          <CheckGrid items={DESIGN_EXTRAS} selected={a.designExtras} onChange={(v) => set({ designExtras: v })} columns={2} />
        </Field>
      </div>
    ),
    valid: (a) => a.designStyles.length > 0 && !!a.palette,
  },
  {
    id: "automations",
    title: "Automações",
    hint: "Fluxos que devem rodar sozinhos.",
    render: (a, set) => (
      <CheckGrid items={AUTOMATIONS} selected={a.automations} onChange={(v) => set({ automations: v })} columns={2} />
    ),
    valid: () => true,
  },
  {
    id: "database",
    title: "Banco de dados",
    hint: "Deseja que a IA crie automaticamente:",
    render: (a, set) => (
      <CheckGrid items={DB_FEATURES} selected={a.dbFeatures} onChange={(v) => set({ dbFeatures: v })} columns={2} />
    ),
    valid: (a) => a.dbFeatures.length > 0,
  },
  {
    id: "ai",
    title: "Inteligência Artificial",
    hint: "Recursos de IA embutidos no sistema.",
    render: (a, set) => (
      <CheckGrid items={AI_FEATURES} selected={a.aiFeatures} onChange={(v) => set({ aiFeatures: v })} columns={2} />
    ),
    valid: () => true,
  },
  {
    id: "integrations",
    title: "Integrações",
    hint: "Serviços externos que o SaaS precisa conectar.",
    render: (a, set) => (
      <CheckGrid items={INTEGRATIONS} selected={a.integrations} onChange={(v) => set({ integrations: v })} columns={3} />
    ),
    valid: () => true,
  },
];

// ---------------------------------------------------------------------------
// Etapas condicionais dinâmicas
// ---------------------------------------------------------------------------

function makeRoleAuthStep(role: string): StepDef {
  return {
    id: `role-auth:${role}`,
    title: `Acesso — ${role}`,
    hint: "Defina como este perfil vai autenticar.",
    render: (a, set) => {
      const cfg = a.roleAuthConfigs[role] ?? {
        method: "", email: "", initialPassword: "", aiPassword: false,
        changeOnFirst: null, recovery: null, twofa: null,
      };
      const patch = (p: Partial<typeof cfg>) =>
        set({ roleAuthConfigs: { ...a.roleAuthConfigs, [role]: { ...cfg, ...p } } });
      return (
        <div className="space-y-4">
          <Field label="Método de login *">
            <CardGrid
              items={LOGIN_METHODS}
              selected={cfg.method ? [cfg.method] : []}
              onToggle={(v) => patch({ method: v })}
              columns={3}
            />
          </Field>
          {cfg.method === "E-mail e Senha" && (
            <>
              <Field label="E-mail do acesso inicial">
                <Input value={cfg.email} onChange={(e) => patch({ email: e.target.value })} placeholder="admin@empresa.com" />
              </Field>
              <Field label="Senha inicial">
                <div className="space-y-2">
                  <div className="grid grid-cols-2 gap-2">
                    <ChoiceCard active={!cfg.aiPassword} onClick={() => patch({ aiPassword: false })}>Definir agora</ChoiceCard>
                    <ChoiceCard active={cfg.aiPassword} onClick={() => patch({ aiPassword: true, initialPassword: "" })}>IA gera temporária</ChoiceCard>
                  </div>
                  {!cfg.aiPassword && (
                    <Input value={cfg.initialPassword} onChange={(e) => patch({ initialPassword: e.target.value })} placeholder="Senha inicial" />
                  )}
                </div>
              </Field>
              <Field label="Trocar senha no primeiro acesso?">
                <YesNo value={cfg.changeOnFirst} onChange={(v) => patch({ changeOnFirst: v })} />
              </Field>
              <Field label="Recuperação de senha?">
                <YesNo value={cfg.recovery} onChange={(v) => patch({ recovery: v })} />
              </Field>
              <Field label="Autenticação em dois fatores (2FA)?">
                <YesNo value={cfg.twofa} onChange={(v) => patch({ twofa: v })} />
              </Field>
            </>
          )}
        </div>
      );
    },
    valid: (a) => {
      const cfg = a.roleAuthConfigs[role];
      if (!cfg?.method) return false;
      if (cfg.method === "E-mail e Senha") {
        if (!cfg.email.trim()) return false;
        if (!cfg.aiPassword && !cfg.initialPassword.trim()) return false;
        if (cfg.changeOnFirst === null || cfg.recovery === null || cfg.twofa === null) return false;
      }
      return true;
    },
  };
}

function makeIntegrationConfigStep(integ: string): StepDef {
  const fields = INTEGRATION_FIELDS[integ] ?? ["API Key", "Webhook URL", "Ambiente (Teste/Produção)"];
  return {
    id: `integration:${integ}`,
    title: `Integração — ${integ}`,
    hint: "Preencha as credenciais desta integração ou marque para configurar depois.",
    render: (a, set) => {
      const cfg = a.integrationConfigs[integ] ?? { mode: "", fields: {} };
      const patch = (p: Partial<typeof cfg>) =>
        set({ integrationConfigs: { ...a.integrationConfigs, [integ]: { ...cfg, ...p } } });
      return (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-2">
            <ChoiceCard active={cfg.mode === "now"} onClick={() => patch({ mode: "now" })}>Configurar agora</ChoiceCard>
            <ChoiceCard active={cfg.mode === "later"} onClick={() => patch({ mode: "later", fields: {} })}>Configurar depois</ChoiceCard>
          </div>
          {cfg.mode === "now" && (
            <div className="space-y-3">
              {fields.map((f) => (
                <Field key={f} label={f}>
                  <Input
                    value={cfg.fields[f] ?? ""}
                    onChange={(e) => patch({ fields: { ...cfg.fields, [f]: e.target.value } })}
                    placeholder={f}
                    type={/secret|key|token|password/i.test(f) ? "password" : "text"}
                  />
                </Field>
              ))}
            </div>
          )}
        </div>
      );
    },
    valid: (a) => {
      const cfg = a.integrationConfigs[integ];
      if (!cfg?.mode) return false;
      if (cfg.mode === "later") return true;
      return fields.every((f) => (cfg.fields[f] ?? "").trim().length > 0);
    },
  };
}

function buildVisibleSteps(a: Answers): StepDef[] {
  const out: StepDef[] = [];
  for (const s of STEPS) {
    out.push(s);
    if (s.id === "roles") for (const r of a.roles) out.push(makeRoleAuthStep(r));
    if (s.id === "integrations") for (const i of a.integrations) out.push(makeIntegrationConfigStep(i));
  }
  return out;
}


// Serialização em briefing (concatenado ao prompt)
// ---------------------------------------------------------------------------

export function buildDiscoveryBriefing(a: Answers): string {
  const l = (label: string, val: string | undefined | null) =>
    val && val.toString().trim() ? `- ${label}: ${val}` : "";
  const list = (label: string, arr: string[]) =>
    arr && arr.length ? `- ${label}: ${arr.join(", ")}` : "";
  const rolePerms = a.roles
    .map((r) => `${r} (${(a.rolePerms[r] ?? []).join(", ") || "Visualizar"})`)
    .join("; ");
  const dashKpis = a.dashboards
    .map((d) => `${d}: ${(a.dashboardKpis[d] ?? []).join(", ") || "KPIs a definir"}`)
    .join("; ");

  const parts = [
    "\n\n===== BRIEFING NEXORA — DESCOBERTA OFICIAL DO SAAS =====",
    "IDENTIDADE",
    l("Nome", a.name),
    a.sloganMode === "existing" ? l("Slogan", a.slogan) : a.sloganMode === "ai" ? "- Slogan: gerar via IA" : "",
    l("Descrição", a.description),
    l("Problema", a.problem),
    l("Objetivo", a.goal),
    l("Público-alvo", a.audience),
    list("Países", a.countries),
    list("Idiomas", a.languages),
    l("Modelo de negócio", a.business),
    a.aiIdentity ? "- IA cria toda a identidade visual" : "",
    "\nTIPO DE SISTEMA",
    l("Tipo", a.systemType === "Outro" ? a.systemTypeCustom : a.systemType),
    "\nFUNCIONALIDADES",
    list("Módulos", a.modules),
    l("Funcionalidades exclusivas", a.customModules),
    "\nUSUÁRIOS",
    l("Perfis e permissões", rolePerms),
    "\nDASHBOARDS",
    l("Painéis e KPIs", dashKpis),
    "\nLOGIN",
    list("Áreas", a.logins),
    list("Recursos", a.loginFeatures),
    "\nLANDING PAGE",
    a.hasLanding === true
      ? [list("Páginas", a.landingPages), list("Elementos", a.landingExtras)].filter(Boolean).join("\n")
      : "- Landing page: NÃO criar (apenas app privado)",
    "\nDESIGN",
    list("Estilos", a.designStyles),
    l("Paleta", a.palette),
    l("Tipografia", a.typography),
    list("Detalhes", a.designExtras),
    "\nAUTOMAÇÕES",
    list("Fluxos", a.automations),
    "\nBANCO DE DADOS",
    list("Recursos automáticos", a.dbFeatures),
    "\nIA",
    list("Recursos IA", a.aiFeatures),
    "\nINTEGRAÇÕES",
    list("Serviços", a.integrations),
    ...a.integrations.map((i) => {
      const cfg = a.integrationConfigs[i];
      if (!cfg || cfg.mode === "later" || !cfg.mode) return `- ${i}: configurar depois (pendente)`;
      const items = Object.entries(cfg.fields)
        .filter(([, v]) => (v ?? "").trim())
        .map(([k, v]) => `${k}=${/secret|key|token|password/i.test(k) ? "•••" : v}`)
        .join("; ");
      return `- ${i}: configurado agora (${items || "sem campos"})`;
    }),
    "\nACESSOS (autenticação por perfil)",
    ...a.roles.map((r) => {
      const cfg = a.roleAuthConfigs[r];
      if (!cfg?.method) return `- ${r}: método não definido`;
      if (cfg.method !== "E-mail e Senha") return `- ${r}: ${cfg.method}`;
      const senha = cfg.aiPassword ? "IA gera temporária" : "definida no briefing";
      return `- ${r}: E-mail e Senha (email=${cfg.email || "?"}, senha=${senha}, trocar 1º acesso=${cfg.changeOnFirst ? "sim" : "não"}, recuperação=${cfg.recovery ? "sim" : "não"}, 2FA=${cfg.twofa ? "sim" : "não"})`;
    }),
    "===== FIM DO BRIEFING =====\n",
  ];
  return parts.filter(Boolean).join("\n");
}

// ---------------------------------------------------------------------------
// Componente principal
// ---------------------------------------------------------------------------

type Props = {
  open: boolean;
  prompt: string;
  loading?: boolean;
  onClose: () => void;
  onFinish: (briefing: string, answers: Answers) => void;
  storageKey?: string;
};

export function SaasDiscoveryWizard({ open, prompt, loading, onClose, onFinish, storageKey = "nexora:saas-discovery" }: Props) {
  const [answers, setAnswers] = useState<Answers>(EMPTY);
  const [step, setStep] = useState(0);
  const [showSummary, setShowSummary] = useState(false);
  // Origem de cada campo: "Prompt Inicial" x "Entrevista"
  const [origins, setOrigins] = useState<Record<string, FieldOrigin>>({});
  // Etapas já respondidas pelo prompt inicial (congeladas na abertura)
  const [skipped, setSkipped] = useState<string[]>([]);
  const [replacements, setReplacements] = useState<string[]>([]);

  // autosave + aproveitamento do prompt inicial
  useEffect(() => {
    if (!open) return;
    let base: Answers = EMPTY;
    let savedStep = 0;
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.answers) base = { ...EMPTY, ...parsed.answers };
        if (typeof parsed?.step === "number") savedStep = parsed.step;
      }
    } catch {}

    const { patch, origins: promptOrigins } = extractAnswersFromPrompt(prompt ?? "");
    const merged: Answers = { ...base };
    for (const [k, v] of Object.entries(patch)) {
      const curr = (base as unknown as Record<string, unknown>)[k];
      const empty =
        curr === "" || curr === null || curr === undefined || (Array.isArray(curr) && curr.length === 0) ||
        (typeof curr === "object" && !Array.isArray(curr) && Object.keys(curr as object).length === 0);
      if (empty) (merged as unknown as Record<string, unknown>)[k] = v;
    }
    setAnswers(merged);
    setOrigins(promptOrigins);
    setReplacements([]);

    // Perguntar somente o que falta: etapas já satisfeitas pelo prompt saem do fluxo.
    const covered = buildVisibleSteps(merged).filter((s) => s.valid(merged)).map((s) => s.id);
    setSkipped(covered);
    setStep(savedStep);
    setShowSummary(false);
  }, [open, storageKey, prompt]);

  useEffect(() => {
    if (!open) return;
    try {
      localStorage.setItem(storageKey, JSON.stringify({ answers, step }));
    } catch {}
  }, [answers, step, open, storageKey]);

  const allSteps = useMemo(() => buildVisibleSteps(answers), [answers]);
  const visible = useMemo(() => {
    const pending = allSteps.filter((s) => !skipped.includes(s.id));
    return pending;
  }, [allSteps, skipped]);
  const total = visible.length;
  const prefilledCount = allSteps.length - total;
  const noQuestionsNeeded = total === 0;
  const current = visible[Math.min(step, Math.max(total - 1, 0))];
  const progress = noQuestionsNeeded
    ? 100
    : Math.round(((step + (showSummary ? 1 : 0)) / (total + 1)) * 100);

  useEffect(() => {
    if (open && noQuestionsNeeded) setShowSummary(true);
  }, [open, noQuestionsNeeded]);

  // Informação mais recente prevalece: edição do usuário substitui o prompt.
  const set = (patch: Partial<Answers>) => {
    setAnswers((a) => ({ ...a, ...patch }));
    setOrigins((o) => {
      const next = { ...o };
      const subs: string[] = [];
      for (const k of Object.keys(patch)) {
        if (next[k] === "prompt") subs.push(k);
        next[k] = "user";
      }
      if (subs.length) setReplacements((r) => Array.from(new Set([...r, ...subs])));
      return next;
    });
  };

  const goNext = () => {
    if (!current || !current.valid(answers)) return;
    if (step < total - 1) setStep(step + 1);
    else setShowSummary(true);
  };
  const goBack = () => {
    if (showSummary) { if (!noQuestionsNeeded) setShowSummary(false); }
    else if (step > 0) setStep(step - 1);
  };

  const confirm = () => {
    const briefing = `${buildDiscoveryBriefing(answers)}${buildOriginBlock(origins, replacements)}`;
    const snapshot = { ...answers };
    try { localStorage.removeItem(storageKey); } catch {}
    onFinish(briefing, snapshot);
    setAnswers(EMPTY);
    setStep(0);
    setShowSummary(false);
  };

  const summary = useMemo(() => buildDiscoveryBriefing(answers), [answers]);


  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o && !loading) onClose(); }}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-primary" />
            Descoberta oficial do SaaS
          </DialogTitle>
          <DialogDescription>
            {noQuestionsNeeded
              ? "Seu prompt já respondeu tudo — nenhuma pergunta necessária."
              : `Faltam ${total} ${total === 1 ? "informação" : "informações"} para completar o Documento Mestre.`}
          </DialogDescription>
        </DialogHeader>

        <div className="mt-2">
          <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
            <div className="h-full bg-primary transition-all" style={{ width: `${progress}%` }} />
          </div>
          <div className="mt-1.5 flex items-center justify-between text-[11px] text-muted-foreground">
            <span>
              {noQuestionsNeeded
                ? "Documento Mestre completo"
                : `Restam ${Math.max(total - step, 0)} de ${total} + resumo`}
            </span>
            <span>{progress}% concluído</span>
          </div>
        </div>

        {prefilledCount > 0 && (
          <div className="mt-3 rounded-lg border border-primary/30 bg-primary/5 px-3 py-2 text-[11px] text-muted-foreground">
            <span className="font-medium text-foreground">Prompt Inicial aproveitado:</span>{" "}
            {prefilledCount} {prefilledCount === 1 ? "etapa preenchida" : "etapas preenchidas"} automaticamente — não perguntamos de novo.
          </div>
        )}

        {!showSummary && current ? (
          <div className="mt-4 space-y-3">
            <div>
              <div className="text-base font-semibold">{current.title}</div>
              {current.hint && <div className="text-xs text-muted-foreground">{current.hint}</div>}
            </div>
            {current.render(answers, set)}
          </div>
        ) : (
          <div className="mt-4 space-y-3">
            <div className="text-base font-semibold">
              {noQuestionsNeeded ? "Todas as informações já foram identificadas" : "Resumo antes de gerar"}
            </div>
            <div className="text-xs text-muted-foreground">
              {noQuestionsNeeded
                ? "Extraímos tudo do seu prompt. Revise e confirme para gerar o Documento Mestre."
                : "Revise abaixo. Se algo estiver errado, volte à etapa correspondente."}
            </div>
            <pre className="whitespace-pre-wrap rounded-lg border border-border bg-muted/40 p-3 text-xs leading-relaxed">
              {summary.trim()}
            </pre>
          </div>
        )}


        <div className="mt-5 flex items-center justify-between gap-2">
          <Button variant="ghost" size="sm" onClick={goBack} disabled={loading || noQuestionsNeeded || (step === 0 && !showSummary)}>
            <ArrowLeft className="h-4 w-4 mr-1" /> Voltar
          </Button>
          {!showSummary && current ? (
            <Button size="sm" onClick={goNext} disabled={!current.valid(answers) || loading}>
              Avançar <ArrowRight className="h-4 w-4 ml-1" />
            </Button>

          ) : (
            <Button size="sm" onClick={confirm} disabled={loading}>
              {loading ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <Check className="h-4 w-4 mr-1" />}
              Confirmar e gerar SaaS
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ---------------------------------------------------------------------------
// Primitivos internos
// ---------------------------------------------------------------------------

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="space-y-1.5">
      <div className="text-xs font-medium text-muted-foreground">{label}</div>
      {children}
    </div>
  );
}

function ChoiceCard({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-lg border px-3 py-2 text-sm transition ${active ? "border-primary bg-primary/10 text-foreground" : "border-border hover:border-primary/40 text-foreground/80"}`}
    >
      {children}
    </button>
  );
}

function YesNo({ value, onChange }: { value: boolean | null; onChange: (v: boolean) => void }) {
  return (
    <div className="grid grid-cols-2 gap-2">
      <ChoiceCard active={value === true} onClick={() => onChange(true)}>Sim</ChoiceCard>
      <ChoiceCard active={value === false} onClick={() => onChange(false)}>Não</ChoiceCard>
    </div>
  );
}

function CardGrid({
  items, selected, onToggle, columns = 3,
}: { items: string[]; selected: string[]; onToggle: (v: string) => void; columns?: 2 | 3 | 4 }) {
  const col = columns === 4 ? "grid-cols-2 sm:grid-cols-4" : columns === 3 ? "grid-cols-2 sm:grid-cols-3" : "grid-cols-2";
  return (
    <div className={`grid ${col} gap-2`}>
      {items.map((it) => (
        <ChoiceCard key={it} active={selected.includes(it)} onClick={() => onToggle(it)}>
          {it}
        </ChoiceCard>
      ))}
    </div>
  );
}

function CheckGrid({
  items, selected, onChange, columns = 3,
}: { items: string[]; selected: string[]; onChange: (v: string[]) => void; columns?: 2 | 3 | 4 }) {
  const toggle = (v: string) =>
    onChange(selected.includes(v) ? selected.filter((x) => x !== v) : [...selected, v]);
  const col = columns === 4 ? "grid-cols-2 sm:grid-cols-4" : columns === 3 ? "grid-cols-2 sm:grid-cols-3" : "grid-cols-2";
  return (
    <div className={`grid ${col} gap-2`}>
      {items.map((it) => {
        const active = selected.includes(it);
        return (
          <button
            key={it}
            type="button"
            onClick={() => toggle(it)}
            className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-sm transition text-left ${active ? "border-primary bg-primary/10" : "border-border hover:border-primary/40"}`}
          >
            <span className={`inline-flex h-4 w-4 items-center justify-center rounded border ${active ? "bg-primary border-primary text-primary-foreground" : "border-border"}`}>
              {active && <Check className="h-3 w-3" />}
            </span>
            <span className="truncate">{it}</span>
          </button>
        );
      })}
    </div>
  );
}

function ChipMulti({
  values, selected, onChange,
}: { values: string[]; selected: string[]; onChange: (v: string[]) => void }) {
  const toggle = (v: string) =>
    onChange(selected.includes(v) ? selected.filter((x) => x !== v) : [...selected, v]);
  return (
    <div className="flex flex-wrap gap-1.5">
      {values.map((v) => {
        const active = selected.includes(v);
        return (
          <button
            key={v}
            type="button"
            onClick={() => toggle(v)}
            className={`rounded-full border px-3 py-1 text-xs transition ${active ? "border-primary bg-primary/15 text-foreground" : "border-border text-foreground/80 hover:border-primary/40"}`}
          >
            {v}
          </button>
        );
      })}
    </div>
  );
}

