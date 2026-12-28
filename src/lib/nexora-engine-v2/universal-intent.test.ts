import { describe, it, expect } from "vitest";
import { readIntent } from "./universal-intent";
import { runEngineV2 } from "./index";
import { editLane, isV2Doc } from "./editor/route";

const PROMPTS = [
  "Crie um aplicativo para gestão da minha oficina com painel, controle de clientes e métricas",
  "Crie um aplicativo de controle de estoque com dashboard e relatórios",
  "Crie um aplicativo com sistema de gestão de alunos da academia",
  "Crie um aplicativo para barbearia com planos mensais e agendamento",
  "Crie um SaaS de gestão para clínicas: Pacientes (nome, telefone), Consultas (data, status)",
  "Crie um sistema de gestão para oficina: Clientes (nome, telefone), Ordens (descrição, valor)",
  "Crie um site para minha clínica de estética com sistema de gestão moderno",
  "Crie uma loja de roupas: Camisa R$ 50, Calça R$ 90",
  "Crie um aplicativo de loja de roupas: Camisa R$ 50, Calça R$ 90",
  "Crie um aplicativo de notas pessoais",
  "Crie um aplicativo de treino com rotina semanal",
  "Quero um aplicativo. Abas: Início, Serviços, Perfil\nServiços:\n- Corte R$ 40\n- Barba R$ 30",
  "Crie um aplicativo de música para ouvir podcasts",
  "Barbearia do Zé, cortes e barba em Copacabana",
];
const stageLane = (stages: string[]) => {
  const s = stages.find((x) => x.startsWith("app:") || x.startsWith("site:"));
  return s?.startsWith("site:") ? "site" : s?.slice(4);
};

describe("leitor único de intenção", () => {
  it.each(PROMPTS)("a faixa lida é a faixa que o motor executa: %s", (prompt) => {
    const r = runEngineV2({ prompt, projectName: "Novo projeto" });
    expect(r.ok).toBe(true);
    expect(stageLane(r.stages)).toBe(readIntent(prompt).engineLane);
  });
  it("aplicativo com palavras de gestão, painel e métricas não nasce SaaS", () => {
    for (const p of PROMPTS.slice(0, 4)) { const i = readIntent(p); expect(i.kind).toBeNull(); expect(i.app).toBe(true); expect(i.lane).not.toBe("saas"); }
  });
  it("pedido explícito de SaaS ou sistema de gestão nasce SaaS", () => {
    expect(readIntent(PROMPTS[4] ?? "").lane).toBe("saas");
    expect(readIntent(PROMPTS[5] ?? "").lane).toBe("saas");
  });
  it("aplicativo que cita CRM ou assinatura é decidido pelo contexto inteiro", () => {
    expect(readIntent("Crie um app de CRM para minha equipe de vendas com assinatura mensal").lane).toBe("saas");
    expect(readIntent("Crie um aplicativo de CRM com funil de leads e permissões por vendedor").lane).toBe("saas");
    const own = readIntent("Crie um aplicativo de CRM pessoal para usar no celular, com notificações dos meus contatos");
    expect(own.kind).toBeNull(); expect(own.lane).not.toBe("saas");
    expect(readIntent("Crie um aplicativo de hábitos pessoal para o celular com assinatura mensal premium").lane).not.toBe("saas");
  });
  it("site que cita sistema de gestão continua site, sem abas nem agenda de aplicativo", () => {
    const i = readIntent(PROMPTS[6] ?? "");
    expect(i.lane).toBe("site"); expect(i.tabs).toBe(false); expect(i.booking).toBe(false); expect(i.screens).toBe(false);
  });
  it("abas escritas pelo dono impedem agenda e app de telas", () => {
    const i = readIntent(PROMPTS[11] ?? "");
    expect(i.tabs).toBe(true); expect(i.booking).toBe(false); expect(i.screens).toBe(false); expect(i.lane).toBe("tabs");
  });
});

describe("roteador único da edição pelo chat", () => {
  const v2 = '<html data-app="site"><script type="application/json" id="nx-data">{"kind":"site"}</script></html>';
  const base = { versions: 1, application: false, active: true };
  it("documento com estado do motor atual vai sempre ao editor por estado", () => {
    expect(editLane({ ...base, html: v2 })).toBe("state");
    expect(editLane({ ...base, html: v2, application: true })).toBe("state");
    expect(editLane({ ...base, html: '<div id="nx-cham"></div>' })).toBe("state");
  });
  it("página antiga sem estado mantém a edição cirúrgica do HTML", () => {
    expect(editLane({ ...base, html: "<html><body><h1>Antigo</h1></body></html>" })).toBe("html");
  });
  it("texto que apenas cita nx-data não é tratado como documento do motor", () => {
    const old = "<html><body><p>nx-data</p></body></html>";
    expect(isV2Doc(old)).toBe(false); expect(editLane({ ...base, html: old })).toBe("html");
  });
  it("projeto de aplicativo com código usa o editor de código e reencaminha quando não há código", () => {
    const d = { ...base, application: true, html: "<html><body>x</body></html>" };
    expect(editLane(d)).toBe("code"); expect(editLane({ ...d, skipCode: true })).toBe("html");
    expect(editLane({ ...d, html: "", skipCode: true })).toBe("components");
  });
  it("sem versão salva ou sem projeto aberto nada é editado por estado", () => {
    expect(editLane({ ...base, versions: 0, html: v2 })).toBe("components");
    expect(editLane({ ...base, active: false, html: v2 })).toBe("none");
  });
});
