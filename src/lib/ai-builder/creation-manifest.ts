// Checklist exibido no chat enquanto um projeto novo é gerado (puro, sem rede).
const CREATE_RE = /\b(cri[ea]r?|crie|fa[çc]a|gere|gerar|montar?|monte|construa|construir)\b/i;

export function isCreationPrompt(prompt: string): boolean {
  return CREATE_RE.test(prompt) && /\b(loja|site|e-?commerce|landing|sistema|saas|app|aplicativo|plataforma|p[áa]gina)\b/i.test(prompt);
}

export function creationManifest(prompt: string): string[] {
  const p = prompt.toLowerCase();
  if (/\b(loja|e-?commerce|produtos?:|card[áa]pio)\b/.test(p)) {
    return ["Banner principal impactante", "Categorias de produtos", "Páginas de produto otimizadas", "Selos de confiança", "Checkout simplificado"];
  }
  if (/\b(saas|sistema|painel|dashboard|app|aplicativo|plataforma)\b/.test(p)) {
    return ["Estrutura de telas", "Banco de dados e permissões", "Painel com dados reais", "Cadastro e edição de registros", "Navegação responsiva"];
  }
  return ["Banner principal impactante", "Seções do conteúdo", "Chamadas para ação", "Layout responsivo", "SEO e compartilhamento"];
}
