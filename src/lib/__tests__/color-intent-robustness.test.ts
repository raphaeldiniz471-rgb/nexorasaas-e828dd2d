import { describe, it, expect } from "vitest";
import { detectColorIntent } from "@/lib/color-intent";
import { planDeterministic } from "@/lib/site-chat-edit.server";

describe("color intent — linguagem real do usuário", () => {
  it("entende plural ('detalhes verdes claro')", () => {
    const intent = detectColorIntent("Cria pra mim um site de pet com detalhes verdes claro");
    expect(intent).not.toBeNull();
    expect(intent!.requested).toContain("verde");
    expect(intent!.mood).toBe("light");
    // Tom claro pedido; o Design System ajusta L só o necessário para 3:1 sobre o fundo.
    expect(intent!.primary.toUpperCase()).toBe("#4ADE80");
  });

  it("entende acentuação ('âmbar e lilás')", () => {
    const intent = detectColorIntent("loja com âmbar e lilás");
    expect(intent!.requested).toEqual(expect.arrayContaining(["laranja", "roxo"]));
    expect(intent!.palette.accent).not.toBe(intent!.palette.accent2);
  });

  it("não inventa cor quando o usuário não pediu", () => {
    expect(detectColorIntent("site clean para uma clínica")).toBeNull();
  });
});

describe("edição por chat — fundo do site inteiro", () => {
  it("'Ajeita o fundo para preto' cobre a página toda e ajusta contraste", () => {
    const ops = planDeterministic("Ajeita o fundo para preto");
    // MUTATE_TOKENS: tema escuro com fundo preto, sem CSS de patch.
    const op = ops!.find((o) => o.op === "set_palette") as { layer: { background_color?: string; theme_mode?: string } };
    expect(op.layer.background_color).toBe("#000000");
    expect(op.layer.theme_mode).toBe("dark");
    expect(ops!.some((o) => o.op === "add_css")).toBe(false);
  });

  it("'coloca fundo escuro' funciona sem cor nomeada", () => {
    const ops = planDeterministic("coloca fundo escuro");
    expect(ops && ops.length).toBeTruthy();
  });

  it("cor de alvo específico continua pontual", () => {
    const ops = planDeterministic("muda a cor dos titulos para verde");
    const css = ops!.map((o) => ("css" in o ? o.css : "")).join("");
    expect(css).toContain("color:#22c55e");
    expect(css).not.toContain("html,body{background");
  });
});
