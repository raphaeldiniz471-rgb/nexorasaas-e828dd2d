/**
 * NEXORA — identidade de e-mail: registros DNS oficiais.
 *
 * Fonte única dos registros necessários para SPF, DKIM, DMARC e BIMI do
 * domínio remetente. Nada aqui contém segredo: são valores públicos de DNS.
 * O DNS é externo (Cloudflare), portanto o código apenas descreve o estado
 * exigido — nunca simula uma configuração inexistente.
 */
import { BRAND_BIMI_SVG_URL } from "./templates";

export const EMAIL_ROOT_DOMAIN = (
  process.env["EMAIL_ROOT_DOMAIN"] || "mynexora.org"
).replace(/^https?:\/\//, "");

export type DnsRequirement = {
  purpose: "SPF" | "DKIM" | "DMARC" | "BIMI";
  type: "TXT";
  name: string;
  value: string;
  why: string;
  /** true = já observado no DNS público na auditoria. */
  configured: boolean;
};

/** Valor BIMI gerado a partir do SVG real hospedado pela Nexora. */
export function bimiRecordValue(svgUrl: string = BRAND_BIMI_SVG_URL): string {
  return `v=BIMI1; l=${svgUrl}; a=;`;
}

export function emailDnsRequirements(domain: string = EMAIL_ROOT_DOMAIN): DnsRequirement[] {
  return [
    {
      purpose: "SPF",
      type: "TXT",
      name: `send.${domain}`,
      value: "v=spf1 include:amazonses.com ~all",
      why: "Autoriza a infraestrutura de envio do Resend no domínio de envelope.",
      configured: true,
    },
    {
      purpose: "DKIM",
      type: "TXT",
      name: `resend._domainkey.${domain}`,
      value: "p=… (chave pública emitida pelo Resend)",
      why: "Assina criptograficamente cada mensagem e garante alinhamento DKIM.",
      configured: true,
    },
    {
      purpose: "DMARC",
      type: "TXT",
      name: `_dmarc.${domain}`,
      value: `v=DMARC1; p=quarantine; adkim=s; aspf=r; rua=mailto:dmarc@${domain}; pct=100`,
      why: "Exigência do BIMI: política diferente de p=none com alinhamento DKIM estrito.",
      configured: false,
    },
    {
      purpose: "BIMI",
      type: "TXT",
      name: `default._bimi.${domain}`,
      value: bimiRecordValue(),
      why: "Publica o logo oficial da Nexora para os provedores compatíveis.",
      configured: false,
    },
  ];
}

export function pendingEmailDnsRequirements(domain?: string): DnsRequirement[] {
  return emailDnsRequirements(domain).filter((r) => !r.configured);
}
