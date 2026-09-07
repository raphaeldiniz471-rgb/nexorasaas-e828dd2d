import { describe, it, expect } from "vitest";
import { planDeterministic, applyOps } from "@/lib/site-chat-edit.server";
const html = `<html><head><title>Barbearia Alfa</title></head><body><header><a href="https://wa.me/5511999999999">WhatsApp</a></header><section class="contato"><p>(11) 98888-7777</p><a href="mailto:a@b.com">a@b.com</a></section><footer>fim</footer></body></html>`;
describe("contato", () => {
  it("atualiza whatsapp", () => {
    const ops = planDeterministic("adiciona nas informações de contato o meu WhatsApp 21 99700-2538", html)!;
    expect(ops).toBeTruthy();
    const r = applyOps(html, ops);
    expect(r.html).toContain("wa.me/5521997002538");
    expect(r.applied).toBe(1);
  });
  it("cria botão com contexto", () => {
    const ops = planDeterministic("adiciona um botão redirecionando para o WhatsApp 21997002538 para agendar", html)!;
    const r = applyOps(html, ops);
    expect(r.html).toMatch(/Agendar pelo WhatsApp/);
    expect(r.html).toContain('href="https://wa.me/5521997002538"');
  });
  it("troca email", () => {
    const ops = planDeterministic("muda o e-mail de contato para contato@alfa.com", html)!;
    const r = applyOps(html, ops);
    expect(r.html).toContain("mailto:contato@alfa.com");
  });
});
