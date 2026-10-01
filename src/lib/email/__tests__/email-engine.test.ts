import { describe, it, expect } from "vitest";
import { EVENT_TEMPLATE, TEMPLATES, escapeHtml, interpolate, renderEmail } from "../templates";
import { formatBRL, formatDateBR } from "../format";
import { reminderOffsets } from "../renewal-scheduler.server";
import { isValidEmail } from "../engine.server";

const EVENT_VARS: Record<string, Record<string, string>> = {
  USER_CREATED: {
    user_name: "Raphael",
    user_email: "raphael@example.com",
    dashboard_url: "https://mynexora.org/dashboard",
    pro_url: "https://mynexora.org/planos",
    current_year: "2026",
  },
  SUBSCRIPTION_CREATED: {
    user_name: "Raphael",
    plan_name: "Nexora Pro",
    plan_price: "R$ 29,90",
    billing_cycle: "Mensal",
    next_renewal_date: "15/10/2026",
    dashboard_url: "https://mynexora.org/dashboard",
    current_year: "2026",
  },
  SUBSCRIPTION_RENEWAL_REMINDER: {
    user_name: "Raphael",
    plan_name: "Nexora Pro",
    plan_price: "R$ 29,90",
    renewal_date: "15/10/2026",
    billing_cycle: "Mensal",
    dashboard_url: "https://mynexora.org/dashboard",
    current_year: "2026",
  },
  SUBSCRIPTION_RENEWED: {
    user_name: "Raphael",
    plan_name: "Nexora Pro",
    amount: "R$ 29,90",
    renewal_date: "15/09/2026",
    next_renewal_date: "15/10/2026",
    dashboard_url: "https://mynexora.org/dashboard",
    current_year: "2026",
  },
  PAYMENT_FAILED: {
    user_name: "Raphael",
    plan_name: "Nexora Pro",
    amount: "R$ 29,90",
    failure_reason: "Cartão recusado",
    payment_url: "https://mynexora.org/planos",
    dashboard_url: "https://mynexora.org/dashboard",
    current_year: "2026",
  },
  SUBSCRIPTION_CANCELED: {
    user_name: "Raphael",
    plan_name: "Nexora Pro",
    access_until: "15/10/2026",
    dashboard_url: "https://mynexora.org/dashboard",
    current_year: "2026",
  },
};

describe("Nexora Email Engine — templates", () => {
  it("registra um template para cada evento", () => {
    for (const [event, key] of Object.entries(EVENT_TEMPLATE)) {
      expect(TEMPLATES[key], event).toBeDefined();
    }
  });

  it("renderiza os seis eventos sem variável pendente", () => {
    for (const [event, vars] of Object.entries(EVENT_VARS)) {
      const key = EVENT_TEMPLATE[event as keyof typeof EVENT_TEMPLATE];
      const { subject, html } = renderEmail(key, vars);
      expect(subject.length, event).toBeGreaterThan(3);
      expect(html, event).toContain("<!DOCTYPE html>");
      expect(html, event).toContain("Nexora");
      expect(html.includes("{{"), event).toBe(false);
      expect(html, event).toContain("&copy; 2026 Nexora.");
      // CTA presente e apontando para uma URL real do evento.
      const links = [...html.matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
      expect(links.length, event).toBeGreaterThan(0);
      for (const link of links) expect(link, event).toMatch(/^https:\/\/mynexora\.org/);
      // Tags equilibradas na moldura.
      expect((html.match(/<table/g) ?? []).length).toBe((html.match(/<\/table>/g) ?? []).length);
    }
  });

  it("substitui as variáveis e escapa conteúdo perigoso", () => {
    const out = interpolate("Olá {{user_name}}", { user_name: '<script>x</script>' });
    expect(out).toBe("Olá &lt;script&gt;x&lt;/script&gt;");
    expect(escapeHtml('a"b')).toBe("a&quot;b");
    expect(interpolate("{{ausente}}", {})).toBe("");
  });

  it("falha explicitamente com template inexistente", () => {
    expect(() => renderEmail("inexistente", {})).toThrow(/EMAIL_TEMPLATE_NOT_FOUND/);
  });
});

describe("Nexora Email Engine — regras", () => {
  it("valida e-mails antes do envio", () => {
    expect(isValidEmail("a@b.com")).toBe(true);
    expect(isValidEmail("sem-arroba")).toBe(false);
    expect(isValidEmail(null)).toBe(false);
  });

  it("usa 7, 3 e 1 dia como lembretes padrão configuráveis", () => {
    expect(reminderOffsets()).toEqual([7, 3, 1]);
    process.env["EMAIL_RENEWAL_REMINDER_DAYS"] = "10, 2";
    expect(reminderOffsets()).toEqual([10, 2]);
    delete process.env["EMAIL_RENEWAL_REMINDER_DAYS"];
  });

  it("formata valores e datas em pt-BR", () => {
    expect(formatBRL(2990).replace(/\u00a0/g, " ")).toBe("R$ 29,90");
    expect(formatDateBR("2026-10-15T12:00:00Z")).toBe("15/10/2026");
    expect(formatDateBR(null)).toBe("");
  });
});

describe("Nexora Email Identity — marca e DNS", () => {
  it("não repete o logo no corpo e mantém o e-mail responsivo", () => {
    const { html } = renderEmail("welcome", EVENT_VARS["USER_CREATED"]!);
    expect(html).not.toContain("/brand/nexora-email-logo.png");
    expect(html).not.toContain('<img');
    expect(html).toContain("@media only screen and (max-width:600px)");
    expect(html).toContain('name="color-scheme"');
  });

  it("gera o valor BIMI a partir do SVG real e lista as pendências", async () => {
    const { bimiRecordValue, emailDnsRequirements, pendingEmailDnsRequirements } = await import(
      "../brand-dns"
    );
    expect(bimiRecordValue()).toBe("v=BIMI1; l=https://mynexora.org/brand/nexora-bimi.svg; a=;");
    expect(emailDnsRequirements()).toHaveLength(4);
    expect(pendingEmailDnsRequirements().map((r) => r.purpose)).toEqual(["DMARC", "BIMI"]);
  });

  it("padroniza os remetentes oficiais no mesmo endereço verificado", async () => {
    const { senderFrom } = await import("../resend.server");
    expect(senderFrom()).toBe("Nexora <naoresponda@mynexora.org>");
    expect(senderFrom("billing")).toBe("Nexora — Billing <naoresponda@mynexora.org>");
    expect(senderFrom("security")).toBe("Nexora — Segurança <naoresponda@mynexora.org>");
  });
});
