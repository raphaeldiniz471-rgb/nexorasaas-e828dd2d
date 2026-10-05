/**
 * NEXORA ENGINE V2 — contas de Dono/Administrador definidas no prompt.
 * Ex.: "conta dono: a@b.com senha 123456" / "administrador x@y.com senha abc123".
 * Pura: só extrai. A senha nunca vai para o HTML; o servidor cria a conta.
 */
export type AppRole = "owner" | "admin";
export type AppAccount = { email: string; password: string | null; role: AppRole };

const ROLE = /\b(dono|propriet[aá]rio|owner|administrador(?:a)?|admin)\b/i;
const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/;
const PASS = /\bsenha\s*(?:é|:|=)?\s*["“]?([^\s"”,;]{6,72})/i;

export function extractAppAccountsV2(prompt: string): AppAccount[] {
  const out = new Map<string, AppAccount>();
  // Cada frase/linha com e-mail + papel vira uma conta.
  for (const part of prompt.split(/[\n;]|(?<=\.)\s+(?=[A-ZÀ-Ú])/)) {
    const em = part.match(EMAIL);
    const rm = part.match(ROLE);
    if (!em || !rm) continue;
    const role: AppRole = /^(dono|propriet|owner)/i.test(rm[1]) ? "owner" : "admin";
    const email = em[0].toLowerCase().replace(/\.$/, "");
    const pw = part.match(PASS)?.[1]?.replace(/[.!?]+$/, "") ?? null;
    const prev = out.get(email);
    if (!prev || (prev.role === "admin" && role === "owner")) out.set(email, { email, password: pw ?? prev?.password ?? null, role });
  }
  return [...out.values()].slice(0, 10);
}

/** Remove senhas do texto antes de qualquer outro uso (copy, logs, histórico). */
export function stripCredentialsV2(prompt: string): string {
  return prompt.replace(new RegExp(PASS.source, "gi"), "senha [protegida]");
}
