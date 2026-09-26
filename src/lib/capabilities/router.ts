/**
 * NEXORA CAPABILITY ROUTER — decisão determinística (sem IA) sobre como tratar
 * cada pedido: executar, encaminhar para outra área, explicar limite de plano
 * ou deixar claro que a Nexora não faz aquilo. Autorização crítica continua no
 * backend de cada módulo; aqui só se decide e se explica.
 */
import { ASSISTANT_LEVEL_INFO, ASSISTANT_LEVEL_RANK, type AssistantLevel } from "@/lib/assistant/levels";
import { NOT_SUPPORTED, getModule, listCapabilities, type Capability, type ModuleId } from "./registry";

export type RouterDecision =
  | "executar"
  | "outra_area"
  | "outro_plano"
  | "indisponivel"
  | "inexistente"
  | "nao_suportado"
  | "ambiguo"
  | "falta_info"
  | "fora_escopo";

export type RouterAction = { label: string; to: string };

export type RouterInput = {
  text: string;
  area: ModuleId;
  history?: string[];
  level?: AssistantLevel;
  isOwner?: boolean;
  /** o projeto já tem versão (edição) */
  hasProject?: boolean;
};

export type RouterResult = {
  decision: RouterDecision;
  capabilityId: string | null;
  targetModule: ModuleId | null;
  confidence: number;
  message: string | null;
  actions: RouterAction[];
  reason: string;
};

export const ROUTER_MARK = "\u200b"; // marcador invisível para detectar insistência

export const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim();

export const TECH_FAILURE_MESSAGE =
  "Tentei executar essa ação, mas ocorreu um problema durante a execução. A ação não foi concluída. Você pode tentar novamente.";

export const UNKNOWN_MESSAGE =
  "Não consegui identificar exatamente o que você deseja fazer. Posso ajudar com criação de projetos e sites, documentos, estudos, finanças, planejamento e outras funções disponíveis na Nexora. Explique o que você deseja realizar e eu direcionarei para a ferramenta correta.";

function score(cap: Capability, t: string): number {
  if (cap.exclude?.some((r) => r.test(t))) return 0;
  return cap.signals.reduce((n, r) => n + (r.test(t) ? 1 : 0), 0) / cap.signals.length;
}

function best(t: string): { cap: Capability; s: number } | null {
  let top: { cap: Capability; s: number } | null = null;
  for (const cap of listCapabilities()) {
    const s = score(cap, t);
    if (s > 0 && (!top || s > top.s)) top = { cap, s };
  }
  return top;
}

const canRunIn = (cap: Capability, area: ModuleId) => cap.module === area || !!cap.alsoIn?.includes(area);

function insisting(history: string[] | undefined, key: string) {
  return (history ?? []).slice(-4).some((h) => h.includes(ROUTER_MARK) && h.includes(`${ROUTER_MARK}${key}${ROUTER_MARK}`));
}
const tag = (key: string) => `${ROUTER_MARK}${key}${ROUTER_MARK}`;

const pass = (reason: string, cap: Capability | null = null, s = 0): RouterResult => ({
  decision: "executar", capabilityId: cap?.id ?? null, targetModule: cap?.module ?? null, confidence: s, message: null, actions: [], reason,
});

