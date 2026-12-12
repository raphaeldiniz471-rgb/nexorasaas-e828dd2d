/** Mask validation instructions only for structure reading; retain offsets and original evidence. */
const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const validation = /^(?:(?:cenario|roteiro|plano)\b.*\b(?:test|valid|homolog)|testes?\b|homologacao\b|criterios? de aceite\b|(?:cadastrar|executar|verificar|testar|validar|simular)\s*:)/;

export function structurePrompt(prompt: string): string {
  let active: number | null = null;
  return prompt.split(/(?<=\n)/).map((line) => {
    const text = line.trim().replace(/\*\*/g, "");
    const heading = text.match(/^(?:(#{1,6})\s+|(\d+)[.)]\s+)(.+)$/);
    const title = plain(heading?.[3] ?? text);
    const level = heading ? heading[1]?.length ?? 1 : 7;
    // An explicit record declaration (e.g. Testes laboratoriais) is not a validation heading.
    const starts = !/\([^)]*,/.test(text) && validation.test(title);
    if (active !== null && !starts && heading && level <= active) active = null;
    // A bare operation list ends at the next unindented prose/heading, not at blank lines.
    if (active === 7 && !starts && text && !/^[-*•]|^\s/.test(line) && !heading) active = null;
    if (starts) active = active === null ? level : Math.min(active, level);
    return active === null ? line : line.replace(/[^\r\n]/g, " ");
  }).join("");
}

export function isValidationEvidence(prompt: string, evidence: string): boolean {
  const at = prompt.indexOf(evidence);
  return at >= 0 && !structurePrompt(prompt).slice(at, at + evidence.length).trim();
}

export const MAX_ORIGINAL_PROMPT = 32_000;
export const MAX_PLANNING_CONTEXT = 48_000;