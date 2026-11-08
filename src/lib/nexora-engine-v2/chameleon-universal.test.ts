import { describe, it, expect } from "vitest";
import { renderTabbedApp, extractDeclaredTabs } from "./prompt-tabs";
import { isDigitalApp, digitalKind } from "./digital-identity";

const notes = `Aplicativo QuickNotes para anotações e ideias.
Visual moderno escuro com toques em âmbar.
1. Aba "Início":
- Suas anotações organizadas
2. Aba "Minhas Notas":
- Projeto Nexora — Reunião sobre arquitetura
- Lista de Compras — Café e frutas
3. Aba "Categorias":
- Trabalho — Demandas da semana
4. Aba "Perfil":
- Conta`;
const barber = `Barbearia Don Corleone. WhatsApp (11) 98888-7777. Rua Augusta, 100.
Abas: Início, Serviços, Barbeiros
Aba Serviços:
- Corte — R$ 50
Aba Barbeiros:
- Marco`;

describe("Camaleão universal", () => {
  it("app de anotações é digital e do tipo notas", () => {
    expect(isDigitalApp(notes)).toBe(true);
    expect(digitalKind(notes)).toBe("notes");
  });
  it("app digital não ganha Rota, WhatsApp nem Ligar, e fica escuro", () => {
    const h = renderTabbedApp("QuickNotes", notes, extractDeclaredTabs(notes));
    expect(h).not.toContain(">Rota<");
    expect(h).not.toContain("href=\"https://wa.me");
    expect(h).toContain('data-theme="dark"');
    expect(h).toContain('id="nx-chameleon"');
    expect(h).toContain("Projeto Nexora");
  });
  it("barbearia continua intocada (não digital, com WhatsApp e Rota)", () => {
    expect(isDigitalApp(barber)).toBe(false);
    const h = renderTabbedApp("Don", barber, extractDeclaredTabs(barber));
    expect(h).not.toContain('id="nx-chameleon"');
    expect(h).toContain("wa.me");
    expect(h).toContain(">Rota<");
  });
  it("leitura usa cartão de livro; tarefas usa check", () => {
    expect(digitalKind("app de leitura de livros")).toBe("reading");
    expect(digitalKind("app de tarefas")).toBe("tasks");
  });
});