export function routeCapability(input: RouterInput): RouterResult {
  const t = norm(input.text);
  const here = getModule(input.area);
  if (!t) {
    return { decision: "ambiguo", capabilityId: null, targetModule: null, confidence: 0, message: UNKNOWN_MESSAGE, actions: [], reason: "empty" };
  }

  // 1. Não existe na Nexora
  const ns = NOT_SUPPORTED.find((n) => n.signals.some((r) => r.test(t)));
  if (ns) {
    const again = insisting(input.history, ns.id);
    const message = again
      ? `Isso continua fora do que a Nexora consegue fazer. Aqui eu posso ${here.canDo}.${tag(ns.id)}`
      : `Essa função não está disponível na Nexora: ela não consegue ${ns.label}. Posso ajudar você com as funções da plataforma, como criação de projetos e sites, documentos, estudos, finanças e planejamento. Nesta área, posso ${here.canDo}.${tag(ns.id)}`;
    return { decision: "inexistente", capabilityId: ns.id, targetModule: null, confidence: 0.9, message, actions: [], reason: "not_supported" };
  }

  const hit = best(t);

  // 2. Pedido vago de criação de site (falta nome e segmento)
  if (input.area === "project_builder" && !input.hasProject && /^(crie|criar|faca|fazer|quero|monte)( um)? site (para|pra) (a )?minha empresa\.?$/.test(t)) {
    return { decision: "falta_info", capabilityId: "create_site", targetModule: "project_builder", confidence: 0.8, message: "Claro. Qual é o nome da empresa e qual é o segmento?", actions: [], reason: "missing_name_segment" };
  }

  if (!hit || hit.s < 0.5) return pass("no_strong_signal");
  const { cap, s } = hit;

  // 3. Função de outra área
  if (!canRunIn(cap, input.area)) {
    const target = getModule(cap.module);
    const restricted = (cap.permission === "owner" || target.permission === "owner") && !input.isOwner;
    const key = `${cap.id}@${input.area}`;
    const again = insisting(input.history, key);
    if (restricted) {
      const message = again
        ? `Não consigo ${cap.label} aqui, e essa área não está liberada para a sua conta. Posso continuar: ${here.canDo}.${tag(key)}`
        : `Não consigo ${cap.label} dentro do ${here.name}. Aqui você pode ${here.canDo}. Essa função pertence ao ${target.name}, que no momento está disponível apenas para a administração da Nexora, não para a sua conta.${input.area === "project_builder" ? " Posso continuar estruturando o seu site; se você tiver uma imagem, pode anexá-la aqui para usarmos no projeto." : ""}${tag(key)}`;
      return { decision: "indisponivel", capabilityId: cap.id, targetModule: cap.module, confidence: s, message, actions: [], reason: "owner_only_module" };
    }
    const message = again
      ? `Não consigo ${cap.label} dentro do ${here.name}. Para isso, abra o ${target.name}.${tag(key)}`
      : `Essa função pertence ao ${target.name}. O ${here.name} é destinado a ${here.canDo}. No ${target.name} você pode ${target.canDo}. O que você já escreveu aqui continua salvo.${tag(key)}`;
    return { decision: "outra_area", capabilityId: cap.id, targetModule: cap.module, confidence: s, message, actions: [{ label: `Abrir ${target.name}`, to: target.route }], reason: "other_module" };
  }

  // 4. Nível do Assistente
  if (cap.minLevel && input.level && ASSISTANT_LEVEL_RANK[input.level] < ASSISTANT_LEVEL_RANK[cap.minLevel]) {
    const need = ASSISTANT_LEVEL_INFO[cap.minLevel].label;
    const cur = ASSISTANT_LEVEL_INFO[input.level].label;
    const message = `Essa função (${cap.label}) está disponível no nível ${need} do Assistente. No seu nível atual (${cur}), posso ${here.canDo}.`;
    return { decision: "outro_plano", capabilityId: cap.id, targetModule: cap.module, confidence: s, message, actions: [{ label: "Ver planos", to: "/planos" }], reason: `requires_${cap.minLevel}` };
  }

  // 5. Permissão administrativa dentro da mesma área
  if (cap.permission === "owner" && !input.isOwner) {
    return { decision: "indisponivel", capabilityId: cap.id, targetModule: cap.module, confidence: s, message: `Essa função (${cap.label}) é restrita à administração da Nexora. Aqui eu posso ${here.canDo}.`, actions: [], reason: "owner_only" };
  }

  return pass("executable", cap, s);
}

/** Renderiza ações como links markdown (chat do Assistente). */
export function withActionLinks(message: string, actions: RouterAction[]) {
  if (!actions.length) return message;
  return `${message}\n\n${actions.map((a) => `[${a.label}](${a.to})`).join(" · ")}`;
}
