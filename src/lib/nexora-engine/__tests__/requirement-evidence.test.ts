import { describe, expect, it } from "vitest";
import { brokenAnchors, traceRequirementEvidence } from "../requirement-evidence";
import { runDeliveryGate } from "../delivery-gate";

const CSS = `<style>@media (max-width:860px){.nx-form-grid{grid-template-columns:1fr}}
.nx-form input{min-height:48px}.nx-map{width:100%}</style>`;

const FORM_OK = `<!doctype html><html><head>${CSS}</head><body>
<section data-section="contact_form" id="contato"><form data-nexora-lead-form>
<input name="name"><input name="email"><input name="website"><textarea name="message"></textarea>
<p data-nexora-status></p><button type="submit">Enviar</button></form></section>
<script id="nx-behavior-script">fetch('/api/public/site-leads')</script></body></html>`;

describe("requirement evidence", () => {
  it("aprova formulário com envio real", () => {
    const r = traceRequirementEvidence({ html: FORM_OK, prompt: "quero um formulário de contato" });
    const form = r.items.find((i) => i.code === "FORM")!;
    expect(form.required).toBe(true);
    expect(form.status).toBe("COMPLETE");
    expect(r.ok).toBe(true);
  });

  it("nunca aceita formulário só desenhado", () => {
    const html = FORM_OK.replace(/<script[\s\S]*?<\/script>/, "");
    const r = traceRequirementEvidence({ html, prompt: "quero um formulário de contato" });
    const form = r.items.find((i) => i.code === "FORM")!;
    expect(form.dimensions.functional).toBe(false);
    expect(r.ok).toBe(false);
    expect(r.partialRequired.length + r.missingRequired.length).toBeGreaterThan(0);
  });

  it("não exige o que o cliente não pediu (sem falso positivo)", () => {
    const r = traceRequirementEvidence({ html: FORM_OK, prompt: "quero um formulário de contato" });
    expect(r.items.find((i) => i.code === "BOOKING")!.required).toBe(false);
    expect(r.items.find((i) => i.code === "MAP")!.required).toBe(false);
  });

  it("detecta requisito pedido e ausente quando o dado existe", () => {
    const r = traceRequirementEvidence({
      html: FORM_OK,
      prompt: "site com mapa da localização. Endereço: Rua das Flores, 120 — São Paulo",
    });
    const map = r.items.find((i) => i.code === "MAP")!;
    expect(map.required).toBe(true);
    expect(map.status).toBe("MISSING");
    expect(r.score).toBeLessThan(100);
  });

  it("pendência de conteúdo do cliente não bloqueia a entrega", () => {
    const r = traceRequirementEvidence({ html: FORM_OK, prompt: "quero uma galeria de fotos" });
    const gallery = r.items.find((i) => i.code === "GALLERY")!;
    expect(gallery.required).toBe(true);
    expect(gallery.pendingClientData).toBe("fotos reais do negócio");
    expect(gallery.blocking).toBe(false);
    expect(runDeliveryGate({ evidence: r, afterRepair: true }).decision).toBe("APPROVED");
  });

  it("encontra âncoras quebradas", () => {
    expect(brokenAnchors('<a href="#servicos">x</a><section id="contato"></section>')).toEqual([
      "#servicos",
    ]);
    expect(brokenAnchors('<a href="#contato">x</a><section id="contato"></section>')).toEqual([]);
  });

  it("portão de entrega bloqueia sem evidência e aprova com evidência", () => {
    const ok = traceRequirementEvidence({ html: FORM_OK, prompt: "formulário de contato" });
    expect(runDeliveryGate({ evidence: ok }).decision).toBe("APPROVED");
    const bad = traceRequirementEvidence({
      html: FORM_OK,
      prompt: "site com mapa. Endereço: Avenida Brasil, 90 — Rio de Janeiro",
    });
    expect(runDeliveryGate({ evidence: bad, afterRepair: true }).decision).toBe("BLOCKED");
    expect(runDeliveryGate({ evidence: bad }).decision).toBe("REPAIR");
  });
});
