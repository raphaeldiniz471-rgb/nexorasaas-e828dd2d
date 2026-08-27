---
name: Site Chat Edit Engine
description: Edição de sites HTML migrada do "Editor do Site" para o chat — patch cirúrgico, nova versão e republicação obrigatória.
type: feature
---

Sites HTML (sem SystemSpec) são editados EXCLUSIVAMENTE por linguagem natural no chat do Criador de Projetos.

- `src/lib/site-chat-edit.server.ts`: ops determinísticas em string (`replace_text`, `replace_html`, `replace_color`, `add_css`, `remove_block`), heurística sem IA para cor/alvo, planner IA (JSON) como fallback.
- `src/lib/site-chat-edit.functions.ts` → `editSiteByChat`: posse → plano → apply → `validateStructure` → nova versão via `ai_builder_create_version` → verify-after-write → `publishRequired`.
- Blindagem: proibido script/iframe/on*, `<html>/<head>/<body>` imutáveis, delta ≤30% (50% em remoção), nenhuma seção removida sem pedido explícito, zero regeneração do site.
- Nunca usar `chatBuilder` (regeneração total) para editar site existente.
- O link público só muda após republicar: o chat mostra "Publicar atualização" quando o projeto já tem slug.

- Planner V2 (sem IA): cor/cor de fundo, tamanho, peso, italico, caixa, alinhamento, bordas, sombra, espacamento, ocultar/remover, troca de texto por aspas e por texto atual do HTML. A IA (OpenAI->Anthropic) permanece apenas como fallback quando nada casa.

## Camada avançada nativa (zero IA externa)
`src/lib/site-chat-edit-advanced.server.ts` habilita o que antes era impossível:
- `replace_image` (banco nativo `pickBankImages` ou URL do prompt; 1ª/2ª/todas)
- `add_section` (depoimentos, faq, precos, contato, cta, galeria, sobre, equipe, horarios, beneficios)
- `duplicate_block`, `move_block` (topo/fim/subir/descer)
- `set_attr` (href, alt, title, target) + troca de WhatsApp por regex de telefone
- `improve_text` (copy polish determinístico: remove clichê, ativa verbo, pontuação)
- `fontCss` (tipografia sem fonte remota/@import)
Blindagem: ops aditivas liberam delta 0.6 + tolerância absoluta 30KB; script/iframe/on* seguem proibidos.

## Edição completa do projeto (V2)
- `rename_brand`: renomeia a marca em todo o texto do site (title, h1, rodapé) e atualiza `ai_builder_projects.name` no banco.
- `add_text`: insere parágrafo, título, subtítulo, lista ou botão (com link) — no topo, no fim ou dentro de uma seção âncora.
- `add_image`: adiciona nova imagem (banco nativo de mídia ou URL do prompt) sem substituir as existentes.
- Planner determinístico distingue "adicionar" de "trocar" (addIntent) e o planner IA conhece todas as ops.
